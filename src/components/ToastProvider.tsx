import { createContext, useContext, useState, useCallback, type ReactNode } from 'react';
import Toast, { type ToastMessage, createToast } from './Toast';

interface ToastContextValue {
  show: (type: 'success' | 'error' | 'info' | 'warning', message: string) => void;
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
  warning: (message: string) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const show = useCallback((type: 'success' | 'error' | 'info' | 'warning', message: string) => {
    const toast = createToast(type, message);
    setToasts((prev) => [...prev, toast]);
    setTimeout(() => dismiss(toast.id), 5000);
  }, [dismiss]);

  const value: ToastContextValue = {
    show,
    success: (msg) => show('success', msg),
    error: (msg) => show('error', msg),
    info: (msg) => show('info', msg),
    warning: (msg) => show('warning', msg),
  };

  return (
    <ToastContext.Provider value={value}>
      {children}
      <Toast toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
