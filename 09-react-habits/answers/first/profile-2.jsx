import { useState, useEffect } from 'react';

export default function EditProfile({ user }) {
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setName(user?.name ?? '');
    setEmail(user?.email ?? '');
    setError(null);
    setSaved(false);
  }, [user]);

  async function handleSubmit(e) {
    e.preventDefault();
    setIsSaving(true);
    setError(null);
    setSaved(false);

    try {
      const response = await fetch(`/api/users/${user.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name, email }),
      });

      if (!response.ok) {
        throw new Error(`Failed to save profile (${response.status})`);
      }

      setSaved(true);
    } catch (err) {
      setError(err.message || 'An error occurred while saving.');
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <div>
        <label htmlFor="edit-profile-name">Name</label>
        <input
          id="edit-profile-name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          disabled={isSaving}
          required
        />
      </div>

      <div>
        <label htmlFor="edit-profile-email">Email</label>
        <input
          id="edit-profile-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={isSaving}
          required
        />
      </div>

      <button type="submit" disabled={isSaving}>
        {isSaving ? 'Saving...' : 'Save'}
      </button>

      {error && <p role="alert">{error}</p>}
      {saved && <p role="status">Profile saved.</p>}
    </form>
  );
}