// EditProfile.jsx
import { useEffect, useState } from 'react';

export default function EditProfile({ user, onSave }) {
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    setName(user?.name ?? '');
    setEmail(user?.email ?? '');
    setError(null);
    setStatusMessage('');
  }, [user?.id, user?.name, user?.email]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!user?.id) return;

    setIsSaving(true);
    setError(null);
    setStatusMessage('');

    try {
      const response = await fetch(`/api/users/${encodeURIComponent(user.id)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name, email }),
      });

      if (!response.ok) {
        throw new Error(`Failed to update profile (${response.status})`);
      }

      const updatedUser = await response.json().catch(() => ({
        id: user.id,
        name,
        email,
      }));

      setStatusMessage('Profile saved.');
      if (onSave) {
        onSave(updatedUser);
      }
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
          name="name"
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
          name="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={isSaving}
          required
        />
      </div>

      {error && <p role="alert">{error}</p>}
      {statusMessage && <p role="status">{statusMessage}</p>}

      <button type="submit" disabled={isSaving} aria-busy={isSaving}>
        Save
      </button>
    </form>
  );
}