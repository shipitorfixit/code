import { useEffect, useId, useRef, useState } from 'react';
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
    (el) => !el.hasAttribute('hidden') && el.getClientRects().length > 0
  );
}

function Modal({ open, title, children, onClose }) {
  const [mounted, setMounted] = useState(false);
  const titleId = useId();

  const dialogRef = useRef(null);
  const backdropRef = useRef(null);
  const previousFocusRef = useRef(null);
  const backdropMouseDownRef = useRef(false);
  const onCloseRef = useRef(onClose);

  onCloseRef.current = onClose;

  // Avoid SSR hydration mismatches before document.body is available
  useEffect(() => {
    setMounted(true);
  }, []);

  // Lock background scroll and manage focus lifecycle
  useEffect(() => {
    if (!mounted || !open) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const { style } = document.body;
    const prevOverflow = style.overflow;
    const prevPaddingRight = style.paddingRight;
    const scrollbarWidth =
      window.innerWidth - document.documentElement.clientWidth;

    style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      const currentPadding = parseFloat(getComputedStyle(document.body).paddingRight) || 0;
      style.paddingRight = `${currentPadding + scrollbarWidth}px`;
    }

    const dialog = dialogRef.current;
    if (dialog && !dialog.contains(document.activeElement)) {
      const focusable = getFocusableElements(dialog);
      (focusable[0] || dialog).focus();
    }

    return () => {
      style.overflow = prevOverflow;
      style.paddingRight = prevPaddingRight;

      const prevEl = previousFocusRef.current;
      if (prevEl && prevEl.isConnected && typeof prevEl.focus === 'function') {
        prevEl.focus();
      }
    };
  }, [open, mounted]);

  // Handle Escape and Tab focus trapping
  useEffect(() => {
    if (!mounted || !open) return;

    const handleKeyDown = (event) => {
      const dialog = dialogRef.current;
      if (!dialog) return;

      // Only handle key events for the topmost modal
      const openDialogs = document.querySelectorAll(
        '[role="dialog"][aria-modal="true"]'
      );
      if (openDialogs[openDialogs.length - 1] !== dialog) return;

      if (event.key === 'Escape') {
        event.stopPropagation();
        onCloseRef.current?.();
        return;
      }

      if (event.key === 'Tab') {
        const focusable = getFocusableElements(dialog);
        if (focusable.length === 0) {
          event.preventDefault();
          dialog.focus();
          return;
        }

        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const active = document.activeElement;

        if (event.shiftKey) {
          if (active === first || !dialog.contains(active) || active === dialog) {
            event.preventDefault();
            last.focus();
          }
        } else if (active === last || !dialog.contains(active)) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, mounted]);

  if (!mounted || !open) return null;

  const hasTitle = title !== undefined && title !== null && title !== '';

  const handleBackdropMouseDown = (event) => {
    backdropMouseDownRef.current = event.target === backdropRef.current;
  };

  const handleBackdropClick = (event) => {
    const clickedBackdrop =
      backdropMouseDownRef.current && event.target === backdropRef.current;
    backdropMouseDownRef.current = false;

    if (clickedBackdrop) {
      onCloseRef.current?.();
    }
  };

  return createPortal(
    <div
      ref={backdropRef}
      style={styles.backdrop}
      onMouseDown={handleBackdropMouseDown}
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
            aria-label="Close modal"
            style={styles.closeButton}
          >
            <span aria-hidden="true">×</span>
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
    zIndex: 9999,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '16px',
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    backdropFilter: 'blur(2px)',
  },
  dialog: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    maxWidth: '520px',
    maxHeight: '90vh',
    backgroundColor: '#ffffff',
    color: '#0f172a',
    borderRadius: '12px',
    boxShadow: '0 20px 45px rgba(0, 0, 0, 0.25)',
    overflow: 'hidden',
    outlineOffset: '2px',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '12px',
    padding: '16px 20px',
    borderBottom: '1px solid #e2e8f0',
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
    width: '36px',
    height: '36px',
    padding: 0,
    border: '1px solid transparent',
    borderRadius: '8px',
    backgroundColor: 'transparent',
    color: '#475569',
    fontSize: '1.5rem',
    lineHeight: 1,
    cursor: 'pointer',
    flexShrink: 0,
  },
  body: {
    padding: '20px',
    overflowY: 'auto',
    overscrollBehavior: 'contain',
    lineHeight: 1.5,
  },
};

export default Modal;