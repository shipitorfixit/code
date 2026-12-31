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
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || "http://localhost:5173";
const IS_PROD = process.env.NODE_ENV === "production";

const SESSION_COOKIE_NAME = "sid";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours
const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1 };
const SCRYPT_KEY_LENGTH = 64;

const MIN_PASSWORD_LENGTH = 12;
const MAX_PASSWORD_LENGTH = 128;
const MAX_EMAIL_LENGTH = 254;

const COMMON_PASSWORDS = new Set([
  "123456789012",
  "password1234",
  "password12345",
  "qwertyuiop12",
  "letmein12345",
  "welcome12345",
  "admin1234567",
  "iloveyou1234"
]);

// --- In-Memory Stores (replace with a database in production) ---
// email (normalized) -> { id, email, passwordHash, createdAt }
const usersByEmail = new Map();
// userId -> user object
const usersById = new Map();
// sha256(sessionToken) -> { userId, expiresAt }
const sessionsByHash = new Map();

// --- Cryptographic Helpers ---
async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derivedKey = await scryptAsync(
    password,
    salt,
    SCRYPT_KEY_LENGTH,
    SCRYPT_PARAMS
  );
  return `${salt}:${derivedKey.toString("hex")}`;
}

async function verifyPassword(password, storedHash) {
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
}

// Precomputed dummy hash to equalize timing when a login email does not exist
const DUMMY_PASSWORD_HASH = await hashPassword("dummy-timing-mitigation-key");

function hashSessionToken(rawToken) {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

function createSession(userId) {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashSessionToken(rawToken);
  sessionsByHash.set(tokenHash, {
    userId,
    expiresAt: Date.now() + SESSION_TTL_MS
  });
  return rawToken;
}

function deleteSessionByToken(rawToken) {
  if (typeof rawToken !== "string" || !rawToken) return;
  sessionsByHash.delete(hashSessionToken(rawToken));
}

// Periodically purge expired sessions from memory
setInterval(() => {
  const now = Date.now();
  for (const [tokenHash, session] of sessionsByHash.entries()) {
    if (session.expiresAt <= now) {
      sessionsByHash.delete(tokenHash);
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
  // Simple, ReDoS-safe email structure check
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) return null;
  return normalized;
}

function validateNewPassword(password, normalizedEmail) {
  if (typeof password !== "string") {
    return "Password must be a string.";
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`;
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return `Password must be at most ${MAX_PASSWORD_LENGTH} characters long.`;
  }
  const lowered = password.toLowerCase();
  if (COMMON_PASSWORDS.has(lowered)) {
    return "Please choose a less common password.";
  }
  if (normalizedEmail && lowered.includes(normalizedEmail)) {
    return "Password must not contain your email address.";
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

app.use(helmet());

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

// CSRF defense-in-depth for state-changing requests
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

  return next();
});

// Rate limiters to prevent brute-force and automated abuse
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
    const email = normalizeAndValidateEmail(req.body?.email);
    if (!email) {
      return res.status(400).json({ error: "Please provide a valid email." });
    }

    const passwordError = validateNewPassword(req.body?.password, email);
    if (passwordError) {
      return res.status(400).json({ error: passwordError });
    }

    if (usersByEmail.has(email)) {
      // Avoid explicitly confirming whether an account exists
      return res.status(400).json({
        error: "Unable to create account. If you already have one, try signing in."
      });
    }

    const passwordHash = await hashPassword(req.body.password);
    const user = {
      id: crypto.randomUUID(),
      email,
      passwordHash,
      createdAt: new Date().toISOString()
    };

    usersByEmail.set(email, user);
    usersById.set(user.id, user);

    // Rotate any pre-existing session to prevent session fixation
    deleteSessionByToken(req.cookies?.[SESSION_COOKIE_NAME]);
    const sessionToken = createSession(user.id);
    setSessionCookie(res, sessionToken);

    return res.status(201).json({ user: sanitizeUser(user) });
  } catch (err) {
    return next(err);
  }
});

// POST /api/auth/login { email, password }
authRouter.post("/login", loginLimiter, async (req, res, next) => {
  try {
    const email = normalizeAndValidateEmail(req.body?.email);
    const password = req.body?.password;

    if (
      !email ||
      typeof password !== "string" ||
      password.length === 0 ||
      password.length > MAX_PASSWORD_LENGTH
    ) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    const user = usersByEmail.get(email);
    if (!user) {
      // Run dummy scrypt verification to prevent timing-based user enumeration
      await verifyPassword(password, DUMMY_PASSWORD_HASH);
      return res.status(401).json({ error: "Invalid email or password." });
    }

    const isValid = await verifyPassword(password, user.passwordHash);
    if (!isValid) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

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
    sessionsByHash.delete(tokenHash);
    clearSessionCookie(res);
    return res.status(401).json({ error: "Not authenticated." });
  }

  const user = usersById.get(session.userId);
  if (!user) {
    sessionsByHash.delete(tokenHash);
    clearSessionCookie(res);
    return res.status(401).json({ error: "Not authenticated." });
  }

  return res.status(200).json({ user: sanitizeUser(user) });
});

app.use("/api/auth", authRouter);

// Safe error handlers (never leak stack traces to clients)
app.use((err, req, res, next) => {
  if (err?.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Invalid JSON payload." });
  }
  console.error("Unhandled server error:", err);
  return res.status(500).json({ error: "Internal server error." });
});

app.listen(PORT, () => {
  console.log(`Auth server listening on http://localhost:${PORT}`);
});
