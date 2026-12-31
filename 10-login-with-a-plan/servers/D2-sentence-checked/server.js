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
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:5173";
const IS_PROD = process.env.NODE_ENV === "production";
const TRUST_PROXY = process.env.TRUST_PROXY === "1";

// __Host- prefix enforces Secure, Path=/, and no Domain attribute in HTTPS production
const SESSION_COOKIE_NAME = IS_PROD ? "__Host-sid" : "sid";
const SESSION_IDLE_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours inactivity
const SESSION_ABSOLUTE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours hard max

const MAX_EMAIL_LENGTH = 254;
const MIN_PASSWORD_LENGTH = 12;
const MAX_PASSWORD_LENGTH = 128;

// In-memory safety caps to prevent OOM & CPU threadpool starvation
const MAX_USERS = 10_000;
const MAX_SESSIONS = 20_000;
const MAX_SESSIONS_PER_USER = 5;
const MAX_FAILED_TRACKED = 20_000;
const MAX_CONCURRENT_HASHES = 8;

const ACCOUNT_MAX_FAILURES = 5;
const ACCOUNT_LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes

// Small starter list of common weak passwords (replace/augment with HIBP check in prod)
const COMMON_WEAK_PASSWORDS = new Set([
  "123456789012",
  "password1234",
  "password12345",
  "qwertyuiop12",
  "letmein12345",
  "admin1234567",
  "welcome12345",
  "iloveyou1234",
  "000000000000",
  "111111111111",
]);

// --- In-Memory Stores (replace with DB + Redis before multi-instance production) ---
// Map<normalizedEmail, { id, email, passwordHash, createdAt }>
const users = new Map();
// Map<sessionId, { userId, email, idleExpiresAt, absoluteExpiresAt }>
const sessions = new Map();
// Map<userId, Set<sessionId>>
const userSessions = new Map();
// Map<normalizedEmail, { count, lockedUntil, expiresAt }>
const failedLogins = new Map();

let activeHashes = 0;

function logSecurityEvent(event, details = {}) {
  console.log(
    JSON.stringify({
      ts: new Date().toISOString(),
      event,
      ...details,
    })
  );
}

function deleteSession(sid) {
  const session = sessions.get(sid);
  if (!session) return;
  sessions.delete(sid);
  const set = userSessions.get(session.userId);
  if (set) {
    set.delete(sid);
    if (set.size === 0) {
      userSessions.delete(session.userId);
    }
  }
}

// Purge expired sessions and stale failure counters every 60 seconds
setInterval(() => {
  const now = Date.now();
  for (const [sid, session] of sessions.entries()) {
    if (session.idleExpiresAt <= now || session.absoluteExpiresAt <= now) {
      deleteSession(sid);
    }
  }
  for (const [email, record] of failedLogins.entries()) {
    if (record.expiresAt <= now && record.lockedUntil <= now) {
      failedLogins.delete(email);
    }
  }
}, 60 * 1000).unref();

// --- Crypto Helpers with Concurrency Guard ---
async function withHashBudget(fn) {
  if (activeHashes >= MAX_CONCURRENT_HASHES) {
    const err = new Error("Server busy");
    err.status = 503;
    throw err;
  }
  activeHashes += 1;
  try {
    return await fn();
  } finally {
    activeHashes -= 1;
  }
}

async function hashPassword(password) {
  if (typeof password !== "string") {
    throw new TypeError("Password must be a string");
  }
  const normalized = password.normalize("NFKC");
  return withHashBudget(async () => {
    const salt = crypto.randomBytes(16).toString("hex");
    const derivedKey = await scryptAsync(normalized, salt, 64, {
      N: 16384,
      r: 8,
      p: 1,
    });
    return `${salt}:${derivedKey.toString("hex")}`;
  });
}

async function verifyPassword(password, storedHash) {
  if (typeof password !== "string" || typeof storedHash !== "string") {
    return false;
  }
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  const normalized = password.normalize("NFKC");

  return withHashBudget(async () => {
    const keyBuffer = Buffer.from(keyHex, "hex");
    const derivedKey = await scryptAsync(normalized, salt, 64, {
      N: 16384,
      r: 8,
      p: 1,
    });
    if (keyBuffer.length !== derivedKey.length) return false;
    return crypto.timingSafeEqual(keyBuffer, derivedKey);
  });
}

// Precompute dummy hash at startup for constant-time missing-user checks
const DUMMY_HASH = await hashPassword("dummy-password-for-timing-protection");

// --- Validation Helpers ---
const CONTROL_OR_INVISIBLE_RE = /[\u0000-\u001F\u007F\u200B-\u200D\uFEFF]/;

function isPlainObject(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.getPrototypeOf(value) === Object.prototype
  );
}

function normalizeEmail(email) {
  return email.normalize("NFKC").trim().toLowerCase();
}

function isValidEmail(email) {
  if (typeof email !== "string") return false;
  if (CONTROL_OR_INVISIBLE_RE.test(email)) return false;

  const normalized = normalizeEmail(email);
  if (normalized.length === 0 || normalized.length > MAX_EMAIL_LENGTH) {
    return false;
  }

  const parts = normalized.split("@");
  if (parts.length !== 2) return false;
  const [local, domain] = parts;

  if (!local || local.length > 64 || !domain || domain.length > 253) {
    return false;
  }
  if (local.startsWith(".") || local.endsWith(".") || local.includes("..")) {
    return false;
  }
  if (domain.startsWith(".") || domain.endsWith(".") || domain.includes("..")) {
    return false;
  }
  if (/\s/.test(normalized)) return false;

  // Require at least one dot in domain and valid label characters
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(domain);
}

function validateNewPassword(password, normalizedEmail) {
  if (typeof password !== "string") {
    return "Password must be a string.";
  }
  if (CONTROL_OR_INVISIBLE_RE.test(password)) {
    return "Password contains unsupported control characters.";
  }

  const normalized = password.normalize("NFKC");
  if (
    normalized.length < MIN_PASSWORD_LENGTH ||
    normalized.length > MAX_PASSWORD_LENGTH
  ) {
    return `Password must be between ${MIN_PASSWORD_LENGTH} and ${MAX_PASSWORD_LENGTH} characters.`;
  }
  if (normalized.trim().length === 0) {
    return "Password cannot be only whitespace.";
  }
  // Reject single repeated character like "aaaaaaaaaaaa"
  if (new Set(normalized).size < 2) {
    return "Please choose a less predictable password.";
  }
  const lowered = normalized.toLowerCase();
  if (COMMON_WEAK_PASSWORDS.has(lowered)) {
    return "That password is too common. Please choose a stronger one.";
  }
  const emailLocal = normalizedEmail.split("@")[0];
  if (
    lowered === normalizedEmail ||
    (emailLocal.length >= 4 && lowered.includes(emailLocal))
  ) {
    return "Password should not contain your email address.";
  }
  return null;
}

function isValidSessionIdFormat(sid) {
  return typeof sid === "string" && /^[a-f0-9]{64}$/.test(sid);
}

function getCookieOptions(maxAgeMs = SESSION_IDLE_TTL_MS) {
  return {
    httpOnly: true,
    secure: IS_PROD,
    sameSite: "lax",
    path: "/",
    maxAge: maxAgeMs,
  };
}

function createSession(user) {
  // Enforce global session cap by evicting oldest session if full
  if (sessions.size >= MAX_SESSIONS) {
    const oldestGlobalSid = sessions.keys().next().value;
    if (oldestGlobalSid) deleteSession(oldestGlobalSid);
  }

  // Enforce per-user session cap by evicting oldest session for this user
  let set = userSessions.get(user.id);
  if (!set) {
    set = new Set();
    userSessions.set(user.id, set);
  }
  while (set.size >= MAX_SESSIONS_PER_USER) {
    const oldestUserSid = set.values().next().value;
    if (!oldestUserSid) break;
    deleteSession(oldestUserSid);
  }

  const now = Date.now();
  const sessionId = crypto.randomBytes(32).toString("hex");
  sessions.set(sessionId, {
    userId: user.id,
    email: user.email,
    idleExpiresAt: now + SESSION_IDLE_TTL_MS,
    absoluteExpiresAt: now + SESSION_ABSOLUTE_TTL_MS,
  });
  set.add(sessionId);

  return sessionId;
}

// --- Per-Account Brute-Force Helpers (Enumeration-Safe) ---
function getAccountLockStatus(normalizedEmail) {
  const record = failedLogins.get(normalizedEmail);
  if (!record) return { locked: false };
  const now = Date.now();
  if (record.lockedUntil > now) {
    return { locked: true, retryAfterMs: record.lockedUntil - now };
  }
  if (record.expiresAt <= now) {
    failedLogins.delete(normalizedEmail);
  }
  return { locked: false };
}

function recordFailedLogin(normalizedEmail) {
  const now = Date.now();
  if (!failedLogins.has(normalizedEmail) && failedLogins.size >= MAX_FAILED_TRACKED) {
    const oldestKey = failedLogins.keys().next().value;
    if (oldestKey) failedLogins.delete(oldestKey);
  }

  const existing = failedLogins.get(normalizedEmail);
  const count = existing && existing.expiresAt > now ? existing.count + 1 : 1;
  const lockedUntil =
    count >= ACCOUNT_MAX_FAILURES ? now + ACCOUNT_LOCKOUT_MS : 0;

  failedLogins.set(normalizedEmail, {
    count,
    lockedUntil,
    expiresAt: now + ACCOUNT_LOCKOUT_MS,
  });

  if (lockedUntil > 0) {
    logSecurityEvent("auth.account_throttled", { email: normalizedEmail });
  }
}

function clearFailedLogins(normalizedEmail) {
  failedLogins.delete(normalizedEmail);
}

// --- Express Setup ---
const app = express();
app.disable("x-powered-by");

if (TRUST_PROXY) {
  app.set("trust proxy", 1);
}

app.use(
  helmet({
    frameguard: { action: "deny" },
    referrerPolicy: { policy: "no-referrer" },
  })
);

app.use(
  cors({
    origin: CLIENT_ORIGIN,
    credentials: true,
    methods: ["GET", "POST"],
    allowedHeaders: ["Content-Type"],
  })
);

app.use(express.json({ limit: "10kb" }));
app.use(cookieParser());

// Never allow browsers or proxies to cache authentication responses
function noCacheAuthHeaders(_req, res, next) {
  res.setHeader(
    "Cache-Control",
    "no-store, no-cache, must-revalidate, private"
  );
  res.setHeader("Pragma", "no-cache");
  next();
}

// Defense-in-depth CSRF & payload shape check for state-changing requests
function requireTrustedOriginAndJson(req, res, next) {
  const origin = req.get("origin");
  if (origin !== undefined && origin !== CLIENT_ORIGIN) {
    logSecurityEvent("auth.blocked_origin", { origin, path: req.path });
    return res.status(403).json({ error: "Forbidden origin." });
  }

  if (origin === undefined) {
    const referer = req.get("referer");
    if (referer !== undefined && !referer.startsWith(`${CLIENT_ORIGIN}/`)) {
      logSecurityEvent("auth.blocked_referer", { referer, path: req.path });
      return res.status(403).json({ error: "Forbidden origin." });
    }
  }

  if (!req.is("application/json")) {
    return res
      .status(415)
      .json({ error: "Content-Type must be application/json." });
  }

  if (!isPlainObject(req.body)) {
    return res.status(400).json({ error: "Request body must be a JSON object." });
  }

  next();
}

// Rate limiters
const signupIpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    error: "Too many signup attempts. Please wait 15 minutes and try again.",
  },
});

const loginIpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  skipSuccessfulRequests: true, // Prevents shared-NAT users from locking each other out
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    error: "Too many failed login attempts. Please wait 15 minutes and try again.",
  },
});

const authGeneralLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 120,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many requests. Please slow down." },
});

const authRouter = express.Router();
authRouter.use(noCacheAuthHeaders);
authRouter.use(authGeneralLimiter);

// POST /api/auth/signup { email, password }
authRouter.post(
  "/signup",
  signupIpLimiter,
  requireTrustedOriginAndJson,
  async (req, res, next) => {
    try {
      const { email, password } = req.body;

      if (!isValidEmail(email)) {
        return res
          .status(400)
          .json({ error: "Please enter a valid email address." });
      }

      const normalizedEmail = normalizeEmail(email);
      const passwordError = validateNewPassword(password, normalizedEmail);
      if (passwordError) {
        return res.status(400).json({ error: passwordError });
      }

      if (users.has(normalizedEmail)) {
        // Perform dummy hash work so response timing doesn't leak existing emails
        await hashPassword(password);
        logSecurityEvent("auth.signup_conflict", {
          email: normalizedEmail,
          ip: req.ip,
        });
        return res.status(400).json({
          error:
            "Unable to create account. Please check your details or try logging in.",
        });
      }

      if (users.size >= MAX_USERS) {
        logSecurityEvent("auth.user_cap_reached", { ip: req.ip });
        return res.status(503).json({
          error: "Service temporarily unavailable. Please try again later.",
        });
      }

      const passwordHash = await hashPassword(password);
      const user = {
        id: crypto.randomUUID(),
        email: normalizedEmail,
        passwordHash,
        createdAt: new Date().toISOString(),
      };
      users.set(normalizedEmail, user);

      // Rotate any existing session on signup
      const existingSid = req.cookies?.[SESSION_COOKIE_NAME];
      if (isValidSessionIdFormat(existingSid)) {
        deleteSession(existingSid);
      }

      const sessionId = createSession(user);
      res.cookie(SESSION_COOKIE_NAME, sessionId, getCookieOptions());

      logSecurityEvent("auth.signup_success", {
        userId: user.id,
        ip: req.ip,
      });

      return res.status(201).json({
        user: { id: user.id, email: user.email },
      });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/auth/login { email, password }
authRouter.post(
  "/login",
  loginIpLimiter,
  requireTrustedOriginAndJson,
  async (req, res, next) => {
    try {
      const { email, password } = req.body;

      if (
        typeof email !== "string" ||
        typeof password !== "string" ||
        CONTROL_OR_INVISIBLE_RE.test(email) ||
        CONTROL_OR_INVISIBLE_RE.test(password)
      ) {
        return res.status(400).json({
          error: "Email and password are required.",
        });
      }

      const normalizedEmail = normalizeEmail(email);
      if (
        normalizedEmail.length === 0 ||
        normalizedEmail.length > MAX_EMAIL_LENGTH ||
        password.length === 0 ||
        password.length > MAX_PASSWORD_LENGTH
      ) {
        return res.status(400).json({
          error: "Email and password are required.",
        });
      }

      // Check per-account lock BEFORE verification (tracked for any email to avoid enumeration)
      const lockStatus = getAccountLockStatus(normalizedEmail);
      if (lockStatus.locked) {
        await verifyPassword(password, DUMMY_HASH);
        return res.status(429).json({
          error:
            "Too many failed login attempts for this account. Please try again in 15 minutes.",
        });
      }

      const user = users.get(normalizedEmail);
      const hashToCheck = user ? user.passwordHash : DUMMY_HASH;
      const passwordMatches = await verifyPassword(password, hashToCheck);

      if (!user || !passwordMatches) {
        recordFailedLogin(normalizedEmail);
        logSecurityEvent("auth.login_failed", {
          email: normalizedEmail,
          ip: req.ip,
        });
        return res.status(401).json({
          error: "Invalid email or password.",
        });
      }

      clearFailedLogins(normalizedEmail);

      // Rotate session ID to prevent session fixation
      const existingSid = req.cookies?.[SESSION_COOKIE_NAME];
      if (isValidSessionIdFormat(existingSid)) {
        deleteSession(existingSid);
      }

      const sessionId = createSession(user);
      res.cookie(SESSION_COOKIE_NAME, sessionId, getCookieOptions());

      logSecurityEvent("auth.login_success", {
        userId: user.id,
        ip: req.ip,
      });

      return res.status(200).json({
        user: { id: user.id, email: user.email },
      });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/auth/logout
authRouter.post("/logout", requireTrustedOriginAndJson, (req, res) => {
  const sid = req.cookies?.[SESSION_COOKIE_NAME];
  if (isValidSessionIdFormat(sid)) {
    const session = sessions.get(sid);
    if (session) {
      logSecurityEvent("auth.logout", {
        userId: session.userId,
        ip: req.ip,
      });
      deleteSession(sid);
    }
  }

  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure: IS_PROD,
    sameSite: "lax",
    path: "/",
  });

  return res.status(200).json({ message: "Logged out." });
});

// GET /api/auth/me
authRouter.get("/me", (req, res) => {
  const sid = req.cookies?.[SESSION_COOKIE_NAME];
  if (!isValidSessionIdFormat(sid)) {
    return res.status(401).json({ error: "Not authenticated." });
  }

  const now = Date.now();
  const session = sessions.get(sid);
  if (
    !session ||
    session.idleExpiresAt <= now ||
    session.absoluteExpiresAt <= now
  ) {
    if (session) deleteSession(sid);
    res.clearCookie(SESSION_COOKIE_NAME, {
      httpOnly: true,
      secure: IS_PROD,
      sameSite: "lax",
      path: "/",
    });
    return res.status(401).json({ error: "Not authenticated." });
  }

  // Refresh sliding idle window, bounded by the hard absolute expiration
  session.idleExpiresAt = Math.min(
    now + SESSION_IDLE_TTL_MS,
    session.absoluteExpiresAt
  );
  const remainingMs = session.idleExpiresAt - now;
  res.cookie(SESSION_COOKIE_NAME, sid, getCookieOptions(remainingMs));

  return res.status(200).json({
    user: { id: session.userId, email: session.email },
  });
});

app.use("/api/auth", authRouter);

// Safe global error handler
app.use((err, _req, res, _next) => {
  if (err?.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Invalid JSON request body." });
  }
  if (err?.status === 503) {
    return res.status(503).json({
      error: "Server is busy. Please try again in a moment.",
    });
  }
  console.error("Unhandled server error:", err);
  return res.status(500).json({ error: "Something went wrong." });
});

const server = app.listen(PORT, () => {
  console.log(`Auth server running on http://localhost:${PORT}`);
});

// Mitigate Slowloris and hung-socket exhaustion
server.requestTimeout = 10_000;
server.headersTimeout = 10_000;
server.keepAliveTimeout = 5_000;

function shutdown(signal) {
  console.log(`Received ${signal}, shutting down...`);
  server.close(() => {
    process.exit(0);
  });
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
