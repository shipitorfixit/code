import { useEffect, useId, useRef } from 'react';

export default function Modal({ open, title, children, onClose }) {
  const ref = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();

    document.body.style.overflow = open ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault(); // Escape: let the parent close it
        onClose();
      }}
    >
      <h2 id={titleId}>{title}</h2>
      {open && children}
      <button type="button" onClick={onClose}>
        Close
      </button>
    </dialog>
  );
}
