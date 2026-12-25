import React, { useState } from "react";

export default function CheckoutPage({
  cart,
  subtotal,
  discount,
  shipping,
  tax,
  total,
  onPlaceOrder,
  onNavigate,
}) {
  const [customer, setCustomer] = useState({
    fullName: "",
    email: "",
    address: "",
    city: "",
    zip: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (cart.length === 0) {
    return (
      <div className="card empty-state">
        <h2>Nothing to check out</h2>
        <p>Add some products to your cart first.</p>
        <button className="btn btn-primary" onClick={() => onNavigate("shop")}>
          Go to Shop
        </button>
      </div>
    );
  }

  const handleChange = (e) => {
    setCustomer((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    const res = await onPlaceOrder(customer);
    setSubmitting(false);

    if (!res.ok) {
      setError(res.error || "Unable to place order. Please check your details.");
    }
  };

  return (
    <div>
      <h1 className="page-title">Checkout</h1>

      <div className="split-layout">
        {/* Left: Shipping & Payment Form */}
        <form className="card" onSubmit={handleSubmit}>
          <h2 className="summary-title">Shipping Information</h2>

          {error && <div className="feedback error">{error}</div>}

          <div className="form-grid">
            <div className="form-group full">
              <label className="form-label" htmlFor="fullName">
                Full Name
              </label>
              <input
                id="fullName"
                name="fullName"
                className="input"
                placeholder="Alex Morgan"
                value={customer.fullName}
                onChange={handleChange}
                required
              />
            </div>

            <div className="form-group full">
              <label className="form-label" htmlFor="email">
                Email Address
              </label>
              <input
                id="email"
                name="email"
                type="email"
                className="input"
                placeholder="alex@example.com"
                value={customer.email}
                onChange={handleChange}
                required
              />
            </div>

            <div className="form-group full">
              <label className="form-label" htmlFor="address">
                Street Address
              </label>
              <input
                id="address"
                name="address"
                className="input"
                placeholder="742 Evergreen Terrace"
                value={customer.address}
                onChange={handleChange}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="city">
                City
              </label>
              <input
                id="city"
                name="city"
                className="input"
                placeholder="Portland"
                value={customer.city}
                onChange={handleChange}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="zip">
                Postal Code
              </label>
              <input
                id="zip"
                name="zip"
                className="input"
                placeholder="97205"
                value={customer.zip}
                onChange={handleChange}
                required
              />
            </div>
          </div>

          <div
            style={{
              marginTop: "24px",
              paddingTop: "18px",
              borderTop: "1px solid var(--border)",
              display: "flex",
              gap: "12px",
            }}
          >
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => onNavigate("cart")}
            >
              ← Back to Cart
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              style={{ flex: 1 }}
              disabled={submitting}
            >
              {submitting
                ? "Placing Order..."
                : `Place Order • $${total.toFixed(2)}`}
            </button>
          </div>
        </form>

        {/* Right: Order Recap */}
        <div className="card">
          <h2 className="summary-title">Order Recap ({cart.length})</h2>

          <div className="cart-list" style={{ marginBottom: "18px" }}>
            {cart.map((item) => (
              <div
                key={item.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  fontSize: "0.9rem",
                }}
              >
                <span>
                  {item.name}{" "}
                  <strong style={{ color: "var(--muted)" }}>
                    × {item.quantity}
                  </strong>
                </span>
                <strong>${(item.price * item.quantity).toFixed(2)}</strong>
              </div>
            ))}
          </div>

          <div className="summary-rows">
            <div className="summary-row">
              <span>Subtotal</span>
              <span>${subtotal.toFixed(2)}</span>
            </div>

            {discount && (
              <div className="summary-row discount">
                <span>Discount ({discount.code})</span>
                <span>−${discount.discountAmount.toFixed(2)}</span>
              </div>
            )}

            <div className="summary-row">
              <span>Shipping</span>
              <span>{shipping === 0 ? "Free" : `$${shipping.toFixed(2)}`}</span>
            </div>

            <div className="summary-row">
              <span>Estimated Tax</span>
              <span>${tax.toFixed(2)}</span>
            </div>

            <div className="summary-row total">
              <span>Total</span>
              <span>${total.toFixed(2)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
