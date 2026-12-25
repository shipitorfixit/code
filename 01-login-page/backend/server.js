import 'dotenv/config';
import crypto from 'node:crypto';
import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import { rateLimit } from 'express-rate-limit';

const app = express();
const PORT = process.env.PORT || 5000;
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';
const IS_PROD = process.env.NODE_ENV === 'production';

const SESSION_MS = 7 * 24 * 60 * 60 * 1000;
const MIN_PASSWORD = 12;
const MAX_PASSWORD_BYTES = 72; // bcrypt ignores everything after byte 72

app.use(cors({ origin: CLIENT_URL, credentials: true }));
app.use(express.json());

// Demo stores. In production: a database with a UNIQUE index on email,
// and sessions in the database or Redis.
const usersByEmail = new Map();
const sessions = new Map(); // hashed session id -> { user, expiresAt }

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// FIX 2: a real hash to compare against when the email does not exist,
// so both answers take the same time.
const DUMMY_HASH = await bcrypt.hash(crypto.randomUUID(), 12);

// FIX 5: limit guesses per account, not only per IP.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => String(req.body?.email ?? '').trim().toLowerCase(),
  handler: (_req, res) =>
    res.status(429).json({ message: 'Too many attempts. Try again in 15 minutes.' }),
});

const publicUser = ({ id, email, createdAt }) => ({ id, email, createdAt });
const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');

// FIX 1: a session the server owns, in a cookie JavaScript cannot read.
const cookieOptions = { httpOnly: true, secure: IS_PROD, sameSite: 'lax', path: '/' };

const startSession = (res, user) => {
  const id = crypto.randomBytes(32).toString('hex');
  sessions.set(sha256(id), { user, expiresAt: Date.now() + SESSION_MS });
  res.cookie('session', id, { ...cookieOptions, maxAge: SESSION_MS });
};

const readSessionKey = (req) => {
  const match = /(?:^|;\s*)session=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie ?? '');
  return match ? sha256(match[1]) : null;
};

const requireSession = (req, res, next) => {
  const session = sessions.get(readSessionKey(req));
  if (!session || session.expiresAt < Date.now()) {
    return res.status(401).json({ message: 'Please log in.' });
  }
  req.user = session.user;
  next();
};

app.post('/api/auth/signup', async (req, res) => {
  const { email: rawEmail, password } = req.body ?? {};
  if (typeof rawEmail !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ message: 'Email and password are required.' });
  }

  const email = rawEmail.trim().toLowerCase();
  if (!EMAIL_REGEX.test(email)) {
    return res.status(400).json({ message: 'Please enter a valid email address.' });
  }
  // FIX 4: longer minimum, and never silently cut a long password.
  if (password.length < MIN_PASSWORD) {
    return res.status(400).json({ message: `Password must be at least ${MIN_PASSWORD} characters.` });
  }
  if (Buffer.byteLength(password) > MAX_PASSWORD_BYTES) {
    return res.status(400).json({ message: 'Password is too long.' });
  }

  const passwordHash = await bcrypt.hash(password, 12);

  // FIX 3: check after the await, right before saving. No gap for a second request.
  if (usersByEmail.has(email)) {
    return res.status(409).json({ message: 'An account with this email already exists.' });
  }
  const user = { id: crypto.randomUUID(), email, passwordHash, createdAt: new Date().toISOString() };
  usersByEmail.set(email, user);

  startSession(res, user);
  return res.status(201).json({ user: publicUser(user) });
});

app.post('/api/auth/login', loginLimiter, async (req, res) => {
  const { email: rawEmail, password } = req.body ?? {};
  if (typeof rawEmail !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ message: 'Email and password are required.' });
  }

  const user = usersByEmail.get(rawEmail.trim().toLowerCase());
  const matches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !matches) {
    return res.status(401).json({ message: 'Invalid email or password.' });
  }

  startSession(res, user);
  return res.status(200).json({ user: publicUser(user) });
});

app.post('/api/auth/logout', (req, res) => {
  sessions.delete(readSessionKey(req));
  res.clearCookie('session', cookieOptions);
  return res.status(204).end();
});

app.get('/api/auth/me', requireSession, (req, res) => {
  return res.status(200).json({ user: publicUser(req.user) });
});

// Errors go out as plain JSON, never as a stack trace.
app.use((err, _req, res, _next) => {
  const status = err.status >= 400 && err.status < 500 ? err.status : 500;
  if (status === 500) console.error(err);
  res.status(status).json({ message: status === 500 ? 'Internal server error.' : 'Invalid request.' });
});

app.listen(PORT, () => {
  console.log(`Backend server running at http://localhost:${PORT}`);
});
