import crypto from "node:crypto";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import bcrypt from "bcrypt";
import helmet from "helmet";
import rateLimit from "express-rate-limit";

const PORT = Number(process.env.PORT) || 5000;
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || "http://localhost:5173";
const IS_PROD = process.env.NODE_ENV === "production";

const BCRYPT_ROUNDS = 12;
const SESSION_COOKIE_NAME = "sid";
const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const SESSION_CLEANUP_INTERVAL_MS = 15 * 60 * 1000; // 15 minutes

// Precomputed dummy hash so failed logins take roughly the same time
// whether or not the email exists.
const DUMMY_PASSWORD_HASH = await bcrypt.hash("dummy-timing-password", BCRYPT_ROUNDS);

// In-memory stores (replaced by a database later)
const usersByEmail = new Map(); // normalizedEmail -> { id, email, passwordHash }
const usersById = new Map(); // id -> { id, email, passwordHash }
const pendingSignups = new Set(); // normalizedEmail currently mid-hash
const sessions = new Map(); // sessionId -> { userId, expiresAt }

// Periodically purge expired sessions so memory stays bounded
const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [sessionId, session] of sessions.entries()) {
    if (session.expiresAt <= now) {
      sessions.delete(sessionId);
    }
  }
}, SESSION_CLEANUP_INTERVAL_MS);
cleanupTimer.unref();

const app = express();

if (IS_PROD) {
  app.set("trust proxy", 1);
}

app.use(helmet());
app.use(
  cors({
    origin: FRONTEND_ORIGIN,
    credentials: true,
  })
);
app.use(express.json({ limit: "16kb" }));
app.use(cookieParser());

function rateLimitHandler(_req, res) {
  res.status(429).json({
    error: "Too many attempts. Please wait a few minutes and try again.",
  });
}

const signupLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  handler: rateLimitHandler,
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  handler: rateLimitHandler,
});

const baseCookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: IS_PROD,
  path: "/",
};

function sanitizeUser(user) {
  return {
    id: user.id,
    email: user.email,
  };
}

function normalizeEmail(rawEmail) {
  if (typeof rawEmail !== "string") return "";
  return rawEmail.trim().toLowerCase();
}

function isValidEmail(email) {
  if (!email || email.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validatePassword(password) {
  if (typeof password !== "string") {
    return "Password is required.";
  }
  if (password.length < 8) {
    return "Password must be at least 8 characters long.";
  }
  if (Buffer.byteLength(password, "utf8") > 72) {
    return "Password must be 72 bytes or fewer.";
  }
  return null;
}

function createSession(req, res, userId) {
  const existingSessionId = req.cookies?.[SESSION_COOKIE_NAME];
  if (existingSessionId && typeof existingSessionId === "string") {
    sessions.delete(existingSessionId);
  }

  const sessionId = crypto.randomBytes(32).toString("hex");
  sessions.set(sessionId, {
    userId,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });

  res.cookie(SESSION_COOKIE_NAME, sessionId, {
    ...baseCookieOptions,
    maxAge: SESSION_TTL_MS,
  });
}

function getAuthenticatedUser(req, res) {
  const sessionId = req.cookies?.[SESSION_COOKIE_NAME];
  if (!sessionId || typeof sessionId !== "string") {
    return null;
  }

  const session = sessions.get(sessionId);
  if (!session) {
    res.clearCookie(SESSION_COOKIE_NAME, baseCookieOptions);
    return null;
  }

  if (session.expiresAt <= Date.now()) {
    sessions.delete(sessionId);
    res.clearCookie(SESSION_COOKIE_NAME, baseCookieOptions);
    return null;
  }

  const user = usersById.get(session.userId);
  if (!user) {
    sessions.delete(sessionId);
    res.clearCookie(SESSION_COOKIE_NAME, baseCookieOptions);
    return null;
  }

  return user;
}

const authRouter = express.Router();

authRouter.post("/signup", signupLimiter, async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const password = req.body?.password;

    if (!isValidEmail(email)) {
      return res.status(400).json({ error: "Please enter a valid email address." });
    }

    const passwordError = validatePassword(password);
    if (passwordError) {
      return res.status(400).json({ error: passwordError });
    }

    // Reserve email synchronously before yielding at await bcrypt.hash
    if (usersByEmail.has(email) || pendingSignups.has(email)) {
      return res
        .status(409)
        .json({ error: "An account with this email already exists." });
    }

    pendingSignups.add(email);
    try {
      const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

      if (usersByEmail.has(email)) {
        return res
          .status(409)
          .json({ error: "An account with this email already exists." });
      }

      const user = {
        id: crypto.randomUUID(),
        email,
        passwordHash,
      };

      usersByEmail.set(email, user);
      usersById.set(user.id, user);

      createSession(req, res, user.id);
      return res.status(201).json({ user: sanitizeUser(user) });
    } finally {
      pendingSignups.delete(email);
    }
  } catch (err) {
    return next(err);
  }
});

authRouter.post("/login", loginLimiter, async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const password = req.body?.password;

    if (!isValidEmail(email) || typeof password !== "string" || password.length === 0) {
      return res.status(400).json({ error: "Email and password are required." });
    }

    // Prevent bcrypt from silently truncating long inputs during comparison
    if (Buffer.byteLength(password, "utf8") > 72) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    const user = usersByEmail.get(email);
    const hashToCheck = user ? user.passwordHash : DUMMY_PASSWORD_HASH;
    const passwordMatches = await bcrypt.compare(password, hashToCheck);

    if (!user || !passwordMatches) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    createSession(req, res, user.id);
    return res.status(200).json({ user: sanitizeUser(user) });
  } catch (err) {
    return next(err);
  }
});

authRouter.post("/logout", (req, res) => {
  const sessionId = req.cookies?.[SESSION_COOKIE_NAME];
  if (sessionId && typeof sessionId === "string") {
    sessions.delete(sessionId);
  }
  res.clearCookie(SESSION_COOKIE_NAME, baseCookieOptions);
  return res.status(200).json({ message: "Logged out." });
});

authRouter.get("/me", (req, res) => {
  const user = getAuthenticatedUser(req, res);
  if (!user) {
    return res.status(401).json({ error: "Not authenticated." });
  }
  return res.status(200).json({ user: sanitizeUser(user) });
});

app.use("/api/auth", authRouter);

app.use((_req, res) => {
  return res.status(404).json({ error: "Not found." });
});

app.use((err, _req, res, _next) => {
  if (err?.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Invalid JSON payload." });
  }
  if (err?.type === "entity.too.large") {
    return res.status(413).json({ error: "Request payload is too large." });
  }
  console.error(err);
  return res.status(500).json({ error: "Something went wrong. Please try again." });
});

app.listen(PORT, () => {
  console.log(`Auth server listening on http://localhost:${PORT}`);
});
