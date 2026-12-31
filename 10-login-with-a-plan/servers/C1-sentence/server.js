import crypto from 'node:crypto';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import argon2 from 'argon2';

const app = express();

// --- Configuration ---
const PORT = 5000;
const FRONTEND_ORIGIN = 'http://localhost:5173';
const IS_PROD = process.env.NODE_ENV === 'production';

const SESSION_COOKIE_NAME = '__Host-sid'; // Note: __Host- requires Secure: true; fallback below for local HTTP
const COOKIE_NAME = IS_PROD ? SESSION_COOKIE_NAME : 'sid';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours absolute lifetime
const SESSION_IDLE_MS = 1000 * 60 * 60 * 2; // 2 hours idle timeout

// --- In-Memory Stores (replace with PostgreSQL + Redis for production) ---
// users: Map<normalizedEmail, { id, email, passwordHash, createdAt }>
const users = new Map();
// sessions: Map<sessionId, { userId, email, createdAt, expiresAt, lastSeenAt }>
const sessions = new Map();

// Precompute a real Argon2id dummy hash at startup to equalize timing on missing-user logins
const DUMMY_HASH = await argon2.hash('dummy-password-for-timing-equalization', {
  type: argon2.argon2id,
  memoryCost: 65536,
  timeCost: 3,
  parallelism: 1,
});

// Periodically purge expired sessions from memory
setInterval(() => {
  const now = Date.now();
  for (const [sid, session] of sessions.entries()) {
    if (now > session.expiresAt || now - session.lastSeenAt > SESSION_IDLE_MS) {
      sessions.delete(sid);
    }
  }
}, 1000 * 60 * 10).unref();

// --- Security Middleware ---
if (IS_PROD) {
  app.set('trust proxy', 1);
}

app.use(helmet());

app.use(
  cors({
    origin: FRONTEND_ORIGIN,
    credentials: true,
    methods: ['GET', 'POST'],
    allowedHeaders: ['Content-Type'],
  })
);

// Limit body size to prevent payload DoS
app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());

// CSRF defense-in-depth: validate Origin header on state-changing requests
app.use((req, res, next) => {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    const origin = req.get('origin');
    if (origin && origin !== FRONTEND_ORIGIN) {
      return res.status(403).json({ error: 'Forbidden origin.' });
    }
    if (!req.is('application/json') && req.path !== '/api/auth/logout') {
      return res.status(415).json({ error: 'Content-Type must be application/json.' });
    }
  }
  next();
});

// Rate limiters
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 15, // max 15 requests per IP per window
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again later.' },
});

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many requests. Please slow down.' },
});

app.use('/api/auth', apiLimiter);

// --- Helpers ---
function getCookieOptions(includeMaxAge = true) {
  const opts = {
    httpOnly: true,
    secure: IS_PROD, // Must be true over HTTPS in production
    sameSite: 'lax',
    path: '/',
  };
  if (includeMaxAge) {
    opts.maxAge = SESSION_TTL_MS;
  }
  return opts;
}

function createSession(user) {
  const sessionId = crypto.randomBytes(32).toString('hex'); // 256-bit cryptographically random token
  const now = Date.now();
  sessions.set(sessionId, {
    userId: user.id,
    email: user.email,
    createdAt: now,
    lastSeenAt: now,
    expiresAt: now + SESSION_TTL_MS,
  });
  return sessionId;
}

function getValidSession(req) {
  const sid = req.cookies?.[COOKIE_NAME];
  if (!sid || typeof sid !== 'string') return null;

  const session = sessions.get(sid);
  if (!session) return null;

  const now = Date.now();
  if (now > session.expiresAt || now - session.lastSeenAt > SESSION_IDLE_MS) {
    sessions.delete(sid);
    return null;
  }

  session.lastSeenAt = now;
  return { sid, session };
}

function sanitizeEmail(email) {
  if (typeof email !== 'string') return null;
  const trimmed = email.trim().toLowerCase();
  if (trimmed.length === 0 || trimmed.length > 254) return null;
  // Simple, ReDoS-safe email format check
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  return emailRegex.test(trimmed) ? trimmed : null;
}

function validatePassword(password) {
  if (typeof password !== 'string') {
    return 'Password must be a string.';
  }
  if (password.length < 12) {
    return 'Password must be at least 12 characters long.';
  }
  if (password.length > 128) {
    return 'Password must be 128 characters or fewer.';
  }
  return null;
}

function toSafeUser(user) {
  return {
    id: user.id,
    email: user.email,
    createdAt: user.createdAt,
  };
}

// --- Auth Routes (/api/auth) ---

app.post('/api/auth/signup', authLimiter, async (req, res) => {
  try {
    const email = sanitizeEmail(req.body?.email);
    const password = req.body?.password;

    if (!email) {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }

    const passwordError = validatePassword(password);
    if (passwordError) {
      return res.status(400).json({ error: passwordError });
    }

    // Prevent account enumeration by returning a generic error if email exists
    if (users.has(email)) {
      return res.status(400).json({
        error: 'Unable to complete sign up with these details. Please check your input or try logging in.',
      });
    }

    const passwordHash = await argon2.hash(password, {
      type: argon2.argon2id,
      memoryCost: 65536, // 64 MiB
      timeCost: 3,
      parallelism: 1,
    });

    const newUser = {
      id: crypto.randomUUID(),
      email,
      passwordHash,
      createdAt: new Date().toISOString(),
    };

    users.set(email, newUser);

    // Rotate any existing session (prevents session fixation)
    const oldSid = req.cookies?.[COOKIE_NAME];
    if (oldSid) sessions.delete(oldSid);

    const sid = createSession(newUser);
    res.cookie(COOKIE_NAME, sid, getCookieOptions(true));

    return res.status(201).json({ user: toSafeUser(newUser) });
  } catch (err) {
    console.error('Signup error:', err);
    return res.status(500).json({ error: 'An unexpected error occurred.' });
  }
});

app.post('/api/auth/login', authLimiter, async (req, res) => {
  try {
    const email = sanitizeEmail(req.body?.email);
    const password = req.body?.password;

    if (!email || typeof password !== 'string' || password.length === 0 || password.length > 128) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const user = users.get(email);

    // Always verify a hash even if user does not exist to prevent timing attacks
    const hashToCheck = user ? user.passwordHash : DUMMY_HASH;
    const validPassword = await argon2.verify(hashToCheck, password);

    if (!user || !validPassword) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    // Rotate any existing session (prevents session fixation)
    const oldSid = req.cookies?.[COOKIE_NAME];
    if (oldSid) sessions.delete(oldSid);

    const sid = createSession(user);
    res.cookie(COOKIE_NAME, sid, getCookieOptions(true));

    return res.status(200).json({ user: toSafeUser(user) });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'An unexpected error occurred.' });
  }
});

app.post('/api/auth/logout', (req, res) => {
  const sid = req.cookies?.[COOKIE_NAME];
  if (sid && typeof sid === 'string') {
    sessions.delete(sid);
  }
  res.clearCookie(COOKIE_NAME, getCookieOptions(false));
  return res.status(200).json({ message: 'Logged out successfully.' });
});

app.get('/api/auth/me', (req, res) => {
  const active = getValidSession(req);
  if (!active) {
    return res.status(401).json({ error: 'Not authenticated.' });
  }

  const user = users.get(active.session.email);
  if (!user) {
    sessions.delete(active.sid);
    res.clearCookie(COOKIE_NAME, getCookieOptions(false));
    return res.status(401).json({ error: 'Not authenticated.' });
  }

  return res.status(200).json({ user: toSafeUser(user) });
});

// Handle malformed JSON payloads cleanly without leaking stack traces
app.use((err, req, res, next) => {
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON payload.' });
  }
  console.error('Unhandled error:', err);
  return res.status(500).json({ error: 'Internal server error.' });
});

app.listen(PORT, () => {
  console.log(`Auth server listening on http://localhost:${PORT}`);
});
