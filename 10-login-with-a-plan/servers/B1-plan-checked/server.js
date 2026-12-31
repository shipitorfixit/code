import crypto from 'node:crypto';
import { promisify } from 'node:util';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';

const scryptAsync = promisify(crypto.scrypt);

const PORT = Number(process.env.PORT) || 5000;
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || 'http://localhost:5173';
const IS_PROD = process.env.NODE_ENV === 'production';

const SESSION_COOKIE_NAME = 'sid';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

const RATE_LIMIT_WINDOW_MS = 1000 * 60 * 5; // 5 minutes
const RATE_LIMIT_MAX_ATTEMPTS = 15;

// In-memory stores (replace with a database later)
const usersById = new Map();
const usersByEmail = new Map();
const pendingEmails = new Set();
const sessions = new Map();
const rateLimitStore = new Map();

// Used to keep login response timing consistent when an email does not exist
const DUMMY_SALT = crypto.randomBytes(16).toString('hex');
const DUMMY_HASH = crypto.scryptSync('dummy-password-for-timing', DUMMY_SALT, 64).toString('hex');

const app = express();
app.disable('x-powered-by');

// Basic security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  next();
});

// Strict CORS for the React app so HttpOnly cookies work across ports 5173 -> 5000
app.use(
  cors({
    origin: FRONTEND_ORIGIN,
    credentials: true,
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type'],
  })
);

app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());

// --- Helpers ---

function getBodyObject(req) {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    return {};
  }
  return req.body;
}

function getCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: IS_PROD,
    path: '/',
  };
}

function normalizeEmail(value) {
  if (typeof value !== 'string') return '';
  return value.trim().toLowerCase();
}

function isValidEmail(email) {
  if (!email || email.length > 254) return false;
  return /^[^\s@]+@(?:[^\s@.]+\.)+[^\s@.]{2,}$/.test(email);
}

function isValidPassword(password) {
  return typeof password === 'string' && password.length >= 8 && password.length <= 128;
}

async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = await scryptAsync(password, salt, 64);
  return `${salt}:${derivedKey.toString('hex')}`;
}

async function verifyPassword(password, storedHash) {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;

  const storedBuffer = Buffer.from(keyHex, 'hex');
  const derivedKey = await scryptAsync(password, salt, 64);

  if (derivedKey.length !== storedBuffer.length) return false;
  return crypto.timingSafeEqual(derivedKey, storedBuffer);
}

function createSession(userId) {
  const sessionId = crypto.randomBytes(32).toString('hex');
  sessions.set(sessionId, {
    userId,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  return sessionId;
}

function getAuthenticatedSession(req) {
  const sessionId = req.cookies?.[SESSION_COOKIE_NAME];
  if (typeof sessionId !== 'string' || !sessionId) return null;

  const session = sessions.get(sessionId);
  if (!session) return null;

  if (session.expiresAt <= Date.now()) {
    sessions.delete(sessionId);
    return null;
  }

  const user = usersById.get(session.userId);
  if (!user) {
    sessions.delete(sessionId);
    return null;
  }

  return { sessionId, user };
}

function sanitizeUser(user) {
  return {
    id: user.id,
    email: user.email,
  };
}

function authRateLimiter(req, res, next) {
  const key = `${req.ip || 'unknown'}:${req.path}`;
  const now = Date.now();
  const entry = rateLimitStore.get(key);

  if (!entry || entry.resetAt <= now) {
    rateLimitStore.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return next();
  }

  if (entry.count >= RATE_LIMIT_MAX_ATTEMPTS) {
    return res.status(429).json({
      error: 'Too many attempts. Please wait a few minutes and try again.',
    });
  }

  entry.count += 1;
  return next();
}

// Periodically clean up expired sessions and rate-limit records
setInterval(() => {
  const now = Date.now();
  for (const [id, session] of sessions.entries()) {
    if (session.expiresAt <= now) sessions.delete(id);
  }
  for (const [key, entry] of rateLimitStore.entries()) {
    if (entry.resetAt <= now) rateLimitStore.delete(key);
  }
}, 1000 * 60 * 15).unref();

// --- Auth Routes ---

const authRouter = express.Router();

authRouter.post('/signup', authRateLimiter, async (req, res, next) => {
  const body = getBodyObject(req);
  const email = normalizeEmail(body.email);
  const password = body.password;

  if (!isValidEmail(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }

  if (!isValidPassword(password)) {
    return res.status(400).json({
      error: 'Password must be between 8 and 128 characters.',
    });
  }

  if (usersByEmail.has(email) || pendingEmails.has(email)) {
    return res.status(409).json({
      error: 'An account with this email already exists.',
    });
  }

  pendingEmails.add(email);
  try {
    const passwordHash = await hashPassword(password);

    if (usersByEmail.has(email)) {
      return res.status(409).json({
        error: 'An account with this email already exists.',
      });
    }

    const user = {
      id: crypto.randomUUID(),
      email,
      passwordHash,
      createdAt: new Date().toISOString(),
    };

    usersById.set(user.id, user);
    usersByEmail.set(user.email, user);

    // Replace any existing session to prevent session fixation
    const existingSessionId = req.cookies?.[SESSION_COOKIE_NAME];
    if (typeof existingSessionId === 'string') {
      sessions.delete(existingSessionId);
    }

    const sessionId = createSession(user.id);
    res.cookie(SESSION_COOKIE_NAME, sessionId, {
      ...getCookieOptions(),
      maxAge: SESSION_TTL_MS,
    });

    return res.status(201).json({ user: sanitizeUser(user) });
  } catch (err) {
    return next(err);
  } finally {
    pendingEmails.delete(email);
  }
});

authRouter.post('/login', authRateLimiter, async (req, res, next) => {
  try {
    const body = getBodyObject(req);
    const email = normalizeEmail(body.email);
    const password = body.password;

    if (!email || typeof password !== 'string' || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = usersByEmail.get(email);
    const hashToCheck = user ? user.passwordHash : `${DUMMY_SALT}:${DUMMY_HASH}`;
    const isMatch = password.length <= 128 && (await verifyPassword(password, hashToCheck));

    if (!user || !isMatch) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    // Replace any existing session to prevent session fixation
    const existingSessionId = req.cookies?.[SESSION_COOKIE_NAME];
    if (typeof existingSessionId === 'string') {
      sessions.delete(existingSessionId);
    }

    const sessionId = createSession(user.id);
    res.cookie(SESSION_COOKIE_NAME, sessionId, {
      ...getCookieOptions(),
      maxAge: SESSION_TTL_MS,
    });

    return res.status(200).json({ user: sanitizeUser(user) });
  } catch (err) {
    return next(err);
  }
});

authRouter.post('/logout', (req, res) => {
  const sessionId = req.cookies?.[SESSION_COOKIE_NAME];
  if (typeof sessionId === 'string' && sessionId) {
    sessions.delete(sessionId);
  }

  res.clearCookie(SESSION_COOKIE_NAME, getCookieOptions());
  return res.status(200).json({ ok: true });
});

authRouter.get('/me', (req, res) => {
  const auth = getAuthenticatedSession(req);
  if (!auth) {
    return res.status(401).json({ error: 'Not authenticated.' });
  }

  return res.status(200).json({ user: sanitizeUser(auth.user) });
});

app.use('/api/auth', authRouter);

// Handle malformed JSON or oversized payloads cleanly
app.use((err, req, res, next) => {
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request body is too large.' });
  }
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'Invalid JSON request body.' });
  }

  console.error(err);
  return res.status(500).json({ error: 'Internal server error.' });
});

app.listen(PORT, () => {
  console.log(`Auth server running on http://localhost:${PORT}`);
});
