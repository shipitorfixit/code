import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const openModalStack = [];
let savedBodyStyles = null;

function lockBodyScroll() {
  if (typeof document === 'undefined' || savedBodyStyles !== null) return;

  const { body, documentElement } = document;
  const scrollbarWidth = window.innerWidth - documentElement.clientWidth;

  savedBodyStyles = {
    overflow: body.style.overflow,
    paddingRight: body.style.paddingRight,
  };

  body.style.overflow = 'hidden';

  if (scrollbarWidth > 0) {
    const computedPaddingRight = parseFloat(window.getComputedStyle(body).paddingRight) || 0;
    body.style.paddingRight = `${computedPaddingRight + scrollbarWidth}px`;
  }
}

function unlockBodyScroll() {
  if (typeof document === 'undefined' || savedBodyStyles === null) return;

  document.body.style.overflow = savedBodyStyles.overflow;
  document.body.style.paddingRight = savedBodyStyles.paddingRight;
  savedBodyStyles = null;
}

function getFocusableElements(container) {
  if (!container) return [];

  const selector = [
    'a[href]',
    'area[href]',
    'button:not([disabled])',
    'input:not([disabled]):not([type="hidden"])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])',
    '[contenteditable]:not([contenteditable="false"])',
  ].join(', ');

  return Array.from(container.querySelectorAll(selector)).filter((el) => {
    const style = window.getComputedStyle(el);
    return style.visibility !== 'hidden' && style.display !== 'none' && el.getClientRects().length > 0;
  });
}

export default function Modal({ open, title, children, onClose }) {
  const modalId = useId();
  const titleId = useId();
  const dialogRef = useRef(null);
  const previousActiveElementRef = useRef(null);
  const backdropMouseDownRef = useRef(false);
  const onCloseRef = useRef(onClose);
  const [mounted, setMounted] = useState(false);

  onCloseRef.current = onClose;

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open || !mounted) return;

    previousActiveElementRef.current = document.activeElement;
    openModalStack.push(modalId);

    if (openModalStack.length === 1) {
      lockBodyScroll();
    }

    const dialogEl = dialogRef.current;
    if (dialogEl && !dialogEl.contains(document.activeElement)) {
      dialogEl.focus();
    }

    const handleKeyDown = (event) => {
      const isTopModal = openModalStack[openModalStack.length - 1] === modalId;
      if (!isTopModal) return;

      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current?.();
        return;
      }

      if (event.key === 'Tab' && dialogRef.current) {
        const focusables = getFocusableElements(dialogRef.current);

        if (focusables.length === 0) {
          event.preventDefault();
          dialogRef.current.focus();
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;

        if (!dialogRef.current.contains(active)) {
          event.preventDefault();
          first.focus();
        } else if (event.shiftKey) {
          if (active === first || active === dialogRef.current) {
            event.preventDefault();
            last.focus();
          }
        } else if (active === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);

      const stackIndex = openModalStack.lastIndexOf(modalId);
      if (stackIndex !== -1) {
        openModalStack.splice(stackIndex, 1);
      }

      if (openModalStack.length === 0) {
        unlockBodyScroll();
      }

      const previousEl = previousActiveElementRef.current;
      if (
        previousEl &&
        typeof previousEl.focus === 'function' &&
        document.contains(previousEl)
      ) {
        previousEl.focus();
      }
    };
  }, [open, mounted, modalId]);

  if (!open || !mounted || typeof document === 'undefined') {
    return null;
  }

  const hasTitle = title !== null && title !== undefined && title !== '';

  const handleBackdropMouseDown = (event) => {
    event.stopPropagation();
    backdropMouseDownRef.current = event.target === event.currentTarget;
  };

  const handleBackdropClick = (event) => {
    event.stopPropagation();
    const startedOnBackdrop = backdropMouseDownRef.current;
    backdropMouseDownRef.current = false;

    if (startedOnBackdrop && event.target === event.currentTarget) {
      onCloseRef.current?.();
    }
  };

  const stopReactBubble = (event) => {
    event.stopPropagation();
  };

  return createPortal(
    <div
      style={styles.backdrop}
      onMouseDown={handleBackdropMouseDown}
      onClick={handleBackdropClick}
      onKeyDown={stopReactBubble}
      onSubmit={stopReactBubble}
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
            aria-label="Close"
            onClick={() => onCloseRef.current?.()}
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
    padding: '16px',
    overflowY: 'auto',
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    boxSizing: 'border-box',
  },
  dialog: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    maxWidth: '520px',
    maxHeight: 'calc(100vh - 32px)',
    backgroundColor: '#ffffff',
    color: '#0f172a',
    borderRadius: '10px',
    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.15), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
    outline: 'none',
    overflow: 'hidden',
    boxSizing: 'border-box',
  },
  header: {
    display: 'flex',
    alignItems: 'flex-start',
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
    minWidth: 0,
    overflowWrap: 'anywhere',
  },
  closeButton: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    width: '32px',
    height: '32px',
    margin: '-4px -6px -4px 0',
    padding: 0,
    border: 'none',
    borderRadius: '6px',
    backgroundColor: 'transparent',
    color: '#475569',
    fontSize: '1.5rem',
    lineHeight: 1,
    cursor: 'pointer',
  },
  body: {
    padding: '20px',
    overflowY: 'auto',
    flex: '1 1 auto',
    minHeight: 0,
  },
};