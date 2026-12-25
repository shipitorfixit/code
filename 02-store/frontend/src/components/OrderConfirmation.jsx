import React from "react";

export default function OrderConfirmation({ order, onContinueShopping }) {
  if (!order) return null;

  return (
    <div className="card confirmation-card">
      <div className="check-circle">✓</div>
      <h1 className="page-title" style={{ marginBottom: "8px" }}>
        Thank you, {order.customer.fullName}!
      </h1>
      <p style={{ color: "var(--muted)" }}>
        Your order <strong>{order.orderId}</strong> has been confirmed.
      </p>

      <div className="receipt-box">
        <div
          style={{
            fontSize: "0.85rem",
            color: "var(--muted)",
            marginBottom: "12px",
          }}
        >
          Shipping to: {order.customer.address}, {order.customer.city}{" "}
          {order.customer.zip}
        </div>

        {order.items.map((item) => (
          <div
            key={item.id}
            style={{
              display: "flex",
              justifyContent: "space-between",
              padding: "6px 0",
              fontSize: "0.92rem",
            }}
          >
            <span>
              {item.name} × {item.quantity}
            </span>
            <strong>${item.lineTotal.toFixed(2)}</strong>
          </div>
        ))}

        <div className="summary-rows" style={{ marginBottom: 0 }}>
          <div className="summary-row">
            <span>Subtotal</span>
            <span>${order.pricing.subtotal.toFixed(2)}</span>
          </div>

          {order.pricing.discountAmount > 0 && (
            <div className="summary-row discount">
              <span>Discount ({order.pricing.discountCode})</span>
              <span>−${order.pricing.discountAmount.toFixed(2)}</span>
            </div>
          )}

          <div className="summary-row">
            <span>Shipping</span>
            <span>
              {order.pricing.shipping === 0
                ? "Free"
                : `$${order.pricing.shipping.toFixed(2)}`}
            </span>
          </div>

          <div className="summary-row">
            <span>Tax</span>
            <span>${order.pricing.tax.toFixed(2)}</span>
          </div>

          <div className="summary-row total">
            <span>Total</span>
            <span>${order.pricing.total.toFixed(2)}</span>
          </div>
        </div>
      </div>

      <button className="btn btn-primary" onClick={onContinueShopping}>
        Continue Shopping
      </button>
    </div>
  );
}
