import React, { useState, useEffect } from 'react';
import { API_URL } from '../App';

export default function InboxPage() {
  const [tickets, setTickets] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [filter, setFilter] = useState('all'); // 'all' | 'open' | 'resolved'
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [signedOut, setSignedOut] = useState(false);

  const fetchTickets = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/api/tickets`);
      if (res.status === 401) return setSignedOut(true);
      if (!res.ok) throw new Error('Could not load inbox.');
      setSignedOut(false);
      const data = await res.json();
      setTickets(data);
      if (data.length > 0 && !selectedId) {
        setSelectedId(data[0].id);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTickets();
  }, []);

  const signIn = async (e) => {
    e.preventDefault();
    setError('');
    const password = new FormData(e.target).get('password');
    const res = await fetch(`${API_URL}/api/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    if (!res.ok) return setError((await res.json()).error);
    fetchTickets();
  };

  const toggleStatus = async (ticket) => {
    const nextStatus = ticket.status === 'open' ? 'resolved' : 'open';
    try {
      const res = await fetch(`${API_URL}/api/tickets/${ticket.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) throw new Error('Failed to update status.');
      const updated = await res.json();
      setTickets((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    } catch (err) {
      alert(err.message);
    }
  };

  const filteredTickets = tickets.filter((t) => {
    const matchesFilter = filter === 'all' || t.status === filter;
    const query = search.toLowerCase();
    const matchesSearch =
      t.name.toLowerCase().includes(query) ||
      t.email.toLowerCase().includes(query) ||
      t.message.toLowerCase().includes(query);
    return matchesFilter && matchesSearch;
  });

  const selectedTicket = tickets.find((t) => t.id === selectedId);
  const openCount = tickets.filter((t) => t.status === 'open').length;

  const formatDate = (iso) => {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (signedOut) {
    return (
      <div className="form-container">
        <div className="form-header">
          <h1>Team sign in</h1>
          <p className="muted">Only the support team can read messages.</p>
        </div>
        <form className="card support-form" onSubmit={signIn}>
          {error && <div className="alert-error">{error}</div>}
          <div className="field">
            <label htmlFor="password">Team password</label>
            <input id="password" name="password" type="password" autoComplete="current-password" required />
          </div>
          <button type="submit" className="btn btn-primary btn-full">Sign in</button>
        </form>
      </div>
    );
  }

  return (
    <div className="inbox-wrapper">
      <div className="inbox-topbar">
        <div>
          <h1>Team Inbox</h1>
          <p className="muted-sm">
            {openCount} open {openCount === 1 ? 'conversation' : 'conversations'}
          </p>
        </div>
        <button className="btn btn-secondary" onClick={fetchTickets}>
          Refresh
        </button>
      </div>

      {error && <div className="alert-error">{error}</div>}

      <div className="card inbox-grid">
        {/* Left Sidebar: Message List */}
        <aside className="inbox-sidebar">
          <div className="inbox-controls">
            <input
              type="text"
              className="search-input"
              placeholder="Search name, email, or text..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <div className="filter-tabs">
              {['all', 'open', 'resolved'].map((tab) => (
                <button
                  key={tab}
                  className={`filter-tab ${filter === tab ? 'active' : ''}`}
                  onClick={() => setFilter(tab)}
                >
                  {tab.charAt(0).toUpperCase() + tab.slice(1)}
                </button>
              ))}
            </div>
          </div>

          <div className="ticket-list">
            {loading ? (
              <div className="empty-state">Loading messages...</div>
            ) : filteredTickets.length === 0 ? (
              <div className="empty-state">No messages found.</div>
            ) : (
              filteredTickets.map((ticket) => (
                <button
                  key={ticket.id}
                  className={`ticket-item ${selectedId === ticket.id ? 'selected' : ''}`}
                  onClick={() => setSelectedId(ticket.id)}
                >
                  <div className="ticket-item-top">
                    <span className="ticket-sender">
                      <span className={`status-dot ${ticket.status}`} />
                      {ticket.name}
                    </span>
                    <span className="ticket-time">{formatDate(ticket.createdAt)}</span>
                  </div>
                  <div className="ticket-snippet">{ticket.message}</div>
                  {ticket.attachment && (
                    <div className="ticket-attachment-tag">📎 {ticket.attachment.originalName}</div>
                  )}
                </button>
              ))
            )}
          </div>
        </aside>

        {/* Right Pane: Message Detail & File Viewer */}
        <section className="inbox-detail">
          {!selectedTicket ? (
            <div className="empty-state-center">
              Select a message from the left to read it and view any attached files.
            </div>
          ) : (
            <div className="detail-content">
              <div className="detail-header">
                <div>
                  <div className="detail-title-row">
                    <h2>{selectedTicket.name}</h2>
                    <span className={`badge ${selectedTicket.status}`}>
                      {selectedTicket.status}
                    </span>
                  </div>
                  <a href={`mailto:${selectedTicket.email}`} className="detail-email">
                    {selectedTicket.email}
                  </a>
                  <div className="muted-sm">Sent {formatDate(selectedTicket.createdAt)}</div>
                </div>

                <button
                  className={`btn ${
                    selectedTicket.status === 'open' ? 'btn-primary' : 'btn-secondary'
                  }`}
                  onClick={() => toggleStatus(selectedTicket)}
                >
                  {selectedTicket.status === 'open' ? 'Mark Resolved' : 'Reopen Ticket'}
                </button>
              </div>

              <div className="detail-body">
                <p>{selectedTicket.message}</p>
              </div>

              {selectedTicket.attachment && (
                <div className="attachment-box">
                  <div className="attachment-header">
                    <div>
                      <strong>Attachment:</strong> {selectedTicket.attachment.originalName}{' '}
                      <span className="muted-sm">
                        ({(selectedTicket.attachment.size / 1024).toFixed(1)} KB)
                      </span>
                    </div>
                    <div className="attachment-actions">
                      <a
                        href={`${API_URL}${selectedTicket.attachment.url}`}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-secondary btn-sm"
                      >
                        Open File ↗
                      </a>
                      <a
                        href={`${API_URL}${selectedTicket.attachment.url}`}
                        download={selectedTicket.attachment.originalName}
                        className="btn btn-secondary btn-sm"
                      >
                        Download
                      </a>
                    </div>
                  </div>

                  {selectedTicket.attachment.mimetype.startsWith('image/') && (
                    <div className="attachment-preview">
                      <a
                        href={`${API_URL}${selectedTicket.attachment.url}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <img
                          src={`${API_URL}${selectedTicket.attachment.url}`}
                          alt={selectedTicket.attachment.originalName}
                        />
                      </a>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}