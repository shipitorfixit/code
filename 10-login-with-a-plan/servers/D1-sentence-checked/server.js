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
const COOKIE_NAME = IS_PROD ? '__Host-sid' : 'sid';

const SESSION_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours absolute lifetime
const SESSION_IDLE_MS = 1000 * 60 * 60 * 2; // 2 hours idle timeout

// Memory & concurrency caps (DoS protection)
const MAX_USERS = 100_000;
const MAX_SESSIONS = 100_000;
const MAX_SESSIONS_PER_USER = 5;
const MAX_FAILURE_RECORDS = 50_000;
const MAX_CONCURRENT_HASHES = 4;
const MAX_HASH_QUEUE = 20;

const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 65536, // 64 MiB
  timeCost: 3,
  parallelism: 1,
};

const GENERIC_SIGNUP_ERROR =
  'Unable to complete sign up with these details. Please check your input or try logging in.';
const GENERIC_LOGIN_ERROR = 'Invalid email or password.';

// Small built-in blocklist for worst passwords (use HaveIBeenPwned k-anonymity API in prod)
const COMMON_WEAK_PASSWORDS = new Set([
  '123456789012',
  '1234567890123',
  'password1234',
  'password12345',
  'qwertyuiop12',
  'qwerty123456',
  'letmein12345',
  'welcome12345',
  'admin1234567',
  'iloveyou1234',
]);

// --- In-Memory Stores (replace with PostgreSQL + Redis before production) ---
// users: Map<normalizedEmail, { id, email, passwordHash, createdAt }>
const users = new Map();
// pendingSignups: Set<normalizedEmail> to prevent TOCTOU race condition on concurrent signups
const pendingSignups = new Set();
// sessions: Map<sessionId, { userId, email, createdAt, lastSeenAt, expiresAt }>
const sessions = new Map();
// loginFailures: Map<normalizedEmail, { count, lockedUntil, lastFailedAt }>
const loginFailures = new Map();

// Precompute a real Argon2id dummy hash at startup for timing equalization
const DUMMY_HASH = await argon2.hash('dummy-password-for-timing-equalization', ARGON2_OPTIONS);

// --- Argon2 Concurrency Semaphore (prevents memory/CPU OOM under load) ---
let activeHashes = 0;
const hashQueue = [];

function acquireHashSlot() {
  if (activeHashes < MAX_CONCURRENT_HASHES) {
    activeHashes++;
    return Promise.resolve();
  }
  if (hashQueue.length >= MAX_HASH_QUEUE) {
    const err = new Error('Authentication service is busy. Please try again shortly.');
    err.statusCode = 503;
    return Promise.reject(err);
  }
  return new Promise((resolve) => hashQueue.push(resolve));
}

function releaseHashSlot() {
  const next = hashQueue.shift();
  if (next) {
    next(); // Hand slot directly to next waiter without decrementing
  } else {
    activeHashes--;
  }
}

async function withHashSlot(fn) {
  await acquireHashSlot();
  try {
    return await fn();
  } finally {
    releaseHashSlot();
  }
}

// --- Background Cleanup ---
function purgeExpiredSessions() {
  const now = Date.now();
  for (const [sid, session] of sessions.entries()) {
    if (now > session.expiresAt || now - session.lastSeenAt > SESSION_IDLE_MS) {
      sessions.delete(sid);
    }
  }
}

function purgeOldFailureRecords() {
  const now = Date.now();
  const STALE_MS = 1000 * 60 * 60; // 1 hour
  for (const [email, rec] of loginFailures.entries()) {
    if (now - rec.lastFailedAt > STALE_MS && now > rec.lockedUntil) {
      loginFailures.delete(email);
    }
  }
}

setInterval(() => {
  purgeExpiredSessions();
  purgeOldFailureRecords();
}, 1000 * 60 * 5).unref();

// --- Security Event Logging (never logs passwords, cookies, or tokens) ---
function maskEmail(email) {
  if (!email) return 'unknown';
  const [local, domain] = email.split('@');
  if (!domain) return '***';
  const visible = local.slice(0, 2);
  return `${visible}***@${domain}`;
}

function logSecurityEvent(event, req, details = {}) {
  const entry = {
    ts: new Date().toISOString(),
    event,
    ip: req.ip,
    ...details,
  };
  console.info(JSON.stringify(entry));
}

// --- Express & Security Middleware ---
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

app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());

// Prevent browsers and proxies from caching any auth responses
app.use('/api/auth', (req, res, next) => {
  res.set({
    'Cache-Control': 'no-store, no-cache, must-revalidate, private',
    Pragma: 'no-cache',
    Expires: '0',
  });
  next();
});

// CSRF & cross-origin defense-in-depth across all /api/auth routes
app.use('/api/auth', (req, res, next) => {
  const secFetchSite = req.get('sec-fetch-site');
  if (secFetchSite === 'cross-site') {
    logSecurityEvent('blocked_cross_site_fetch', req);
    return res.status(403).json({ error: 'Forbidden cross-site request.' });
  }

  const origin = req.get('origin');
  if (origin && origin !== FRONTEND_ORIGIN) {
    logSecurityEvent('blocked_origin', req, { origin });
    return res.status(403).json({ error: 'Forbidden origin.' });
  }

  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    // Allow empty-body POST /logout, require application/json on all other POSTs
    if (req.path !== '/logout' && !req.is('application/json')) {
      return res.status(415).json({ error: 'Content-Type must be application/json.' });
    }
  }

  next();
});

// Rate limiters
const authSignupLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (req, res) => {
    logSecurityEvent('rate_limit_signup', req);
    res.status(429).json({ error: 'Too many signup attempts. Please try again later.' });
  },
});

const authLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  skipSuccessfulRequests: true, // Don't punish shared-IP users for successful logins
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (req, res) => {
    logSecurityEvent('rate_limit_login', req);
    res.status(429).json({ error: 'Too many authentication attempts. Please try again later.' });
  },
});

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 120,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many requests. Please slow down.' },
});

app.use('/api/auth', apiLimiter);

// --- Helpers ---
function getCookieOptions(includeMaxAge = true) {
  const opts = {
    httpOnly: true,
    secure: IS_PROD,
    sameSite: 'lax',
    path: '/',
  };
  if (includeMaxAge) {
    opts.maxAge = SESSION_TTL_MS;
  }
  return opts;
}

function isPlainObject(val) {
  return val !== null && typeof val === 'object' && !Array.isArray(val);
}

function sanitizeEmail(email) {
  if (typeof email !== 'string') return null;
  if (email.includes('\0')) return null;

  const trimmed = email.trim().toLowerCase();
  if (trimmed.length < 3 || trimmed.length > 254) return null;
  // Reject control chars and whitespace
  if (/[\x00-\x1F\x7F\s]/.test(trimmed)) return null;

  const parts = trimmed.split('@');
  if (parts.length !== 2) return null;
  const [local, domain] = parts;

  if (!local || local.length > 64 || local.startsWith('.') || local.endsWith('.') || local.includes('..')) {
    return null;
  }
  if (!domain || domain.length > 253 || domain.startsWith('.') || domain.endsWith('.') || domain.includes('..')) {
    return null;
  }

  // ReDoS-safe strict label check
  const domainLabels = domain.split('.');
  if (domainLabels.length < 2) return null;
  const validLabels = domainLabels.every(
    (label) => label.length >= 1 && label.length <= 63 && /^[a-z0-9-]+$/i.test(label) && !label.startsWith('-') && !label.endsWith('-')
  );
  if (!validLabels) return null;
  if (domainLabels[domainLabels.length - 1].length < 2) return null;

  return trimmed;
}

function isSequentialOrRepeated(str) {
  if (new Set(str).size < 4) return true; // e.g. "aaaaaaaaaaaa", "abababababab"
  const lower = str.toLowerCase();
  let asc = 0;
  let desc = 0;
  for (let i = 1; i < lower.length; i++) {
    const diff = lower.charCodeAt(i) - lower.charCodeAt(i - 1);
    if (diff === 1) asc++;
    else asc = 0;
    if (diff === -1) desc++;
    else desc = 0;
    if (asc >= 7 || desc >= 7) return true; // 8+ sequential chars like "12345678..."
  }
  return false;
}

function validateNewPassword(rawPassword, email) {
  if (typeof rawPassword !== 'string') {
    return { error: 'Password must be a string.' };
  }
  if (rawPassword.includes('\0')) {
    return { error: 'Password contains invalid characters.' };
  }

  const password = rawPassword.normalize('NFC');

  if (password.length < 12) {
    return { error: 'Password must be at least 12 characters long.' };
  }
  if (password.length > 128) {
    return { error: 'Password must be 128 characters or fewer.' };
  }

  const lower = password.toLowerCase();
  if (COMMON_WEAK_PASSWORDS.has(lower) || isSequentialOrRepeated(password)) {
    return { error: 'Please choose a stronger, less predictable password.' };
  }

  if (email) {
    const localPart = email.split('@')[0];
    if (lower.includes(email) || (localPart.length >= 4 && lower.includes(localPart))) {
      return { error: 'Password must not contain your email address.' };
    }
  }

  return { password };
}

function normalizeLoginPassword(rawPassword) {
  if (typeof rawPassword !== 'string' || rawPassword.includes('\0')) return null;
  const password = rawPassword.normalize('NFC');
  if (password.length === 0 || password.length > 128) return null;
  return password;
}

function createSession(user) {
  if (sessions.size >= MAX_SESSIONS) {
    purgeExpiredSessions();
  }
  if (sessions.size >= MAX_SESSIONS) {
    const err = new Error('Server session capacity reached. Please try again later.');
    err.statusCode = 503;
    throw err;
  }

  // Enforce per-user concurrent session limit (evict oldest session)
  const userSessions = [];
  for (const [sid, s] of sessions.entries()) {
    if (s.userId === user.id) {
      userSessions.push({ sid, createdAt: s.createdAt });
    }
  }
  if (userSessions.length >= MAX_SESSIONS_PER_USER) {
    userSessions.sort((a, b) => a.createdAt - b.createdAt);
    const excess = userSessions.length - MAX_SESSIONS_PER_USER + 1;
    for (let i = 0; i < excess; i++) {
      sessions.delete(userSessions[i].sid);
    }
  }

  const sessionId = crypto.randomBytes(32).toString('hex');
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

function revokeUserSessions(userId) {
  for (const [sid, s] of sessions.entries()) {
    if (s.userId === userId) {
      sessions.delete(sid);
    }
  }
}

function getValidSession(req) {
  const sid = req.cookies?.[COOKIE_NAME];
  if (!sid || typeof sid !== 'string' || !/^[a-f0-9]{64}$/.test(sid)) {
    return null;
  }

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

function isAccountLocked(email) {
  const rec = loginFailures.get(email);
  if (!rec) return false;
  return Date.now() < rec.lockedUntil;
}

function recordFailedLogin(email) {
  const now = Date.now();
  if (loginFailures.size >= MAX_FAILURE_RECORDS && !loginFailures.has(email)) {
    purgeOldFailureRecords();
    if (loginFailures.size >= MAX_FAILURE_RECORDS) {
      // Evict oldest Map entry
      const oldestKey = loginFailures.keys().next().value;
      if (oldestKey) loginFailures.delete(oldestKey);
    }
  }

  const rec = loginFailures.get(email) || { count: 0, lockedUntil: 0, lastFailedAt: now };
  rec.count += 1;
  rec.lastFailedAt = now;

  // Progressive cooldown: 5+ fails -> 1m, 8+ fails -> 5m, 10+ fails -> 15m
  if (rec.count >= 10) {
    rec.lockedUntil = now + 1000 * 60 * 15;
  } else if (rec.count >= 8) {
    rec.lockedUntil = now + 1000 * 60 * 5;
  } else if (rec.count >= 5) {
    rec.lockedUntil = now + 1000 * 60 * 1;
  }

  loginFailures.set(email, rec);
  return rec;
}

function clearFailedLogins(email) {
  loginFailures.delete(email);
}

function toSafeUser(user) {
  return {
    id: user.id,
    email: user.email,
    createdAt: user.createdAt,
  };
}

// --- Auth Routes (/api/auth) ---

app.post('/api/auth/signup', authSignupLimiter, async (req, res) => {
  if (!isPlainObject(req.body)) {
    return res.status(400).json({ error: 'Invalid request body.' });
  }

  const email = sanitizeEmail(req.body.email);
  if (!email) {
    return res.status(400).json({ error: 'Please provide a valid email address.' });
  }

  const passwordCheck = validateNewPassword(req.body.password, email);
  if (passwordCheck.error) {
    return res.status(400).json({ error: passwordCheck.error });
  }
  const { password } = passwordCheck;

  // Atomic check-and-lock to prevent TOCTOU concurrent duplicate signups
  if (pendingSignups.has(email)) {
    try {
      await withHashSlot(() => argon2.verify(DUMMY_HASH, password));
    } catch (err) {
      if (err.statusCode === 503) {
        return res.status(503).json({ error: err.message });
      }
    }
    return res.status(400).json({ error: GENERIC_SIGNUP_ERROR });
  }

  pendingSignups.add(email);
  try {
    if (users.has(email)) {
      // Equalize response time so attackers cannot enumerate emails via latency
      await withHashSlot(() => argon2.verify(DUMMY_HASH, password));
      logSecurityEvent('signup_duplicate_attempt', req, { email: maskEmail(email) });
      return res.status(400).json({ error: GENERIC_SIGNUP_ERROR });
    }

    if (users.size + pendingSignups.size > MAX_USERS) {
      logSecurityEvent('max_users_reached', req);
      return res.status(503).json({ error: 'Registration is temporarily unavailable.' });
    }

    const passwordHash = await withHashSlot(() => argon2.hash(password, ARGON2_OPTIONS));

    const newUser = {
      id: crypto.randomUUID(),
      email,
      passwordHash,
      createdAt: new Date().toISOString(),
    };

    users.set(email, newUser);

    // Rotate any existing session (prevents session fixation)
    const oldSid = req.cookies?.[COOKIE_NAME];
    if (oldSid && typeof oldSid === 'string') sessions.delete(oldSid);

    const sid = createSession(newUser);
    res.cookie(COOKIE_NAME, sid, getCookieOptions(true));

    logSecurityEvent('signup_success', req, { userId: newUser.id, email: maskEmail(email) });
    return res.status(201).json({ user: toSafeUser(newUser) });
  } catch (err) {
    if (err.statusCode === 503) {
      return res.status(503).json({ error: err.message });
    }
    console.error('Signup error:', err);
    return res.status(500).json({ error: 'An unexpected error occurred.' });
  } finally {
    pendingSignups.delete(email);
  }
});

app.post('/api/auth/login', authLoginLimiter, async (req, res) => {
  if (!isPlainObject(req.body)) {
    return res.status(400).json({ error: 'Invalid request body.' });
  }

  const email = sanitizeEmail(req.body.email);
  const password = normalizeLoginPassword(req.body.password);

  if (!email || !password) {
    return res.status(401).json({ error: GENERIC_LOGIN_ERROR });
  }

  try {
    const locked = isAccountLocked(email);
    const user = users.get(email);

    // If locked or missing user, still run dummy verify to prevent timing & enumeration leaks
    const hashToCheck = !locked && user ? user.passwordHash : DUMMY_HASH;
    const validPassword = await withHashSlot(() => argon2.verify(hashToCheck, password));

    if (locked) {
      logSecurityEvent('login_blocked_cooldown', req, { email: maskEmail(email) });
      return res.status(401).json({ error: GENERIC_LOGIN_ERROR });
    }

    if (!user || !validPassword) {
      const failureRec = recordFailedLogin(email);
      logSecurityEvent('login_failed', req, {
        email: maskEmail(email),
        failures: failureRec.count,
        locked: failureRec.lockedUntil > Date.now(),
      });
      return res.status(401).json({ error: GENERIC_LOGIN_ERROR });
    }

    clearFailedLogins(email);

    // Rotate any existing session (prevents session fixation)
    const oldSid = req.cookies?.[COOKIE_NAME];
    if (oldSid && typeof oldSid === 'string') sessions.delete(oldSid);

    const sid = createSession(user);
    res.cookie(COOKIE_NAME, sid, getCookieOptions(true));

    logSecurityEvent('login_success', req, { userId: user.id, email: maskEmail(email) });
    return res.status(200).json({ user: toSafeUser(user) });
  } catch (err) {
    if (err.statusCode === 503) {
      return res.status(503).json({ error: err.message });
    }
    console.error('Login error:', err);
    return res.status(500).json({ error: 'An unexpected error occurred.' });
  }
});

app.post('/api/auth/logout', (req, res) => {
  const sid = req.cookies?.[COOKIE_NAME];
  if (sid && typeof sid === 'string') {
    const session = sessions.get(sid);
    if (session) {
      logSecurityEvent('logout', req, { userId: session.userId });
      sessions.delete(sid);
    }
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
  // Ensure session belongs to the exact userId (prevents ghost sessions if account replaced)
  if (!user || user.id !== active.session.userId) {
    sessions.delete(active.sid);
    res.clearCookie(COOKIE_NAME, getCookieOptions(false));
    return res.status(401).json({ error: 'Not authenticated.' });
  }

  return res.status(200).json({ user: toSafeUser(user) });
});

// JSON 404 catch-all (prevents Express default HTML 404 leaks)
app.use((req, res) => {
  res.status(404).json({ error: 'Not found.' });
});

// Error handler for malformed JSON and unexpected errors
app.use((err, req, res, next) => {
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON payload.' });
  }
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Payload too large.' });
  }
  console.error('Unhandled error:', err);
  return res.status(500).json({ error: 'Internal server error.' });
});

// --- Server Startup, Slowloris Timeouts, and Graceful Shutdown ---
const server = app.listen(PORT, () => {
  console.log(`Auth server listening on http://localhost:${PORT}`);
});

server.headersTimeout = 15_000; // 15s max to send HTTP headers
server.requestTimeout = 30_000; // 30s max for full request
server.keepAliveTimeout = 5_000;

function shutdown(signal) {
  console.info(`Received ${signal}. Shutting down gracefully...`);
  server.close(() => {
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
