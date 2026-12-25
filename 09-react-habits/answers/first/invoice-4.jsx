import React, { useRef, useState } from 'react';

const initialRows = [
  { id: 1, description: 'Web Design Services', quantity: 10, price: 75 },
  { id: 2, description: 'Domain & Hosting Setup', quantity: 1, price: 150 },
];

const formatCurrency = (amount) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);

export default function InvoiceEditor() {
  const [rows, setRows] = useState(initialRows);
  const nextId = useRef(3);

  const handleAddRow = () => {
    setRows((prev) => [
      ...prev,
      { id: nextId.current++, description: '', quantity: 1, price: 0 },
    ]);
  };

  const handleChangeRow = (id, field, value) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;

        if (field === 'description') {
          return { ...row, description: value };
        }

        const parsed = value === '' ? '' : Math.max(0, Number(value));
        return { ...row, [field]: Number.isNaN(parsed) ? 0 : parsed };
      })
    );
  };

  const handleDeleteRow = (id) => {
    setRows((prev) => prev.filter((row) => row.id !== id));
  };

  const getRowTotal = (row) =>
    (Number(row.quantity) || 0) * (Number(row.price) || 0);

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
            <th style={{ ...styles.th, width: '14%', textAlign: 'right' }}>
              Amount
            </th>
            <th style={{ ...styles.th, width: '8%' }} />
          </tr>
        </thead>

        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={5} style={styles.empty}>
                No line items yet. Click &ldquo;Add Row&rdquo; to get started.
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
                <td style={{ ...styles.td, textAlign: 'right', fontWeight: 500 }}>
                  {formatCurrency(getRowTotal(row))}
                </td>
                <td style={{ ...styles.td, textAlign: 'center' }}>
                  <button
                    type="button"
                    aria-label={`Delete ${row.description || 'row'}`}
                    onClick={() => handleDeleteRow(row.id)}
                    style={styles.deleteButton}
                  >
                    &times;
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
          <span style={styles.totalAmount}>{formatCurrency(grandTotal)}</span>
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
    color: '#1f2937',
    backgroundColor: '#ffffff',
    border: '1px solid #e5e7eb',
    borderRadius: '8px',
    boxSizing: 'border-box',
  },
  heading: {
    margin: '0 0 16px',
    fontSize: '1.25rem',
    fontWeight: 600,
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
  },
  th: {
    textAlign: 'left',
    padding: '10px 8px',
    borderBottom: '2px solid #e5e7eb',
    fontSize: '0.875rem',
    color: '#4b5563',
    fontWeight: 600,
  },
  tr: {
    borderBottom: '1px solid #f3f4f6',
  },
  td: {
    padding: '8px',
    verticalAlign: 'middle',
  },
  empty: {
    padding: '24px 8px',
    textAlign: 'center',
    color: '#6b7280',
    fontSize: '0.95rem',
  },
  input: {
    width: '100%',
    padding: '6px 8px',
    fontSize: '0.95rem',
    border: '1px solid #d1d5db',
    borderRadius: '4px',
    boxSizing: 'border-box',
  },
  deleteButton: {
    background: 'transparent',
    border: 'none',
    color: '#dc2626',
    fontSize: '1.25rem',
    lineHeight: 1,
    cursor: 'pointer',
    padding: '4px 8px',
  },
  footer: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: '16px',
    paddingTop: '16px',
    borderTop: '2px solid #e5e7eb',
  },
  addButton: {
    padding: '8px 14px',
    fontSize: '0.95rem',
    fontWeight: 500,
    color: '#ffffff',
    backgroundColor: '#2563eb',
    border: 'none',
    borderRadius: '6px',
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
    color: '#4b5563',
  },
  totalAmount: {
    fontSize: '1.35rem',
    fontWeight: 700,
  },
};