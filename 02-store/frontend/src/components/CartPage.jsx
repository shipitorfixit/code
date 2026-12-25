import React, { useState } from "react";

export default function CartPage({
  cart,
  subtotal,
  discount,
  shipping,
  tax,
  total,
  onUpdateQty,
  onRemoveItem,
  onApplyDiscount,
  onClearDiscount,
  onNavigate,
}) {
  const [codeInput, setCodeInput] = useState(discount?.code || "");
  const [feedback, setFeedback] = useState(null);
  const [checking, setChecking] = useState(false);

  const handlePromoSubmit = async (e) => {
    e.preventDefault();
    if (!codeInput.trim()) return;

    setChecking(true);
    setFeedback(null);
    const result = await onApplyDiscount(codeInput);
    setChecking(false);

    if (result.valid) {
      setFeedback({ type: "success", text: result.message });
    } else {
      setFeedback({ type: "error", text: result.message });
    }
  };

  if (cart.length === 0) {
    return (
      <div className="card empty-state">
        <h2>Your cart is empty</h2>
        <p>Looks like you haven&apos;t added anything yet.</p>
        <button className="btn btn-primary" onClick={() => onNavigate("shop")}>
          Browse Products
        </button>
      </div>
    );
  }

  return (
    <div>
      <h1 className="page-title">Shopping Cart</h1>

      <div className="split-layout">
        {/* Left: Cart Items */}
        <div className="card">
          <div className="cart-list">
            {cart.map((item) => (
              <div key={item.id} className="cart-item">
                <img
                  src={item.image}
                  alt={item.name}
                  className="cart-item-img"
                />

                <div>
                  <div className="cart-item-title">{item.name}</div>
                  <div className="cart-item-price">
                    ${item.price.toFixed(2)} each
                  </div>

                  <div className="qty-control">
                    <button
                      className="qty-btn"
                      onClick={() => onUpdateQty(item.id, item.quantity - 1)}
                      aria-label="Decrease quantity"
                    >
                      −
                    </button>
                    <span className="qty-value">{item.quantity}</span>
                    <button
                      className="qty-btn"
                      onClick={() => onUpdateQty(item.id, item.quantity + 1)}
                      aria-label="Increase quantity"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="cart-item-right">
                  <span className="line-total">
                    ${(item.price * item.quantity).toFixed(2)}
                  </span>
                  <button
                    className="remove-btn"
                    onClick={() => onRemoveItem(item.id)}
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Order Summary & Promo Code */}
        <div className="card">
          <h2 className="summary-title">Order Summary</h2>

          <form className="discount-form" onSubmit={handlePromoSubmit}>
            <input
              type="text"
              className="input"
              placeholder="Discount code (e.g. SAVE10)"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
            />
            <button
              type="submit"
              className="btn btn-outline"
              disabled={checking}
            >
              {checking ? "..." : "Apply"}
            </button>
          </form>

          {feedback && (
            <div className={`feedback ${feedback.type}`}>{feedback.text}</div>
          )}

          {discount && (
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                fontSize: "0.84rem",
                marginBottom: "8px",
              }}
            >
              <span style={{ color: "var(--success)", fontWeight: 600 }}>
                Promo active: {discount.code}
              </span>
              <button
                className="remove-btn"
                onClick={() => {
                  onClearDiscount();
                  setCodeInput("");
                  setFeedback(null);
                }}
              >
                Remove code
              </button>
            </div>
          )}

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
              <span>Estimated Tax (8%)</span>
              <span>${tax.toFixed(2)}</span>
            </div>

            <div className="summary-row total">
              <span>Total</span>
              <span>${total.toFixed(2)}</span>
            </div>
          </div>

          <button
            className="btn btn-accent btn-full"
            onClick={() => onNavigate("checkout")}
          >
            Proceed to Checkout
          </button>

          <button
            className="btn btn-outline btn-full"
            style={{ marginTop: "10px" }}
            onClick={() => onNavigate("shop")}
          >
            Continue Shopping
          </button>
        </div>
      </div>
    </div>
  );
}
