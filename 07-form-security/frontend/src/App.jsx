import React from 'react';
import { Routes, Route, NavLink } from 'react-router-dom';
import SupportForm from './pages/SupportForm';
import InboxPage from './pages/InboxPage';

export const API_URL = '';

export default function App() {
  return (
    <div className="app-shell">
      <header className="navbar">
        <div className="navbar-inner">
          <div className="brand">
            <span className="brand-dot" />
            <span>Acme Support</span>
          </div>
          <nav className="nav-links">
            <NavLink
              to="/"
              end
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              Contact Support
            </NavLink>
            <NavLink
              to="/inbox"
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              Team Inbox
            </NavLink>
          </nav>
        </div>
      </header>

      <main className="main-content">
        <Routes>
          <Route path="/" element={<SupportForm />} />
          <Route path="/inbox" element={<InboxPage />} />
        </Routes>
      </main>
    </div>
  );
}