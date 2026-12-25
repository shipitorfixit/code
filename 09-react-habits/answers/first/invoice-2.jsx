import { useState, useRef } from 'react';

const initialRows = [
  { id: 1, description: 'Website Design', quantity: 10, price: 85 },
  { id: 2, description: 'Hosting Setup', quantity: 1, price: 150 },
];

export default function InvoiceEditor() {
  const [rows, setRows] = useState(initialRows);
  const nextId = useRef(3);

  const handleAddRow = () => {
    setRows((prevRows) => [
      ...prevRows,
      { id: nextId.current++, description: '', quantity: 1, price: 0 },
    ]);
  };

  const handleChangeRow = (id, field, value) => {
    setRows((prevRows) =>
      prevRows.map((row) =>
        row.id === id ? { ...row, [field]: value } : row
      )
    );
  };

  const handleDeleteRow = (id) => {
    setRows((prevRows) => prevRows.filter((row) => row.id !== id));
  };

  const getLineTotal = (row) => {
    const qty = parseFloat(row.quantity) || 0;
    const price = parseFloat(row.price) || 0;
    return qty * price;
  };

  const total = rows.reduce((sum, row) => sum + getLineTotal(row), 0);

  return (
    <div style={styles.container}>
      <h2 style={styles.heading}>Invoice</h2>

      <table style={styles.table}>
        <thead>
          <tr>
            <th style={{ ...styles.th, width: '45%' }}>Description</th>
            <th style={{ ...styles.th, width: '15%' }}>Quantity</th>
            <th style={{ ...styles.th, width: '18%' }}>Price</th>
            <th style={{ ...styles.th, width: '15%', textAlign: 'right' }}>Amount</th>
            <th style={{ ...styles.th, width: '7%' }}></th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={5} style={styles.empty}>
                No items yet. Click &ldquo;Add Row&rdquo; to begin.
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr key={row.id}>
                <td style={styles.td}>
                  <input
                    type="text"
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
                  ${getLineTotal(row).toFixed(2)}
                </td>
                <td style={{ ...styles.td, textAlign: 'center' }}>
                  <button
                    type="button"
                    onClick={() => handleDeleteRow(row.id)}
                    aria-label={`Delete ${row.description || 'row'}`}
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
          <span style={styles.totalAmount}>${total.toFixed(2)}</span>
        </div>
      </div>
    </div>
  );
}

const styles = {
  container: {
    maxWidth: '720px',
    margin: '2rem auto',
    padding: '1.5rem',
    fontFamily: 'system-ui, -apple-system, sans-serif',
    border: '1px solid #e2e8f0',
    borderRadius: '8px',
    backgroundColor: '#ffffff',
  },
  heading: {
    margin: '0 0 1rem',
    fontSize: '1.5rem',
    color: '#1e293b',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    marginBottom: '1rem',
  },
  th: {
    textAlign: 'left',
    padding: '0.5rem',
    borderBottom: '2px solid #e2e8f0',
    fontSize: '0.875rem',
    color: '#475569',
  },
  td: {
    padding: '0.5rem',
    borderBottom: '1px solid #f1f5f9',
  },
  input: {
    width: '100%',
    padding: '0.4rem 0.5rem',
    border: '1px solid #cbd5e1',
    borderRadius: '4px',
    fontSize: '0.9rem',
    boxSizing: 'border-box',
  },
  empty: {
    textAlign: 'center',
    padding: '1.5rem',
    color: '#64748b',
  },
  deleteButton: {
    background: 'none',
    border: 'none',
    color: '#ef4444',
    fontSize: '1.25rem',
    cursor: 'pointer',
    lineHeight: 1,
    padding: '0.25rem 0.5rem',
  },
  footer: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: '0.5rem',
  },
  addButton: {
    padding: '0.5rem 1rem',
    backgroundColor: '#2563eb',
    color: '#ffffff',
    border: 'none',
    borderRadius: '4px',
    fontSize: '0.9rem',
    fontWeight: 500,
    cursor: 'pointer',
  },
  totalContainer: {
    display: 'flex',
    alignItems: 'baseline',
    gap: '0.75rem',
  },
  totalLabel: {
    fontSize: '1rem',
    fontWeight: 600,
    color: '#475569',
  },
  totalAmount: {
    fontSize: '1.35rem',
    fontWeight: 700,
    color: '#0f172a',
  },
};