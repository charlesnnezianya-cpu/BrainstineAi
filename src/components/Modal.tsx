import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

const sizeClasses = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
};

export default function Modal({ open, onClose, title, children, size = 'md' }: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handler);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handler);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in">
      <div
        className="absolute inset-0 bg-navy-950/60 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className={`relative w-full ${sizeClasses[size]} card max-h-[90vh] flex flex-col animate-scale-in shadow-2xl`}>
        {title && (
          <div className="flex items-center justify-between px-6 py-4 border-b border-navy-200 dark:border-navy-800">
            <h2 className="text-lg font-display font-bold text-navy-900 dark:text-white no-select">
              {title}
            </h2>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-navy-500 hover:bg-navy-100 hover:text-navy-700 transition-colors dark:hover:bg-navy-800 dark:hover:text-navy-200"
            >
              <X size={20} />
            </button>
          </div>
        )}
        <div className="overflow-y-auto scrollbar-thin px-6 py-5">
          {children}
        </div>
      </div>
    </div>,
    document.body,
  );
}
