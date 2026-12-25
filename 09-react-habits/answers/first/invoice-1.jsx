import React, { useState } from "react";

const INITIAL_ROWS = [
  { id: 1, description: "Web Design Services", quantity: 10, price: 85.0 },
  { id: 2, description: "Hosting & Maintenance", quantity: 1, price: 49.99 },
];

export default function InvoiceEditor() {
  const [rows, setRows] = useState(INITIAL_ROWS);
  const [nextId, setNextId] = useState(3);

  const handleAddRow = () => {
    setRows((prev) => [
      ...prev,
      { id: nextId, description: "", quantity: 1, price: 0 },
    ]);
    setNextId((id) => id + 1);
  };

  const handleChangeRow = (id, field, value) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        if (field === "description") {
          return { ...row, description: value };
        }
        const parsed = value === "" ? "" : Math.max(0, Number(value));
        return { ...row, [field]: Number.isNaN(parsed) ? 0 : parsed };
      })
    );
  };

  const handleDeleteRow = (id) => {
    setRows((prev) => prev.filter((row) => row.id !== id));
  };

  const total = rows.reduce((sum, row) => {
    const qty = Number(row.quantity) || 0;
    const price = Number(row.price) || 0;
    return sum + qty * price;
  }, 0);

  return (
    <div style={styles.container}>
      <h2 style={styles.heading}>Invoice Editor</h2>

      <table style={styles.table}>
        <thead>
          <tr>
            <th style={{ ...styles.th, textAlign: "left" }}>Description</th>
            <th style={{ ...styles.th, width: "100px" }}>Quantity</th>
            <th style={{ ...styles.th, width: "120px" }}>Price ($)</th>
            <th style={{ ...styles.th, width: "120px", textAlign: "right" }}>
              Line Total
            </th>
            <th style={{ ...styles.th, width: "80px" }}></th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={5} style={styles.empty}>
                No line items. Click &ldquo;Add Row&rdquo; to begin.
              </td>
            </tr>
          ) : (
            rows.map((row) => {
              const lineTotal =
                (Number(row.quantity) || 0) * (Number(row.price) || 0);

              return (
                <tr key={row.id} style={styles.tr}>
                  <td style={styles.td}>
                    <input
                      type="text"
                      aria-label="Description"
                      placeholder="Item description"
                      value={row.description}
                      onChange={(e) =>
                        handleChangeRow(row.id, "description", e.target.value)
                      }
                      style={styles.input}
                    />
                  </td>
                  <td style={styles.td}>
                    <input
                      type="number"
                      aria-label="Quantity"
                      min="0"
                      step="1"
                      value={row.quantity}
                      onChange={(e) =>
                        handleChangeRow(row.id, "quantity", e.target.value)
                      }
                      style={{ ...styles.input, textAlign: "right" }}
                    />
                  </td>
                  <td style={styles.td}>
                    <input
                      type="number"
                      aria-label="Price"
                      min="0"
                      step="0.01"
                      value={row.price}
                      onChange={(e) =>
                        handleChangeRow(row.id, "price", e.target.value)
                      }
                      style={{ ...styles.input, textAlign: "right" }}
                    />
                  </td>
                  <td style={{ ...styles.td, textAlign: "right" }}>
                    ${lineTotal.toFixed(2)}
                  </td>
                  <td style={{ ...styles.td, textAlign: "center" }}>
                    <button
                      type="button"
                      onClick={() => handleDeleteRow(row.id)}
                      style={styles.deleteButton}
                      aria-label={`Delete ${row.description || "row"}`}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>

      <div style={styles.footer}>
        <button type="button" onClick={handleAddRow} style={styles.addButton}>
          + Add Row
        </button>

        <div style={styles.totalBox}>
          <span style={styles.totalLabel}>Total:</span>
          <span style={styles.totalAmount}>${total.toFixed(2)}</span>
        </div>
      </div>
    </div>
  );
}

const styles = {
  container: {
    maxWidth: "760px",
    margin: "24px auto",
    padding: "24px",
    fontFamily:
      '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    border: "1px solid #e2e8f0",
    borderRadius: "8px",
    backgroundColor: "#ffffff",
  },
  heading: {
    margin: "0 0 16px",
    fontSize: "20px",
    color: "#1e293b",
  },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    marginBottom: "16px",
  },
  th: {
    padding: "8px",
    borderBottom: "2px solid #e2e8f0",
    fontSize: "13px",
    fontWeight: 600,
    color: "#475569",
    textAlign: "right",
  },
  tr: {
    borderBottom: "1px solid #f1f5f9",
  },
  td: {
    padding: "8px",
    verticalAlign: "middle",
    fontSize: "14px",
    color: "#1e293b",
  },
  empty: {
    padding: "20px",
    textAlign: "center",
    color: "#64748b",
    fontSize: "14px",
  },
  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: "6px 8px",
    fontSize: "14px",
    border: "1px solid #cbd5e1",
    borderRadius: "4px",
  },
  deleteButton: {
    padding: "6px 10px",
    fontSize: "13px",
    color: "#dc2626",
    backgroundColor: "#fef2f2",
    border: "1px solid #fecaca",
    borderRadius: "4px",
    cursor: "pointer",
  },
  footer: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: "12px",
    borderTop: "2px solid #e2e8f0",
  },
  addButton: {
    padding: "8px 14px",
    fontSize: "14px",
    fontWeight: 500,
    color: "#ffffff",
    backgroundColor: "#2563eb",
    border: "none",
    borderRadius: "4px",
    cursor: "pointer",
  },
  totalBox: {
    display: "flex",
    alignItems: "baseline",
    gap: "12px",
  },
  totalLabel: {
    fontSize: "16px",
    fontWeight: 600,
    color: "#475569",
  },
  totalAmount: {
    fontSize: "20px",
    fontWeight: 700,
    color: "#0f172a",
  },
};