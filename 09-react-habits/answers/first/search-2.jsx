import React, { useState, useEffect } from "react";

export default function UserSearch() {
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const trimmed = query.trim();

    if (!trimmed) {
      setUsers([]);
      setLoading(false);
      setError(null);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);

    const timerId = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/users?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal }
        );

        if (!res.ok) {
          throw new Error(`Request failed with status ${res.status}`);
        }

        const data = await res.json();
        setUsers(Array.isArray(data) ? data : []);
      } catch (err) {
        if (err.name === "AbortError") return;
        setError(err.message || "Failed to fetch users");
        setUsers([]);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 300);

    return () => {
      clearTimeout(timerId);
      controller.abort();
    };
  }, [query]);

  return (
    <div style={{ maxWidth: 420, fontFamily: "system-ui, sans-serif" }}>
      <label
        htmlFor="user-search-input"
        style={{ display: "block", fontWeight: 600, marginBottom: 6 }}
      >
        Search Users
      </label>

      <input
        id="user-search-input"
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Type a name..."
        style={{
          width: "100%",
          padding: "8px 12px",
          fontSize: 16,
          boxSizing: "border-box",
          marginBottom: 12,
        }}
      />

      {loading && (
        <p role="status" aria-live="polite" style={{ margin: "8px 0" }}>
          Loading...
        </p>
      )}

      {error && (
        <p role="alert" style={{ color: "#b91c1c", margin: "8px 0" }}>
          {error}
        </p>
      )}

      {!loading && !error && query.trim() && users.length === 0 && (
        <p style={{ color: "#6b7280", margin: "8px 0" }}>No matching users found.</p>
      )}

      {users.length > 0 && (
        <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
          {users.map((user) => (
            <li
              key={user.id}
              style={{
                padding: "10px 12px",
                border: "1px solid #e5e7eb",
                borderRadius: 6,
                marginBottom: 8,
              }}
            >
              <div style={{ fontWeight: 600 }}>{user.name}</div>
              <div style={{ fontSize: 14, color: "#4b5563" }}>{user.email}</div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}