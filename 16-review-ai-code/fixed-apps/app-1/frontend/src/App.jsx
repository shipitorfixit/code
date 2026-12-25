import { useEffect, useState } from "react";

const API_BASE = "http://localhost:5000/api/auth";

async function apiRequest(path, options = {}) {
  // FIX 5: stop waiting after 10 seconds, and say it in plain words
  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
    ...options,
    signal: AbortSignal.timeout(10000),
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });
  } catch {
    throw new Error("No answer from the server. Refresh the page to check, then try again.");
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || "Something went wrong. Please try again.");
  }
  return data;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  const [mode, setMode] = useState("login"); // "login" | "signup"
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    apiRequest("/me")
      .then((data) => {
        if (active) setUser(data.user);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setCheckingAuth(false);
      });

    return () => {
      active = false;
    };
  }, []);

  function switchMode(nextMode) {
    setMode(nextMode);
    setError("");
    setPassword("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError("Please fill in both your email and password.");
      return;
    }

    if (mode === "signup" && password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = mode === "login" ? "/login" : "/signup";
      const data = await apiRequest(endpoint, {
        method: "POST",
        body: JSON.stringify({ email: trimmedEmail, password }),
      });
      setUser(data.user);
      setEmail("");
      setPassword("");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogout() {
    setSubmitting(true);
    try {
      await apiRequest("/logout", { method: "POST" });
      setUser(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (checkingAuth) {
    return (
      <main className="page">
        <div className="card loading-card">
          <div className="spinner" aria-label="Loading" />
          <p className="muted">Checking your session...</p>
        </div>
      </main>
    );
  }

  if (user) {
    return (
      <main className="page">
        <section className="card">
          <div className="brand-badge">
            <span className="status-dot" />
            Signed in
          </div>

          <h1 className="title">Welcome back</h1>
          <p className="subtitle">
            You are logged in as <strong>{user.email}</strong>
          </p>

          <div className="account-box">
            <div className="account-row">
              <span className="account-label">Email</span>
              <span className="account-value">{user.email}</span>
            </div>
            <div className="account-row">
              <span className="account-label">User ID</span>
              <span className="account-value mono">{user.id.slice(0, 8)}...</span>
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
            {submitting ? "Signing out..." : "Log out"}
          </button>
        </section>
      </main>
    );
  }

  const isLogin = mode === "login";

  return (
    <main className="page">
      <section className="card">
        <div className="logo-mark" aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <path
              d="M12 2L19 6V12C19 16.97 16.01 21.39 12 22.99C7.99 21.39 5 16.97 5 12V6L12 2Z"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path
              d="M9.5 12.25L11.25 14L15 10"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        <h1 className="title">
          {isLogin ? "Welcome back" : "Create your account"}
        </h1>
        <p className="subtitle">
          {isLogin
            ? "Enter your details to sign in to your account."
            : "Get started with your email and a secure password."}
        </p>

        <div className="tabs" role="tablist" aria-label="Authentication mode">
          <button
            type="button"
            role="tab"
            aria-selected={isLogin}
            className={`tab ${isLogin ? "tab-active" : ""}`}
            onClick={() => switchMode("login")}
          >
            Log in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={!isLogin}
            className={`tab ${!isLogin ? "tab-active" : ""}`}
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

        <form onSubmit={handleSubmit} className="form" noValidate>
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
              disabled={submitting}
              required
            />
          </div>

          <div className="field">
            <div className="label-row">
              <label htmlFor="password" className="label">
                Password
              </label>
              {!isLogin && <span className="hint">Min. 8 characters</span>}
            </div>

            <div className="input-wrapper">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete={isLogin ? "current-password" : "new-password"}
                placeholder={isLogin ? "Enter your password" : "Create a password"}
                className="input input-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={submitting}
                required
              />
              <button
                type="button"
                className="toggle-password"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M3 3L21 21M10.58 10.58A2 2 0 0013.42 13.42M9.88 5.09A9.77 9.77 0 0112 4.88C16.5 4.88 20.27 8.11 21.5 12C21.02 13.52 20.17 14.89 19.04 16M6.61 6.61C4.62 7.96 3.16 9.83 2.5 12C3.73 15.89 7.5 19.12 12 19.12C13.92 19.12 15.72 18.53 17.22 17.52"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M2.5 12C3.73 8.11 7.5 4.88 12 4.88C16.5 4.88 20.27 8.11 21.5 12C20.27 15.89 16.5 19.12 12 19.12C7.5 19.12 3.73 15.89 2.5 12Z"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinejoin="round"
                    />
                    <circle
                      cx="12"
                      cy="12"
                      r="3"
                      stroke="currentColor"
                      strokeWidth="1.8"
                    />
                  </svg>
                )}
              </button>
            </div>
          </div>

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? (
              <span className="btn-loading">
                <span className="spinner spinner-sm" />
                {isLogin ? "Signing in..." : "Creating account..."}
              </span>
            ) : isLogin ? (
              "Sign in"
            ) : (
              "Create account"
            )}
          </button>
        </form>

        <p className="footer-text">
          {isLogin ? "Don't have an account? " : "Already have an account? "}
          <button
            type="button"
            className="link-btn"
            onClick={() => switchMode(isLogin ? "signup" : "login")}
          >
            {isLogin ? "Sign up" : "Log in"}
          </button>
        </p>
      </section>
    </main>
  );
}
