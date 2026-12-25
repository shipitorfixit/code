import React, { useState, useEffect } from "react";

export default function UserSearch() {
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const trimmed = query.trim();

    if (!trimmed) {
      setUsers([]);
      setIsLoading(false);
      setError(null);
      return;
    }

    const controller = new AbortController();

    const timeoutId = setTimeout(async () => {
      setIsLoading(true);
      setError(null);

      try {
        const response = await fetch(
          `/api/users?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal }
        );

        if (!response.ok) {
          throw new Error(`Request failed with status ${response.status}`);
        }

        const data = await response.json();
        setUsers(Array.isArray(data) ? data : []);
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(err.message || "Failed to fetch users");
          setUsers([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }, 250);

    return () => {
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, [query]);

  return (
    <div style={{ maxWidth: "400px", fontFamily: "sans-serif" }}>
      <label
        htmlFor="user-search-input"
        style={{ display: "block", marginBottom: "6px", fontWeight: "bold" }}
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
          padding: "8px 10px",
          boxSizing: "border-box",
          marginBottom: "10px",
        }}
      />

      {isLoading && (
        <p role="status" aria-live="polite">
          Loading...
        </p>
      )}

      {error && (
        <p role="alert" style={{ color: "crimson" }}>
          {error}
        </p>
      )}

      {!isLoading && !error && query.trim() && users.length === 0 && (
        <p>No matching users found.</p>
      )}

      {users.length > 0 && (
        <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
          {users.map((user) => (
            <li
              key={user.id}
              style={{
                padding: "8px 0",
                borderBottom: "1px solid #e5e5e5",
              }}
            >
              <div style={{ fontWeight: "600" }}>{user.name}</div>
              <div style={{ fontSize: "0.9em", color: "#555" }}>
                {user.email}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}