import React from "react";

export default function Navbar({ activePage, onNavigate, cartCount }) {
  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <button className="brand" onClick={() => onNavigate("shop")}>
          <span className="brand-dot" />
          NORDIC &amp; CO.
        </button>

        <nav className="nav-links">
          <button
            className={`nav-btn ${activePage === "shop" ? "active" : ""}`}
            onClick={() => onNavigate("shop")}
          >
            Shop
          </button>

          <button
            className="cart-pill"
            onClick={() => onNavigate("cart")}
            aria-label="Open Cart"
          >
            <span>Cart</span>
            <span className="cart-count">{cartCount}</span>
          </button>
        </nav>
      </div>
    </header>
  );
}
