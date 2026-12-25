import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import crypto from "node:crypto";

const app = express();
const PORT = 5000;
const FRONTEND_ORIGIN = "http://localhost:5173";
const SESSION_COOKIE_NAME = "sid";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

// In-memory stores (replace with a database later)
const usersByEmail = new Map(); // email -> { id, email, passwordHash, salt, createdAt }
const sessions = new Map(); // sessionId -> { userId, email, expiresAt }

app.use(
  cors({
    origin: FRONTEND_ORIGIN,
    credentials: true,
  })
);
app.use(express.json());
app.use(cookieParser());

// --- Password & Session Helpers ---

function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return { salt, hash };
}

function verifyPassword(password, salt, storedHash) {
  const { hash } = hashPassword(password, salt);
  return crypto.timingSafeEqual(
    Buffer.from(hash, "hex"),
    Buffer.from(storedHash, "hex")
  );
}

function createSession(res, user) {
  const sessionId = crypto.randomBytes(32).toString("hex");
  sessions.set(sessionId, {
    userId: user.id,
    email: user.email,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });

  res.cookie(SESSION_COOKIE_NAME, sessionId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_MS,
  });
}

function getValidSession(req) {
  const sessionId = req.cookies?.[SESSION_COOKIE_NAME];
  if (!sessionId) return null;

  const session = sessions.get(sessionId);
  if (!session) return null;

  if (Date.now() > session.expiresAt) {
    sessions.delete(sessionId);
    return null;
  }

  return { sessionId, ...session };
}

function sanitizeEmail(email) {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// --- Auth Routes (/api/auth) ---

const authRouter = express.Router();

authRouter.post("/signup", (req, res) => {
  const email = sanitizeEmail(req.body?.email);
  const password = req.body?.password;

  if (!isValidEmail(email)) {
    return res.status(400).json({ error: "Please enter a valid email address." });
  }

  if (typeof password !== "string" || password.trim().length < 8 || password.length > 128) { // FIX 3: spaces are not a password
    return res
      .status(400)
      .json({ error: "Password must be 8 to 128 characters long." });
  }

  if (usersByEmail.has(email)) {
    return res
      .status(409)
      .json({ error: "An account with this email already exists." });
  }

  const { salt, hash } = hashPassword(password);
  const user = {
    id: crypto.randomUUID(),
    email,
    salt,
    passwordHash: hash,
    createdAt: new Date().toISOString(),
  };

  usersByEmail.set(email, user);
  createSession(res, user);

  return res.status(201).json({
    user: { id: user.id, email: user.email, createdAt: user.createdAt },
  });
});

authRouter.post("/login", (req, res) => {
  const email = sanitizeEmail(req.body?.email);
  const password = req.body?.password;

  if (!isValidEmail(email) || typeof password !== "string" || !password) {
    return res.status(400).json({ error: "Email and password are required." });
  }

  const user = usersByEmail.get(email);
  if (!user || !verifyPassword(password, user.salt, user.passwordHash)) {
    return res.status(401).json({ error: "Invalid email or password." });
  }

  createSession(res, user);

  return res.json({
    user: { id: user.id, email: user.email, createdAt: user.createdAt },
  });
});

authRouter.post("/logout", (req, res) => {
  const sessionId = req.cookies?.[SESSION_COOKIE_NAME];
  if (sessionId) {
    sessions.delete(sessionId);
  }

  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });

  return res.json({ ok: true });
});

authRouter.get("/me", (req, res) => {
  const session = getValidSession(req);
  if (!session) {
    return res.status(401).json({ error: "Not authenticated." });
  }

  const user = usersByEmail.get(session.email);
  if (!user) {
    sessions.delete(session.sessionId);
    return res.status(401).json({ error: "Not authenticated." });
  }

  return res.json({
    user: { id: user.id, email: user.email, createdAt: user.createdAt },
  });
});

app.use("/api/auth", authRouter);

app.listen(PORT, () => {
  console.log(`Auth server running on http://localhost:${PORT}`);
});
