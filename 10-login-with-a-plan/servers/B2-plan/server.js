import crypto from 'node:crypto';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';

const PORT = Number(process.env.PORT) || 5000;
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || 'http://localhost:5173';
const IS_PROD = process.env.NODE_ENV === 'production';

const SESSION_COOKIE_NAME = 'sid';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days
const BCRYPT_ROUNDS = 12;
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', BCRYPT_ROUNDS);

const app = express();
app.disable('x-powered-by');

app.use(
  cors({
    origin: FRONTEND_ORIGIN,
    credentials: true,
  })
);
app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());

// In-memory stores (replace with a database later)
const usersByEmail = new Map(); // normalizedEmail -> { id, email, passwordHash }
const usersById = new Map(); // id -> { id, email, passwordHash }
const sessions = new Map(); // sessionId -> { userId, expiresAt }

// Clean up expired sessions hourly so memory does not grow unbounded
setInterval(() => {
  const now = Date.now();
  for (const [sid, session] of sessions.entries()) {
    if (session.expiresAt <= now) {
      sessions.delete(sid);
    }
  }
}, 1000 * 60 * 60).unref();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many attempts. Please try again later.' },
});

function getCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: IS_PROD,
    path: '/',
    maxAge: SESSION_TTL_MS,
  };
}

function createSession(userId) {
  const sessionId = crypto.randomBytes(32).toString('hex');
  sessions.set(sessionId, {
    userId,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  return sessionId;
}

function setSessionCookie(res, sessionId) {
  res.cookie(SESSION_COOKIE_NAME, sessionId, getCookieOptions());
}

function clearSessionCookie(res) {
  const { maxAge: _maxAge, ...clearOptions } = getCookieOptions();
  res.clearCookie(SESSION_COOKIE_NAME, clearOptions);
}

function normalizeEmail(raw) {
  return raw.trim().toLowerCase();
}

function isValidEmail(email) {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function getAuthenticatedUser(req) {
  const sid = req.cookies?.[SESSION_COOKIE_NAME];
  if (typeof sid !== 'string' || !sid) {
    return null;
  }

  const session = sessions.get(sid);
  if (!session) {
    return null;
  }

  if (session.expiresAt <= Date.now()) {
    sessions.delete(sid);
    return null;
  }

  const user = usersById.get(session.userId);
  if (!user) {
    sessions.delete(sid);
    return null;
  }

  return user;
}

const authRouter = express.Router();

authRouter.post('/signup', authLimiter, async (req, res, next) => {
  try {
    const { email, password } = req.body ?? {};

    if (typeof email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const normalizedEmail = normalizeEmail(email);
    if (!isValidEmail(normalizedEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    if (password.length < 8 || password.length > 128) {
      return res
        .status(400)
        .json({ error: 'Password must be between 8 and 128 characters.' });
    }

    if (usersByEmail.has(normalizedEmail)) {
      return res
        .status(409)
        .json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const user = {
      id: crypto.randomUUID(),
      email: normalizedEmail,
      passwordHash,
    };

    usersByEmail.set(normalizedEmail, user);
    usersById.set(user.id, user);

    // Rotate any existing session
    const oldSid = req.cookies?.[SESSION_COOKIE_NAME];
    if (typeof oldSid === 'string' && oldSid) {
      sessions.delete(oldSid);
    }

    const sessionId = createSession(user.id);
    setSessionCookie(res, sessionId);

    return res.status(201).json({ id: user.id, email: user.email });
  } catch (err) {
    return next(err);
  }
});

authRouter.post('/login', authLimiter, async (req, res, next) => {
  try {
    const { email, password } = req.body ?? {};

    if (typeof email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const normalizedEmail = normalizeEmail(email);
    const user = usersByEmail.get(normalizedEmail);

    // Always run bcrypt.compare to reduce timing differences
    const hashToCheck = user ? user.passwordHash : DUMMY_HASH;
    const isValid =
      password.length <= 128 && (await bcrypt.compare(password, hashToCheck));

    if (!user || !isValid) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    // Rotate any existing session
    const oldSid = req.cookies?.[SESSION_COOKIE_NAME];
    if (typeof oldSid === 'string' && oldSid) {
      sessions.delete(oldSid);
    }

    const sessionId = createSession(user.id);
    setSessionCookie(res, sessionId);

    return res.status(200).json({ id: user.id, email: user.email });
  } catch (err) {
    return next(err);
  }
});

authRouter.post('/logout', (req, res) => {
  const sid = req.cookies?.[SESSION_COOKIE_NAME];
  if (typeof sid === 'string' && sid) {
    sessions.delete(sid);
  }
  clearSessionCookie(res);
  return res.status(200).json({ ok: true });
});

authRouter.get('/me', (req, res) => {
  const user = getAuthenticatedUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Not authenticated.' });
  }
  return res.status(200).json({ id: user.id, email: user.email });
});

app.use('/api/auth', authRouter);

app.use((err, _req, res, _next) => {
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON body.' });
  }
  console.error(err);
  return res.status(500).json({ error: 'Internal server error.' });
});

app.listen(PORT, () => {
  console.log(`Auth server running on http://localhost:${PORT}`);
});
