import { useEffect, useState } from 'react';
import './App.css';

const API_BASE = 'http://localhost:5000/api/auth';

async function authRequest(path, options = {}) {
  // FIX 5: stop waiting after 10 seconds, and say it in plain words
  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
    signal: AbortSignal.timeout(10000),
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  });
  } catch {
    throw new Error("No answer from the server. Refresh the page to check, then try again.");
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Request failed');
  }
  return data;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);

  const [mode, setMode] = useState('login'); // 'login' | 'signup'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    authRequest('/me')
      .then((data) => {
        if (active) setUser(data.user);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setCheckingSession(false);
      });

    return () => {
      active = false;
    };
  }, []);

  function switchMode(nextMode) {
    setMode(nextMode);
    setError('');
    setPassword('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const endpoint = mode === 'login' ? '/login' : '/signup';
      const data = await authRequest(endpoint, {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setUser(data.user);
      setPassword('');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogout() {
    setSubmitting(true);
    try {
      await authRequest('/logout', { method: 'POST' });
      setUser(null);
      setEmail('');
      setPassword('');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (checkingSession) {
    return (
      <main className="auth-page">
        <div className="auth-card auth-loading">
          <div className="spinner" aria-label="Loading" />
          <p className="muted">Checking your session...</p>
        </div>
      </main>
    );
  }

  if (user) {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <div className="avatar">{user.email[0].toUpperCase()}</div>
          <h1 className="auth-title">You&apos;re signed in</h1>
          <p className="auth-subtitle">Welcome back, {user.email}</p>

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

          {error && <div className="error-banner" role="alert">{error}</div>}

          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleLogout}
            disabled={submitting}
          >
            {submitting ? 'Signing out...' : 'Log out'}
          </button>
        </section>
      </main>
    );
  }

  const isSignup = mode === 'signup';

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="brand-mark" aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path d="M12 2L3 7v6c0 5.25 3.8 10.1 9 11 5.2-.9 9-5.75 9-11V7l-9-5z" />
          </svg>
        </div>

        <h1 className="auth-title">
          {isSignup ? 'Create your account' : 'Welcome back'}
        </h1>
        <p className="auth-subtitle">
          {isSignup
            ? 'Enter your email and a strong password to get started.'
            : 'Sign in with your email and password to continue.'}
        </p>

        <div className="mode-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={!isSignup}
            className={`mode-tab ${!isSignup ? 'active' : ''}`}
            onClick={() => switchMode('login')}
          >
            Log in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isSignup}
            className={`mode-tab ${isSignup ? 'active' : ''}`}
            onClick={() => switchMode('signup')}
          >
            Sign up
          </button>
        </div>

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          {error && (
            <div className="error-banner" role="alert">
              {error}
            </div>
          )}

          <div className="field">
            <label htmlFor="email">Email address</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="password">Password</label>
            <div className="password-wrap">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={isSignup ? 'new-password' : 'current-password'}
                placeholder={isSignup ? 'At least 8 characters' : 'Enter your password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                className="toggle-password"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting
              ? isSignup
                ? 'Creating account...'
                : 'Signing in...'
              : isSignup
              ? 'Create account'
              : 'Log in'}
          </button>
        </form>

        <p className="auth-footer">
          {isSignup ? 'Already have an account?' : "Don't have an account?"}{' '}
          <button
            type="button"
            className="text-link"
            onClick={() => switchMode(isSignup ? 'login' : 'signup')}
          >
            {isSignup ? 'Log in' : 'Sign up'}
          </button>
        </p>
      </section>
    </main>
  );
}
