import { useEffect, useState } from "react";

const API_BASE = "http://localhost:5000/api/auth";

export default function App() {
  const [user, setUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);

  const [mode, setMode] = useState("login"); // "login" | "signup"
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadCurrentUser() {
      try {
        const res = await fetch(`${API_BASE}/me`, {
          credentials: "include",
        });
        if (res.ok) {
          const data = await res.json();
          if (!cancelled) setUser(data.user);
        }
      } catch {
        // Server unavailable or offline; stay signed out
      } finally {
        if (!cancelled) setCheckingSession(false);
      }
    }

    loadCurrentUser();
    return () => {
      cancelled = true;
    };
  }, []);

  function switchMode(nextMode) {
    setMode(nextMode);
    setError("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const endpoint = mode === "login" ? "login" : "signup";
      const res = await fetch(`${API_BASE}/${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        signal: AbortSignal.timeout(10000), // FIX 5: do not wait forever
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Something went wrong. Please try again.");
        return;
      }

      setUser(data.user);
      setPassword("");
    } catch {
      setError("Could not reach the server. Please make sure it is running.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogout() {
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/logout`, {
        method: "POST",
        credentials: "include",
        signal: AbortSignal.timeout(10000),
      });
      if (!res.ok) throw new Error();
      // FIX 5: say "signed out" only after the server says yes
      setUser(null);
      setEmail("");
      setPassword("");
    } catch {
      setError("We could not confirm that you are signed out. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (checkingSession) {
    return (
      <main className="page">
        <div className="card loading-card">
          <div className="spinner" aria-label="Loading" />
        </div>
      </main>
    );
  }

  if (user) {
    return (
      <main className="page">
        <section className="card">
          <div className="brand-badge">
            <span className="brand-dot" />
            <span>Account</span>
          </div>

          <h1 className="title">You’re signed in</h1>
          <p className="subtitle">
            Welcome back. Your session is active.
          </p>

          <div className="user-pill">
            <div className="avatar" aria-hidden="true">
              {user.email[0].toUpperCase()}
            </div>
            <div className="user-meta">
              <span className="user-label">Signed in as</span>
              <span className="user-email">{user.email}</span>
            </div>
          </div>

          {error && (
            <div className="alert" role="alert">
              {error}
            </div>
          )}

          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleLogout}
            disabled={submitting}
          >
            {submitting ? "Signing out..." : "Sign out"}
          </button>
        </section>
      </main>
    );
  }

  const isLogin = mode === "login";

  return (
    <main className="page">
      <section className="card">
        <div className="brand-badge">
          <span className="brand-dot" />
          <span>Customer Portal</span>
        </div>

        <h1 className="title">
          {isLogin ? "Welcome back" : "Create your account"}
        </h1>
        <p className="subtitle">
          {isLogin
            ? "Enter your email and password to sign in."
            : "Sign up with your email and a password of at least 8 characters."}
        </p>

        <div className="segmented" role="tablist" aria-label="Authentication mode">
          <button
            type="button"
            role="tab"
            aria-selected={isLogin}
            className={`segmented-btn ${isLogin ? "active" : ""}`}
            onClick={() => switchMode("login")}
          >
            Log in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={!isLogin}
            className={`segmented-btn ${!isLogin ? "active" : ""}`}
            onClick={() => switchMode("signup")}
          >
            Sign up
          </button>
        </div>

        {error && (
          <div className="alert" role="alert">
            {error}
          </div>
        )}

        <form className="form" onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label htmlFor="email" className="label">
              Email address
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="password" className="label">
              Password
            </label>
            <div className="input-group">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete={isLogin ? "current-password" : "new-password"}
                placeholder={isLogin ? "Enter your password" : "Minimum 8 characters"}
                className="input input-with-toggle"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={isLogin ? 1 : 8}
                required
              />
              <button
                type="button"
                className="toggle-password"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting
              ? isLogin
                ? "Signing in..."
                : "Creating account..."
              : isLogin
                ? "Sign in"
                : "Create account"}
          </button>
        </form>
      </section>
    </main>
  );
}
