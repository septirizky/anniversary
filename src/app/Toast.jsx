import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';

// App-wide toast notifications: const toast = useToast(); toast.success('Tersimpan').
const ToastContext = createContext(null);
const DURATION_MS = { success: 3500, info: 3500, error: 6000 };
const ICONS = { success: '✓', error: '!', info: 'i' };
const MAX_VISIBLE = 4;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timers = useRef(new Map());
  const nextId = useRef(0);
  // Mirror of the visible toasts, so show() can find duplicates synchronously.
  const visible = useRef([]);

  const dismiss = useCallback((id) => {
    window.clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    visible.current = visible.current.filter((toast) => toast.id !== id);
    setToasts(visible.current);
  }, []);

  // Identical toasts that are still visible are not repeated (e.g. a page that keeps
  // failing to refresh every few seconds); the visible one just stays a little longer.
  const show = useCallback((type, message, options = {}) => {
    const duration = options.duration ?? DURATION_MS[type];
    const duplicate = visible.current.find((toast) => toast.type === type && toast.message === message);
    if (duplicate) {
      window.clearTimeout(timers.current.get(duplicate.id));
      timers.current.set(duplicate.id, window.setTimeout(() => dismiss(duplicate.id), duration));
      return duplicate.id;
    }
    nextId.current += 1;
    const id = nextId.current;
    const toast = { id, type, message, title: options.title };
    visible.current = [...visible.current, toast].slice(-MAX_VISIBLE);
    setToasts(visible.current);
    timers.current.set(id, window.setTimeout(() => dismiss(id), duration));
    return id;
  }, [dismiss]);

  const api = useMemo(() => ({
    success: (message, options) => show('success', message, options),
    error: (message, options) => show('error', message, options),
    info: (message, options) => show('info', message, options),
    dismiss,
  }), [show, dismiss]);

  return <ToastContext.Provider value={api}>
    {children}
    <div className="toast-region" aria-live="polite" aria-relevant="additions">
      {toasts.map((toast) => <div key={toast.id} role={toast.type === 'error' ? 'alert' : 'status'} className={`toast toast-${toast.type}`}>
        <span className="toast-icon" aria-hidden="true">{ICONS[toast.type]}</span>
        <div className="min-w-0 flex-1">
          {toast.title && <p className="toast-title">{toast.title}</p>}
          <p className="toast-message">{toast.message}</p>
        </div>
        <button type="button" className="toast-close" onClick={() => dismiss(toast.id)} aria-label="Tutup notifikasi">×</button>
      </div>)}
    </div>
  </ToastContext.Provider>;
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside <ToastProvider>');
  return context;
}

// Drop-in replacement for a page's message state: `const [error, setError] = useToastMessage('error')`.
// The value still drives any inline message; setting a non-empty string also shows a toast.
export function useToastMessage(type, initial = '') {
  const toast = useToast();
  const [value, setValue] = useState(initial);
  const set = useCallback((next) => {
    setValue(next);
    if (typeof next === 'string' && next.trim()) toast[type](next);
  }, [toast, type]);
  return [value, set];
}
