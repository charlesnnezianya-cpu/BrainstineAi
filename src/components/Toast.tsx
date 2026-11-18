import { AlertCircle, CheckCircle2, Info, XCircle, X } from 'lucide-react';

type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastMessage {
  id: string;
  type: ToastType;
  message: string;
}

interface ToastProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

const config: Record<ToastType, { icon: typeof CheckCircle2; classes: string; iconColor: string }> = {
  success: { icon: CheckCircle2, classes: 'border-success-500/30 bg-success-50 dark:bg-success-500/10', iconColor: 'text-success-600 dark:text-success-500' },
  error: { icon: XCircle, classes: 'border-error-500/30 bg-error-50 dark:bg-error-500/10', iconColor: 'text-error-600 dark:text-error-500' },
  warning: { icon: AlertCircle, classes: 'border-warning-500/30 bg-warning-50 dark:bg-warning-500/10', iconColor: 'text-warning-600 dark:text-warning-500' },
  info: { icon: Info, classes: 'border-brand-500/30 bg-brand-50 dark:bg-brand-500/10', iconColor: 'text-brand-600 dark:text-brand-400' },
};

export default function Toast({ toasts, onDismiss }: ToastProps) {
  return (
    <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 max-w-sm w-full pointer-events-none">
      {toasts.map((toast) => {
        const { icon: Icon, classes, iconColor } = config[toast.type];
        return (
          <div
            key={toast.id}
            className={`flex items-start gap-3 rounded-xl border px-4 py-3 shadow-lg animate-slide-in-right pointer-events-auto ${classes}`}
          >
            <Icon size={20} className={`flex-shrink-0 mt-0.5 ${iconColor}`} />
            <p className="flex-1 text-sm text-navy-700 dark:text-navy-200 leading-relaxed">
              {toast.message}
            </p>
            <button
              onClick={() => onDismiss(toast.id)}
              className="flex-shrink-0 text-navy-400 hover:text-navy-600 dark:hover:text-navy-200 transition-colors"
            >
              <X size={16} />
            </button>
          </div>
        );
      })}
    </div>
  );
}

let toastId = 0;
export function createToast(type: ToastType, message: string): ToastMessage {
  return { id: `toast-${++toastId}`, type, message };
}
