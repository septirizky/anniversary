import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

// App-wide confirmation modal replacing window.confirm / window.prompt:
//   const confirm = useConfirm();
//   if (await confirm({ title, message, confirmLabel, tone: 'danger' })) { ... }
// `copyText` shows a selectable, copyable value (used when clipboard access is blocked).
const DialogContext = createContext(null);

export function DialogProvider({ children }) {
  const [dialog, setDialog] = useState(null);
  const resolver = useRef(null);

  const confirm = useCallback((options) => new Promise((resolve) => {
    resolver.current?.(false);
    resolver.current = resolve;
    setDialog({ cancelLabel: 'Batal', confirmLabel: 'Ya, lanjutkan', tone: 'default', ...options });
  }), []);

  const close = useCallback((answer) => {
    resolver.current?.(answer);
    resolver.current = null;
    setDialog(null);
  }, []);

  return <DialogContext.Provider value={confirm}>
    {children}
    {dialog && <ConfirmModal dialog={dialog} onClose={close} />}
  </DialogContext.Provider>;
}

function ConfirmModal({ dialog, onClose }) {
  const confirmRef = useRef(null);
  const textRef = useRef(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const previous = document.activeElement;
    (dialog.copyText ? textRef.current : confirmRef.current)?.focus();
    textRef.current?.select();
    const onKey = (event) => {
      if (event.key === 'Escape') { event.preventDefault(); onClose(false); }
      if (event.key === 'Tab') {
        // Keep keyboard focus inside the modal.
        const focusable = [...document.querySelectorAll('.app-dialog button, .app-dialog input')];
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, [dialog, onClose]);

  const copy = async () => {
    textRef.current?.select();
    try { await navigator.clipboard.writeText(dialog.copyText); setCopied(true); }
    catch { document.execCommand?.('copy'); setCopied(true); }
  };

  return <div className="app-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(false); }}>
    <div className={`app-dialog is-${dialog.tone}`} role="alertdialog" aria-modal="true" aria-labelledby="app-dialog-title" aria-describedby="app-dialog-message">
      <div className="app-dialog-icon" aria-hidden="true">{dialog.tone === 'danger' ? '!' : dialog.copyText ? '⧉' : '?'}</div>
      <h2 id="app-dialog-title" className="app-dialog-title">{dialog.title}</h2>
      {dialog.message && <p id="app-dialog-message" className="app-dialog-message">{dialog.message}</p>}
      {dialog.copyText && <div className="app-dialog-copy">
        <input ref={textRef} readOnly value={dialog.copyText} onFocus={(event) => event.target.select()} aria-label="Teks untuk disalin" />
        <button type="button" onClick={copy}>{copied ? 'Tersalin ✓' : 'Salin'}</button>
      </div>}
      <div className="app-dialog-actions">
        {dialog.cancelLabel && <button type="button" className="app-dialog-cancel" onClick={() => onClose(false)}>{dialog.cancelLabel}</button>}
        <button ref={confirmRef} type="button" className="app-dialog-confirm" onClick={() => onClose(true)}>{dialog.confirmLabel}</button>
      </div>
    </div>
  </div>;
}

export function useConfirm() {
  const context = useContext(DialogContext);
  if (!context) throw new Error('useConfirm must be used inside <DialogProvider>');
  return context;
}
