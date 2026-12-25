import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

function getFocusableElements(container) {
  if (!container) return [];
  return Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
    (el) =>
      !el.hasAttribute('disabled') &&
      el.getAttribute('aria-hidden') !== 'true' &&
      el.getClientRects().length > 0
  );
}

export default function Modal({ open, title, children, onClose }) {
  const titleId = useId();
  const dialogRef = useRef(null);
  const previousActiveElementRef = useRef(null);
  const pointerStartedOnBackdropRef = useRef(false);
  const onCloseRef = useRef(onClose);

  // Keep latest onClose without re-triggering open/focus effects
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Lock body scroll while open (compensating for scrollbar width)
  useEffect(() => {
    if (!open || typeof document === 'undefined') return;

    const { body, documentElement } = document;
    const prevOverflow = body.style.overflow;
    const prevPaddingRight = body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - documentElement.clientWidth;

    body.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      const currentPadding = parseFloat(getComputedStyle(body).paddingRight) || 0;
      body.style.paddingRight = `${currentPadding + scrollbarWidth}px`;
    }

    return () => {
      body.style.overflow = prevOverflow;
      body.style.paddingRight = prevPaddingRight;
    };
  }, [open]);

  // Manage focus entry, focus restoration, Escape key, and Tab trapping
  useEffect(() => {
    if (!open || typeof document === 'undefined') return;

    previousActiveElementRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const dialog = dialogRef.current;
    if (dialog) {
      const focusable = getFocusableElements(dialog);
      if (focusable.length > 0) {
        focusable[0].focus();
      } else {
        dialog.focus();
      }
    }

    const handleKeyDown = (event) => {
      if (event.isComposing) return;

      if (event.key === 'Escape') {
        event.stopPropagation();
        onCloseRef.current?.();
        return;
      }

      if (event.key === 'Tab' && dialogRef.current) {
        const focusable = getFocusableElements(dialogRef.current);

        if (focusable.length === 0) {
          event.preventDefault();
          dialogRef.current.focus();
          return;
        }

        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const active = document.activeElement;

        if (event.shiftKey) {
          if (active === first || !dialogRef.current.contains(active)) {
            event.preventDefault();
            last.focus();
          }
        } else if (active === last || !dialogRef.current.contains(active)) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      const prev = previousActiveElementRef.current;
      if (prev && prev.isConnected && typeof prev.focus === 'function') {
        prev.focus();
      }
    };
  }, [open]);

  if (!open || typeof document === 'undefined') {
    return null;
  }

  const hasTitle = title !== undefined && title !== null && title !== '';

  const handleBackdropPointerDown = (event) => {
    pointerStartedOnBackdropRef.current = event.target === event.currentTarget;
  };

  const handleBackdropClick = (event) => {
    const clickedBackdrop =
      pointerStartedOnBackdropRef.current && event.target === event.currentTarget;
    pointerStartedOnBackdropRef.current = false;

    if (clickedBackdrop) {
      onCloseRef.current?.();
    }
  };

  return createPortal(
    <div
      style={styles.backdrop}
      onPointerDown={handleBackdropPointerDown}
      onClick={handleBackdropClick}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={hasTitle ? titleId : undefined}
        aria-label={hasTitle ? undefined : 'Dialog'}
        tabIndex={-1}
        style={styles.dialog}
      >
        <div style={styles.header}>
          {hasTitle ? (
            <h2 id={titleId} style={styles.title}>
              {title}
            </h2>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={() => onCloseRef.current?.()}
            aria-label="Close dialog"
            style={styles.closeButton}
          >
            <span aria-hidden="true">&times;</span>
          </button>
        </div>
        <div style={styles.body}>{children}</div>
      </div>
    </div>,
    document.body
  );
}

const styles = {
  backdrop: {
    position: 'fixed',
    inset: 0,
    zIndex: 1000,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '1rem',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    overflowY: 'auto',
  },
  dialog: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    maxWidth: '32rem',
    maxHeight: 'calc(100dvh - 2rem)',
    backgroundColor: '#ffffff',
    color: '#111827',
    borderRadius: '0.5rem',
    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
    outline: 'none',
    overflow: 'hidden',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '1rem',
    padding: '1rem 1.25rem',
    borderBottom: '1px solid #e5e7eb',
    flexShrink: 0,
  },
  title: {
    margin: 0,
    fontSize: '1.125rem',
    fontWeight: 600,
    lineHeight: 1.4,
    wordBreak: 'break-word',
  },
  closeButton: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '2rem',
    height: '2rem',
    flexShrink: 0,
    padding: 0,
    border: 'none',
    borderRadius: '0.375rem',
    backgroundColor: 'transparent',
    color: '#4b5563',
    fontSize: '1.5rem',
    lineHeight: 1,
    cursor: 'pointer',
  },
  body: {
    padding: '1.25rem',
    overflowY: 'auto',
    overscrollBehavior: 'contain',
  },
};