import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

// Module-level state handles stacked modals cleanly
const openModalStack = [];
let scrollLockCount = 0;
let originalBodyOverflow = '';
let originalBodyPaddingRight = '';

function lockBodyScroll() {
  if (scrollLockCount === 0) {
    const scrollbarWidth =
      window.innerWidth - document.documentElement.clientWidth;
    originalBodyOverflow = document.body.style.overflow;
    originalBodyPaddingRight = document.body.style.paddingRight;

    document.body.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      const computedPadding = parseFloat(
        window.getComputedStyle(document.body).paddingRight || '0'
      );
      document.body.style.paddingRight = `${computedPadding + scrollbarWidth}px`;
    }
  }
  scrollLockCount += 1;
}

function unlockBodyScroll() {
  scrollLockCount = Math.max(0, scrollLockCount - 1);
  if (scrollLockCount === 0) {
    document.body.style.overflow = originalBodyOverflow;
    document.body.style.paddingRight = originalBodyPaddingRight;
  }
}

function getFocusableElements(container) {
  if (!container) return [];
  return Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
    (el) =>
      el.getClientRects().length > 0 &&
      window.getComputedStyle(el).visibility !== 'hidden'
  );
}

function Modal({ open, title, children, onClose }) {
  const [mounted, setMounted] = useState(false);
  const titleId = useId();
  const modalId = useId();

  const backdropRef = useRef(null);
  const dialogRef = useRef(null);
  const mouseDownTargetRef = useRef(null);
  const onCloseRef = useRef(onClose);

  onCloseRef.current = onClose;

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open || !mounted) return;

    openModalStack.push(modalId);
    lockBodyScroll();

    const previousActiveElement = document.activeElement;
    const dialogEl = dialogRef.current;

    // Move focus into the modal unless a child (e.g. autoFocus input) already claimed it
    if (dialogEl && !dialogEl.contains(document.activeElement)) {
      const focusable = getFocusableElements(dialogEl);
      if (focusable.length > 0) {
        focusable[0].focus();
      } else {
        dialogEl.focus();
      }
    }

    const handleKeyDown = (event) => {
      // Only let the topmost modal handle Escape and Tab trapping
      if (openModalStack[openModalStack.length - 1] !== modalId) return;

      if (event.key === 'Escape') {
        event.preventDefault();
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

        if (!dialogRef.current.contains(active)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        } else if (event.shiftKey && (active === first || active === dialogRef.current)) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && active === last) {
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

      unlockBodyScroll();

      if (
        previousActiveElement instanceof HTMLElement &&
        previousActiveElement.isConnected
      ) {
        previousActiveElement.focus();
      }
    };
  }, [open, mounted, modalId]);

  if (!open || !mounted) {
    return null;
  }

  const handleBackdropMouseDown = (event) => {
    mouseDownTargetRef.current = event.target;
  };

  const handleBackdropClick = (event) => {
    if (
      event.target === backdropRef.current &&
      mouseDownTargetRef.current === backdropRef.current
    ) {
      onCloseRef.current?.();
    }
    mouseDownTargetRef.current = null;
  };

  return createPortal(
    <div
      ref={backdropRef}
      onMouseDown={handleBackdropMouseDown}
      onClick={handleBackdropClick}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-label={title ? undefined : 'Dialog'}
        tabIndex={-1}
        style={{
          backgroundColor: '#ffffff',
          color: '#111827',
          borderRadius: '8px',
          width: '100%',
          maxWidth: '500px',
          maxHeight: 'calc(100dvh - 32px)',
          display: 'flex',
          flexDirection: 'column',
          boxShadow:
            '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
          outline: 'none',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            padding: '16px 20px',
            borderBottom: '1px solid #e5e7eb',
            flexShrink: 0,
          }}
        >
          {title ? (
            <h2
              id={titleId}
              style={{
                margin: 0,
                fontSize: '1.125rem',
                fontWeight: 600,
                lineHeight: 1.4,
              }}
            >
              {title}
            </h2>
          ) : (
            <span />
          )}

          <button
            type="button"
            aria-label="Close modal"
            onClick={() => onCloseRef.current?.()}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '32px',
              height: '32px',
              padding: 0,
              border: 'none',
              borderRadius: '6px',
              backgroundColor: 'transparent',
              color: '#4b5563',
              fontSize: '1.25rem',
              lineHeight: 1,
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            ×
          </button>
        </div>

        <div
          style={{
            padding: '20px',
            overflowY: 'auto',
          }}
        >
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
}

export default Modal;