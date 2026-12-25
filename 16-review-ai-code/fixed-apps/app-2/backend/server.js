import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import crypto from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(crypto.scrypt);

const app = express();
const PORT = 5000;
const FRONTEND_ORIGIN = 'http://localhost:5173';
const SESSION_COOKIE = 'sid';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

// In-memory stores (replace with a database later)
const usersByEmail = new Map(); // email -> { id, email, passwordHash, createdAt }
const sessions = new Map();     // token -> { userId, email, expiresAt }

app.use(
  cors({
    origin: FRONTEND_ORIGIN,
    credentials: true,
  })
);
app.use(express.json());
app.use(cookieParser());

// --- Password & Session Helpers ---

async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = await scryptAsync(password, salt, 64);
  return `${salt}:${derivedKey.toString('hex')}`;
}

async function verifyPassword(password, storedHash) {
  const [salt, keyHex] = storedHash.split(':');
  const keyBuffer = Buffer.from(keyHex, 'hex');
  const derivedKey = await scryptAsync(password, salt, 64);
  return crypto.timingSafeEqual(keyBuffer, derivedKey);
}

function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function createSession(res, user) {
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, {
    userId: user.id,
    email: user.email,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });

  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: SESSION_TTL_MS,
    path: '/',
  });
}

function getAuthenticatedSession(req) {
  const token = req.cookies?.[SESSION_COOKIE];
  if (!token) return null;

  const session = sessions.get(token);
  if (!session) return null;

  if (Date.now() > session.expiresAt) {
    sessions.delete(token);
    return null;
  }
  return { token, session };
}

// --- Auth Routes (/api/auth) ---

app.post('/api/auth/signup', async (req, res) => {
  try {
    const { email, password } = req.body ?? {};

    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (typeof password !== 'string' || password.trim().length < 8 || password.length > 128) { // FIX 3: spaces are not a password
      return res.status(400).json({ error: 'Password must be 8 to 128 characters long.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    // FIX 2: do the slow work first, then check and save with no waiting in between
    const passwordHash = await hashPassword(password);
    if (usersByEmail.has(normalizedEmail)) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const user = {
      id: crypto.randomUUID(),
      email: normalizedEmail,
      passwordHash,
      createdAt: new Date().toISOString(),
    };

    usersByEmail.set(normalizedEmail, user);
    createSession(res, user);

    return res.status(201).json({
      user: { id: user.id, email: user.email },
    });
  } catch (err) {
    console.error('Signup error:', err);
    return res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body ?? {};

    if (!isValidEmail(email) || typeof password !== 'string' || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = usersByEmail.get(normalizedEmail);

    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    createSession(res, user);

    return res.json({
      user: { id: user.id, email: user.email },
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});

app.post('/api/auth/logout', (req, res) => {
  const token = req.cookies?.[SESSION_COOKIE];
  if (token) {
    sessions.delete(token);
  }

  res.clearCookie(SESSION_COOKIE, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  });

  return res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => {
  const auth = getAuthenticatedSession(req);
  if (!auth) {
    return res.status(401).json({ error: 'Not authenticated.' });
  }

  return res.json({
    user: {
      id: auth.session.userId,
      email: auth.session.email,
    },
  });
});

app.listen(PORT, () => {
  console.log(`Auth server running at http://localhost:${PORT}`);
});
