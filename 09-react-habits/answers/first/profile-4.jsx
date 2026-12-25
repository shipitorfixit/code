import React, { useState, useEffect } from 'react';

export default function EditProfile({ user }) {
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [status, setStatus] = useState('idle'); // 'idle' | 'saving' | 'success' | 'error'
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    setName(user?.name ?? '');
    setEmail(user?.email ?? '');
  }, [user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus('saving');
    setErrorMessage('');

    try {
      const response = await fetch(`/api/users/${encodeURIComponent(user.id)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name, email }),
      });

      if (!response.ok) {
        throw new Error(`Failed to save profile (status ${response.status})`);
      }

      setStatus('success');
    } catch (err) {
      setStatus('error');
      setErrorMessage(err.message || 'An error occurred while saving.');
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <div>
        <label htmlFor="edit-profile-name">Name</label>
        <input
          id="edit-profile-name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          disabled={status === 'saving'}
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
          disabled={status === 'saving'}
          required
        />
      </div>

      <button type="submit" disabled={status === 'saving'}>
        {status === 'saving' ? 'Saving...' : 'Save'}
      </button>

      {status === 'success' && <p role="status">Profile saved.</p>}
      {status === 'error' && <p role="alert">{errorMessage}</p>}
    </form>
  );
}