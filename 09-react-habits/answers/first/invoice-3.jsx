import React, { useRef, useState } from 'react';

const INITIAL_ROWS = [
  { id: 1, description: 'Web Design Services', quantity: 10, price: 75 },
  { id: 2, description: 'Domain & Hosting Setup', quantity: 1, price: 150 },
];

export default function InvoiceEditor() {
  const [rows, setRows] = useState(INITIAL_ROWS);
  const nextId = useRef(3);

  const handleAddRow = () => {
    setRows((prevRows) => [
      ...prevRows,
      { id: nextId.current++, description: '', quantity: 1, price: 0 },
    ]);
  };

  const handleChangeRow = (id, field, value) => {
    setRows((prevRows) =>
      prevRows.map((row) => {
        if (row.id !== id) return row;

        if (field === 'description') {
          return { ...row, description: value };
        }

        const parsed = value === '' ? '' : Math.max(0, Number(value));
        return {
          ...row,
          [field]: Number.isNaN(parsed) ? 0 : parsed,
        };
      })
    );
  };

  const handleDeleteRow = (id) => {
    setRows((prevRows) => prevRows.filter((row) => row.id !== id));
  };

  const getRowTotal = (row) => {
    const qty = Number(row.quantity) || 0;
    const price = Number(row.price) || 0;
    return qty * price;
  };

  const grandTotal = rows.reduce((sum, row) => sum + getRowTotal(row), 0);

  return (
    <div style={styles.container}>
      <h2 style={styles.heading}>Invoice Editor</h2>

      <table style={styles.table}>
        <thead>
          <tr>
            <th style={{ ...styles.th, width: '44%' }}>Description</th>
            <th style={{ ...styles.th, width: '16%' }}>Quantity</th>
            <th style={{ ...styles.th, width: '18%' }}>Price</th>
            <th style={{ ...styles.th, width: '14%', textAlign: 'right' }}>Line Total</th>
            <th style={{ ...styles.th, width: '8%' }} aria-label="Actions" />
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={5} style={styles.emptyState}>
                No line items. Click &ldquo;Add Row&rdquo; to get started.
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr key={row.id} style={styles.tr}>
                <td style={styles.td}>
                  <input
                    type="text"
                    aria-label="Description"
                    placeholder="Item description"
                    value={row.description}
                    onChange={(e) => handleChangeRow(row.id, 'description', e.target.value)}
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
                    onChange={(e) => handleChangeRow(row.id, 'quantity', e.target.value)}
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
                    onChange={(e) => handleChangeRow(row.id, 'price', e.target.value)}
                    style={styles.input}
                  />
                </td>
                <td style={{ ...styles.td, textAlign: 'right', fontWeight: 500 }}>
                  ${getRowTotal(row).toFixed(2)}
                </td>
                <td style={{ ...styles.td, textAlign: 'center' }}>
                  <button
                    type="button"
                    onClick={() => handleDeleteRow(row.id)}
                    style={styles.deleteButton}
                    aria-label={`Delete ${row.description || 'row'}`}
                    title="Delete row"
                  >
                    ✕
                  </button>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      <div style={styles.footer}>
        <button type="button" onClick={handleAddRow} style={styles.addButton}>
          + Add Row
        </button>
        <div style={styles.totalContainer}>
          <span style={styles.totalLabel}>Total:</span>
          <span style={styles.totalAmount}>${grandTotal.toFixed(2)}</span>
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
    color: '#1e293b',
  },
  heading: {
    margin: '0 0 16px 0',
    fontSize: '1.25rem',
    fontWeight: 600,
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    marginBottom: '16px',
  },
  th: {
    textAlign: 'left',
    padding: '8px',
    borderBottom: '2px solid #e2e8f0',
    fontSize: '0.875rem',
    fontWeight: 600,
    color: '#475569',
  },
  tr: {
    borderBottom: '1px solid #f1f5f9',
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
    fontSize: '0.9rem',
  },
  deleteButton: {
    background: 'transparent',
    border: 'none',
    color: '#ef4444',
    cursor: 'pointer',
    fontSize: '1rem',
    padding: '4px 8px',
    borderRadius: '4px',
  },
  emptyState: {
    textAlign: 'center',
    padding: '24px',
    color: '#64748b',
    fontSize: '0.95rem',
  },
  footer: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: '12px',
    borderTop: '2px solid #e2e8f0',
  },
  addButton: {
    padding: '8px 14px',
    backgroundColor: '#2563eb',
    color: '#ffffff',
    border: 'none',
    borderRadius: '6px',
    fontSize: '0.9rem',
    fontWeight: 500,
    cursor: 'pointer',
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
    fontSize: '1.35rem',
    fontWeight: 700,
  },
};