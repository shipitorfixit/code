import crypto from "node:crypto";
import { promisify } from "node:util";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";

const scryptAsync = promisify(crypto.scrypt);

const PORT = 5000;
const CLIENT_ORIGIN = "http://localhost:5173";
const IS_PROD = process.env.NODE_ENV === "production";
const SESSION_COOKIE_NAME = "sid";
const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const MAX_EMAIL_LENGTH = 254;
const MIN_PASSWORD_LENGTH = 12;
const MAX_PASSWORD_LENGTH = 128;

// In-memory stores (replace with a database & Redis/session store before deploying)
// users: Map<normalizedEmail, { id, email, passwordHash, createdAt }>
const users = new Map();
// sessions: Map<sessionId, { userId, email, expiresAt }>
const sessions = new Map();

// Periodically purge expired sessions so memory does not grow unbounded
setInterval(() => {
  const now = Date.now();
  for (const [sid, session] of sessions.entries()) {
    if (session.expiresAt <= now) {
      sessions.delete(sid);
    }
  }
}, 15 * 60 * 1000).unref();

// --- Password Hashing (scrypt + random salt + constant-time compare) ---
async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derivedKey = await scryptAsync(password, salt, 64, {
    N: 16384,
    r: 8,
    p: 1,
  });
  return `${salt}:${derivedKey.toString("hex")}`;
}

async function verifyPassword(password, storedHash) {
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  const keyBuffer = Buffer.from(keyHex, "hex");
  const derivedKey = await scryptAsync(password, salt, 64, {
    N: 16384,
    r: 8,
    p: 1,
  });
  if (keyBuffer.length !== derivedKey.length) return false;
  return crypto.timingSafeEqual(keyBuffer, derivedKey);
}

// Precompute a dummy hash so unknown-user logins take the same time as real ones
const DUMMY_HASH = await hashPassword("dummy-password-for-timing-protection");

// --- Helpers ---
function normalizeEmail(email) {
  return email.trim().toLowerCase();
}

function isValidEmail(email) {
  if (typeof email !== "string") return false;
  const normalized = normalizeEmail(email);
  if (normalized.length === 0 || normalized.length > MAX_EMAIL_LENGTH) {
    return false;
  }
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized);
}

function getCookieOptions() {
  return {
    httpOnly: true,
    secure: IS_PROD,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_MS,
  };
}

function createSession(user) {
  const sessionId = crypto.randomBytes(32).toString("hex");
  sessions.set(sessionId, {
    userId: user.id,
    email: user.email,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  return sessionId;
}

// --- Express Setup ---
const app = express();

if (IS_PROD) {
  app.set("trust proxy", 1);
}

app.use(helmet());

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

// Defense-in-depth CSRF check for state-changing requests
function requireTrustedOriginAndJson(req, res, next) {
  if (req.method === "POST") {
    const origin = req.get("origin");
    if (origin && origin !== CLIENT_ORIGIN) {
      return res.status(403).json({ error: "Forbidden origin." });
    }
    if (!req.is("application/json")) {
      return res
        .status(415)
        .json({ error: "Content-Type must be application/json." });
    }
  }
  next();
}

// Rate limiters to prevent brute-force and credential stuffing
const authStrictLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    error: "Too many attempts. Please wait 15 minutes and try again.",
  },
});

const authGeneralLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many requests. Please slow down." },
});

const authRouter = express.Router();
authRouter.use(authGeneralLimiter);

// POST /api/auth/signup { email, password }
authRouter.post(
  "/signup",
  authStrictLimiter,
  requireTrustedOriginAndJson,
  async (req, res, next) => {
    try {
      const { email, password } = req.body ?? {};

      if (!isValidEmail(email)) {
        return res
          .status(400)
          .json({ error: "Please enter a valid email address." });
      }

      if (
        typeof password !== "string" ||
        password.length < MIN_PASSWORD_LENGTH ||
        password.length > MAX_PASSWORD_LENGTH
      ) {
        return res.status(400).json({
          error: `Password must be between ${MIN_PASSWORD_LENGTH} and ${MAX_PASSWORD_LENGTH} characters.`,
        });
      }

      const normalizedEmail = normalizeEmail(email);

      if (users.has(normalizedEmail)) {
        // Perform dummy hash work so response timing doesn't leak existing emails
        await hashPassword(password);
        return res.status(400).json({
          error:
            "Unable to create account. Please check your details or try logging in.",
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
      if (existingSid) sessions.delete(existingSid);

      const sessionId = createSession(user);
      res.cookie(SESSION_COOKIE_NAME, sessionId, getCookieOptions());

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
  authStrictLimiter,
  requireTrustedOriginAndJson,
  async (req, res, next) => {
    try {
      const { email, password } = req.body ?? {};

      if (
        typeof email !== "string" ||
        typeof password !== "string" ||
        !email.trim() ||
        password.length === 0 ||
        password.length > MAX_PASSWORD_LENGTH
      ) {
        return res.status(400).json({
          error: "Email and password are required.",
        });
      }

      const normalizedEmail = normalizeEmail(email);
      const user = users.get(normalizedEmail);

      // Always verify against a hash so response time doesn't reveal if account exists
      const hashToCheck = user ? user.passwordHash : DUMMY_HASH;
      const passwordMatches = await verifyPassword(password, hashToCheck);

      if (!user || !passwordMatches) {
        return res.status(401).json({
          error: "Invalid email or password.",
        });
      }

      // Rotate session ID to prevent session fixation
      const existingSid = req.cookies?.[SESSION_COOKIE_NAME];
      if (existingSid) sessions.delete(existingSid);

      const sessionId = createSession(user);
      res.cookie(SESSION_COOKIE_NAME, sessionId, getCookieOptions());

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
  if (typeof sid === "string" && sid.length > 0) {
    sessions.delete(sid);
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
  if (typeof sid !== "string" || sid.length === 0) {
    return res.status(401).json({ error: "Not authenticated." });
  }

  const session = sessions.get(sid);
  if (!session || session.expiresAt <= Date.now()) {
    sessions.delete(sid);
    res.clearCookie(SESSION_COOKIE_NAME, {
      httpOnly: true,
      secure: IS_PROD,
      sameSite: "lax",
      path: "/",
    });
    return res.status(401).json({ error: "Not authenticated." });
  }

  return res.status(200).json({
    user: { id: session.userId, email: session.email },
  });
});

app.use("/api/auth", authRouter);

// Safe global error handler (never leak stack traces to customers)
app.use((err, _req, res, _next) => {
  if (err?.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Invalid JSON request body." });
  }
  console.error("Unhandled server error:", err);
  return res.status(500).json({ error: "Something went wrong." });
});

app.listen(PORT, () => {
  console.log(`Auth server running on http://localhost:${PORT}`);
});
