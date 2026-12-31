import crypto from "node:crypto";
import { promisify } from "node:util";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";

const scryptAsync = promisify(crypto.scrypt);

// --- Configuration ---
const PORT = Number(process.env.PORT) || 5000;
const IS_PROD = process.env.NODE_ENV === "production";
const FRONTEND_ORIGIN = (
  process.env.FRONTEND_ORIGIN || "http://localhost:5173"
).replace(/\/+$/, "");

if (IS_PROD && !FRONTEND_ORIGIN.startsWith("https://")) {
  throw new Error("FRONTEND_ORIGIN must use https:// in production.");
}

const SESSION_COOKIE_NAME = IS_PROD ? "__Host-sid" : "sid";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours
const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1 };
const SCRYPT_KEY_LENGTH = 64;

const MIN_PASSWORD_LENGTH = 12;
const MAX_PASSWORD_LENGTH = 128;
const MAX_EMAIL_LENGTH = 254;

// Safety caps to prevent OOM and scrypt threadpool exhaustion
const MAX_USERS = 10_000;
const MAX_SESSIONS = 20_000;
const MAX_SESSIONS_PER_USER = 10;
const MAX_FAILED_EMAIL_RECORDS = 10_000;
const MAX_CONCURRENT_SCRYPT = 8;

const EMAIL_FAILURE_WINDOW_MS = 15 * 60 * 1000;
const MAX_EMAIL_LOGIN_FAILURES = 15;

const COMMON_PASSWORDS = new Set([
  "123456789012",
  "1234567890123",
  "password1234",
  "password12345",
  "password123!",
  "qwertyuiop12",
  "qwerty123456",
  "letmein12345",
  "welcome12345",
  "admin1234567",
  "iloveyou1234",
  "abcdefghijkl",
  "passw0rd1234",
  "changeme1234"
]);

// --- In-Memory Stores (replace with a database in production) ---
// email (normalized) -> { id, email, passwordHash, createdAt }
const usersByEmail = new Map();
// userId -> user object
const usersById = new Map();
// emails currently mid-signup to prevent TOCTOU race conditions
const pendingSignups = new Set();
// sha256(sessionToken) -> { userId, expiresAt }
const sessionsByHash = new Map();
// userId -> Set<tokenHash> (insertion-ordered for per-user eviction)
const sessionHashesByUser = new Map();
// email (normalized) -> { count, resetAt }
const failedLoginsByEmail = new Map();

// --- Cryptographic & Concurrency Helpers ---
let activeScryptOps = 0;

async function runScryptBounded(task) {
  if (activeScryptOps >= MAX_CONCURRENT_SCRYPT) {
    const err = new Error("Service temporarily busy.");
    err.statusCode = 503;
    throw err;
  }
  activeScryptOps += 1;
  try {
    return await task();
  } finally {
    activeScryptOps -= 1;
  }
}

async function hashPasswordRaw(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derivedKey = await scryptAsync(
    password,
    salt,
    SCRYPT_KEY_LENGTH,
    SCRYPT_PARAMS
  );
  return `${salt}:${derivedKey.toString("hex")}`;
}

function hashPassword(password) {
  return runScryptBounded(() => hashPasswordRaw(password));
}

function verifyPassword(password, storedHash) {
  return runScryptBounded(async () => {
    const parts = storedHash.split(":");
    if (parts.length !== 2) return false;
    const [salt, expectedHex] = parts;
    if (!salt || !expectedHex) return false;

    const expectedBuf = Buffer.from(expectedHex, "hex");
    const actualBuf = await scryptAsync(
      password,
      salt,
      SCRYPT_KEY_LENGTH,
      SCRYPT_PARAMS
    );

    if (expectedBuf.length !== actualBuf.length) return false;
    return crypto.timingSafeEqual(expectedBuf, actualBuf);
  });
}

// Precomputed dummy hash to equalize timing when accounts do/don't exist
const DUMMY_PASSWORD_HASH = await hashPasswordRaw(
  "dummy-timing-mitigation-key"
);

function hashSessionToken(rawToken) {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

function purgeExpiredSessions() {
  const now = Date.now();
  for (const [tokenHash, session] of sessionsByHash.entries()) {
    if (session.expiresAt <= now) {
      deleteSessionByHash(tokenHash);
    }
  }
}

function deleteSessionByHash(tokenHash) {
  const session = sessionsByHash.get(tokenHash);
  if (!session) return;
  sessionsByHash.delete(tokenHash);

  const userSessions = sessionHashesByUser.get(session.userId);
  if (userSessions) {
    userSessions.delete(tokenHash);
    if (userSessions.size === 0) {
      sessionHashesByUser.delete(session.userId);
    }
  }
}

function deleteSessionByToken(rawToken) {
  if (typeof rawToken !== "string" || !rawToken) return;
  deleteSessionByHash(hashSessionToken(rawToken));
}

function createSession(userId) {
  if (sessionsByHash.size >= MAX_SESSIONS) {
    purgeExpiredSessions();
    if (sessionsByHash.size >= MAX_SESSIONS) {
      const err = new Error("Session capacity reached. Please try again.");
      err.statusCode = 503;
      throw err;
    }
  }

  let userSessions = sessionHashesByUser.get(userId);
  if (!userSessions) {
    userSessions = new Set();
    sessionHashesByUser.set(userId, userSessions);
  }

  // Cap active sessions per user by evicting the oldest one
  while (userSessions.size >= MAX_SESSIONS_PER_USER) {
    const oldestHash = userSessions.values().next().value;
    deleteSessionByHash(oldestHash);
  }

  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashSessionToken(rawToken);

  sessionsByHash.set(tokenHash, {
    userId,
    expiresAt: Date.now() + SESSION_TTL_MS
  });
  userSessions.add(tokenHash);

  return rawToken;
}

// --- Per-Email Distributed Brute-Force Protection ---
function isEmailRateLimited(email) {
  const record = failedLoginsByEmail.get(email);
  if (!record) return false;
  if (record.resetAt <= Date.now()) {
    failedLoginsByEmail.delete(email);
    return false;
  }
  return record.count >= MAX_EMAIL_LOGIN_FAILURES;
}

function recordEmailLoginFailure(email) {
  const now = Date.now();
  const existing = failedLoginsByEmail.get(email);

  if (existing && existing.resetAt > now) {
    existing.count += 1;
    return;
  }

  if (failedLoginsByEmail.size >= MAX_FAILED_EMAIL_RECORDS) {
    // FIFO eviction prevents attackers from disabling tracking by filling the map
    const oldestKey = failedLoginsByEmail.keys().next().value;
    if (oldestKey !== undefined) failedLoginsByEmail.delete(oldestKey);
  }

  failedLoginsByEmail.set(email, {
    count: 1,
    resetAt: now + EMAIL_FAILURE_WINDOW_MS
  });
}

function clearEmailLoginFailures(email) {
  failedLoginsByEmail.delete(email);
}

// Periodic cleanup of expired sessions & failure records
setInterval(() => {
  purgeExpiredSessions();
  const now = Date.now();
  for (const [email, record] of failedLoginsByEmail.entries()) {
    if (record.resetAt <= now) {
      failedLoginsByEmail.delete(email);
    }
  }
}, 1000 * 60 * 15).unref();

// --- Cookie Helpers ---
const baseCookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: IS_PROD,
  path: "/"
};

function setSessionCookie(res, rawToken) {
  res.cookie(SESSION_COOKIE_NAME, rawToken, {
    ...baseCookieOptions,
    maxAge: SESSION_TTL_MS
  });
}

function clearSessionCookie(res) {
  res.clearCookie(SESSION_COOKIE_NAME, baseCookieOptions);
}

// --- Validation Helpers ---
function normalizeAndValidateEmail(email) {
  if (typeof email !== "string") return null;
  const normalized = email.trim().toLowerCase();
  if (!normalized || normalized.length > MAX_EMAIL_LENGTH) return null;
  // Reject ASCII control characters
  if (/[\x00-\x1f\x7f]/.test(normalized)) return null;

  const atIndex = normalized.indexOf("@");
  if (atIndex <= 0 || atIndex !== normalized.lastIndexOf("@")) return null;

  const local = normalized.slice(0, atIndex);
  const domain = normalized.slice(atIndex + 1);

  if (local.length > 64 || domain.length > 253) return null;
  if (/\s/.test(local) || /\s/.test(domain)) return null;
  if (local.startsWith(".") || local.endsWith(".") || local.includes("..")) {
    return null;
  }
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(domain)) return null;

  return normalized;
}

function normalizePassword(password) {
  if (typeof password !== "string") return null;
  return password.normalize("NFC");
}

function validateNewPassword(rawPassword, normalizedEmail) {
  const password = normalizePassword(rawPassword);
  if (password === null) {
    return "Password must be a string.";
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`;
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return `Password must be at most ${MAX_PASSWORD_LENGTH} characters long.`;
  }
  if (password.trim().length === 0) {
    return "Password cannot be only whitespace.";
  }
  if (/^(.)\1+$/.test(password)) {
    return "Password cannot consist of a single repeated character.";
  }

  const lowered = password.toLowerCase();
  if (COMMON_PASSWORDS.has(lowered)) {
    return "Please choose a less common password.";
  }
  if (normalizedEmail) {
    if (lowered.includes(normalizedEmail)) {
      return "Password must not contain your email address.";
    }
    const localPart = normalizedEmail.split("@")[0];
    if (localPart && localPart.length >= 4 && lowered.includes(localPart)) {
      return "Password must not contain your email username.";
    }
  }

  return null;
}

function sanitizeUser(user) {
  return {
    id: user.id,
    email: user.email,
    createdAt: user.createdAt
  };
}

// --- Express App & Security Middleware ---
const app = express();

if (IS_PROD) {
  app.set("trust proxy", 1);
}

app.use(
  helmet({
    hsts: IS_PROD,
    frameguard: { action: "deny" },
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'none'"],
        frameAncestors: ["'none'"]
      }
    }
  })
);

app.use(
  cors({
    origin: FRONTEND_ORIGIN,
    credentials: true,
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type"]
  })
);

app.use(cookieParser());
app.use(express.json({ limit: "10kb" }));

// Prevent caching of any auth responses
app.use("/api/auth", (req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

// CSRF defense-in-depth & JSON object enforcement for state-changing requests
app.use("/api/auth", (req, res, next) => {
  if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") {
    return next();
  }

  const origin = req.get("origin");
  if (origin !== FRONTEND_ORIGIN) {
    return res.status(403).json({ error: "Invalid request origin." });
  }

  if (!req.is("application/json")) {
    return res
      .status(415)
      .json({ error: "Content-Type must be application/json." });
  }

  if (
    req.body === null ||
    typeof req.body !== "object" ||
    Array.isArray(req.body)
  ) {
    return res.status(400).json({ error: "Request body must be a JSON object." });
  }

  return next();
});

// IP-based rate limiters
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many login attempts. Please try again later." }
});

const signupLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many signup attempts. Please try again later." }
});

// --- Auth Routes ---
const authRouter = express.Router();

// POST /api/auth/signup { email, password }
authRouter.post("/signup", signupLimiter, async (req, res, next) => {
  try {
    const email = normalizeAndValidateEmail(req.body.email);
    if (!email) {
      return res.status(400).json({ error: "Please provide a valid email." });
    }

    const passwordError = validateNewPassword(req.body.password, email);
    if (passwordError) {
      return res.status(400).json({ error: passwordError });
    }

    const normalizedPassword = normalizePassword(req.body.password);

    // Check both committed users and in-flight signups synchronously before any await
    if (usersByEmail.has(email) || pendingSignups.has(email)) {
      // Equalize timing with a real signup so response latency doesn't leak email existence
      await verifyPassword(normalizedPassword, DUMMY_PASSWORD_HASH);
      return res.status(400).json({
        error: "Unable to create account. If you already have one, try signing in."
      });
    }

    if (usersByEmail.size + pendingSignups.size >= MAX_USERS) {
      return res.status(503).json({
        error: "Service is currently at capacity. Please try again later."
      });
    }

    pendingSignups.add(email);
    try {
      const passwordHash = await hashPassword(normalizedPassword);
      const user = {
        id: crypto.randomUUID(),
        email,
        passwordHash,
        createdAt: new Date().toISOString()
      };

      // Allocate session before committing user so capacity errors remain atomic
      const sessionToken = createSession(user.id);

      usersByEmail.set(email, user);
      usersById.set(user.id, user);

      // Rotate any pre-existing session to prevent session fixation
      deleteSessionByToken(req.cookies?.[SESSION_COOKIE_NAME]);
      setSessionCookie(res, sessionToken);

      return res.status(201).json({ user: sanitizeUser(user) });
    } finally {
      pendingSignups.delete(email);
    }
  } catch (err) {
    return next(err);
  }
});

// POST /api/auth/login { email, password }
authRouter.post("/login", loginLimiter, async (req, res, next) => {
  try {
    const email = normalizeAndValidateEmail(req.body.email);
    const password = normalizePassword(req.body.password);

    if (
      !email ||
      password === null ||
      password.length === 0 ||
      password.length > MAX_PASSWORD_LENGTH
    ) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    // Track per-email failures across both existing and non-existing accounts
    if (isEmailRateLimited(email)) {
      return res.status(429).json({
        error: "Too many login attempts. Please try again later."
      });
    }

    const user = usersByEmail.get(email);
    if (!user) {
      await verifyPassword(password, DUMMY_PASSWORD_HASH);
      recordEmailLoginFailure(email);
      return res.status(401).json({ error: "Invalid email or password." });
    }

    const isValid = await verifyPassword(password, user.passwordHash);
    if (!isValid) {
      recordEmailLoginFailure(email);
      return res.status(401).json({ error: "Invalid email or password." });
    }

    clearEmailLoginFailures(email);

    // Rotate session ID on login to prevent session fixation
    deleteSessionByToken(req.cookies?.[SESSION_COOKIE_NAME]);
    const sessionToken = createSession(user.id);
    setSessionCookie(res, sessionToken);

    return res.status(200).json({ user: sanitizeUser(user) });
  } catch (err) {
    return next(err);
  }
});

// POST /api/auth/logout
authRouter.post("/logout", (req, res) => {
  deleteSessionByToken(req.cookies?.[SESSION_COOKIE_NAME]);
  clearSessionCookie(res);
  return res.status(200).json({ message: "Logged out successfully." });
});

// GET /api/auth/me
authRouter.get("/me", (req, res) => {
  const rawToken = req.cookies?.[SESSION_COOKIE_NAME];
  if (typeof rawToken !== "string" || !rawToken) {
    return res.status(401).json({ error: "Not authenticated." });
  }

  const tokenHash = hashSessionToken(rawToken);
  const session = sessionsByHash.get(tokenHash);
  if (!session || session.expiresAt <= Date.now()) {
    deleteSessionByHash(tokenHash);
    clearSessionCookie(res);
    return res.status(401).json({ error: "Not authenticated." });
  }

  const user = usersById.get(session.userId);
  if (!user) {
    deleteSessionByHash(tokenHash);
    clearSessionCookie(res);
    return res.status(401).json({ error: "Not authenticated." });
  }

  return res.status(200).json({ user: sanitizeUser(user) });
});

app.use("/api/auth", authRouter);

// JSON 404 handler (avoids Express default HTML response & fingerprinting)
app.use((req, res) => {
  res.status(404).json({ error: "Not found." });
});

// Safe error handler (never leak stack traces or request payloads)
app.use((err, req, res, next) => {
  if (err?.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Invalid JSON payload." });
  }
  if (err?.type === "entity.too.large") {
    return res.status(413).json({ error: "Payload too large." });
  }
  if (err?.statusCode === 503) {
    return res.status(503).json({ error: err.message });
  }

  console.error("Unhandled server error:", err?.message || "Unknown error");
  return res.status(500).json({ error: "Internal server error." });
});

app.listen(PORT, () => {
  console.log(`Auth server listening on http://localhost:${PORT}`);
});
