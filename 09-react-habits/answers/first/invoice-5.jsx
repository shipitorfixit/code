import React, { useState, useRef } from 'react';

const formatCurrency = (amount) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);

export default function InvoiceEditor() {
  const nextId = useRef(3);

  const [rows, setRows] = useState([
    { id: 1, description: 'Web Design Services', quantity: 10, price: 75 },
    { id: 2, description: 'Hosting Setup', quantity: 1, price: 150 },
  ]);

  const handleAddRow = () => {
    setRows((prev) => [
      ...prev,
      { id: nextId.current++, description: '', quantity: 1, price: 0 },
    ]);
  };

  const handleChangeRow = (id, field, value) => {
    setRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    );
  };

  const handleDeleteRow = (id) => {
    setRows((prev) => prev.filter((row) => row.id !== id));
  };

  const total = rows.reduce((sum, row) => {
    const qty = parseFloat(row.quantity) || 0;
    const price = parseFloat(row.price) || 0;
    return sum + qty * price;
  }, 0);

  return (
    <div style={styles.container}>
      <h2 style={styles.heading}>Invoice Editor</h2>

      <table style={styles.table}>
        <thead>
          <tr>
            <th style={{ ...styles.th, width: '45%' }}>Description</th>
            <th style={{ ...styles.th, width: '15%' }}>Quantity</th>
            <th style={{ ...styles.th, width: '20%' }}>Price</th>
            <th style={{ ...styles.th, width: '15%', textAlign: 'right' }}>
              Subtotal
            </th>
            <th style={{ ...styles.th, width: '5%' }}></th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={5} style={styles.emptyState}>
                No line items. Click &ldquo;Add Row&rdquo; to begin.
              </td>
            </tr>
          ) : (
            rows.map((row) => {
              const subtotal =
                (parseFloat(row.quantity) || 0) * (parseFloat(row.price) || 0);

              return (
                <tr key={row.id} style={styles.tr}>
                  <td style={styles.td}>
                    <input
                      type="text"
                      aria-label="Description"
                      placeholder="Item description"
                      value={row.description}
                      onChange={(e) =>
                        handleChangeRow(row.id, 'description', e.target.value)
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
                        handleChangeRow(row.id, 'quantity', e.target.value)
                      }
                      style={styles.input}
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
                        handleChangeRow(row.id, 'price', e.target.value)
                      }
                      style={styles.input}
                    />
                  </td>
                  <td style={{ ...styles.td, textAlign: 'right' }}>
                    {formatCurrency(subtotal)}
                  </td>
                  <td style={{ ...styles.td, textAlign: 'center' }}>
                    <button
                      type="button"
                      aria-label={`Delete ${row.description || 'row'}`}
                      onClick={() => handleDeleteRow(row.id)}
                      style={styles.deleteButton}
                    >
                      ✕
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

        <div style={styles.totalContainer}>
          <span style={styles.totalLabel}>Total:</span>
          <span style={styles.totalAmount}>{formatCurrency(total)}</span>
        </div>
      </div>
    </div>
  );
}

const styles = {
  container: {
    maxWidth: '760px',
    margin: '24px auto',
    padding: '24px',
    fontFamily: 'system-ui, -apple-system, sans-serif',
    border: '1px solid #e2e8f0',
    borderRadius: '8px',
    backgroundColor: '#ffffff',
  },
  heading: {
    margin: '0 0 16px',
    fontSize: '1.25rem',
    color: '#1e293b',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    marginBottom: '16px',
  },
  th: {
    textAlign: 'left',
    padding: '10px 8px',
    borderBottom: '2px solid #cbd5e1',
    fontSize: '0.875rem',
    color: '#475569',
  },
  tr: {
    borderBottom: '1px solid #e2e8f0',
  },
  td: {
    padding: '8px',
    verticalAlign: 'middle',
  },
  input: {
    width: '100%',
    boxSizing: 'border-box',
    padding: '6px 8px',
    border: '1px solid #cbd5e1',
    borderRadius: '4px',
    fontSize: '0.95rem',
  },
  deleteButton: {
    background: 'transparent',
    border: 'none',
    color: '#ef4444',
    cursor: 'pointer',
    fontSize: '1rem',
    padding: '4px 8px',
  },
  emptyState: {
    padding: '24px',
    textAlign: 'center',
    color: '#64748b',
  },
  footer: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: '12px',
    borderTop: '2px solid #cbd5e1',
  },
  addButton: {
    padding: '8px 14px',
    backgroundColor: '#2563eb',
    color: '#ffffff',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '0.95rem',
    fontWeight: 500,
  },
  totalContainer: {
    display: 'flex',
    alignItems: 'baseline',
    gap: '12px',
  },
  totalLabel: {
    fontSize: '1rem',
    fontWeight: 600,
    color: '#475569',
  },
  totalAmount: {
    fontSize: '1.25rem',
    fontWeight: 700,
    color: '#0f172a',
  },
};