import { Loader2 } from 'lucide-react';

interface SpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const sizeMap = {
  sm: 16,
  md: 24,
  lg: 36,
};

export default function Spinner({ size = 'md', className = '' }: SpinnerProps) {
  const px = sizeMap[size];
  return <Loader2 size={px} className={`animate-spin text-brand-500 ${className}`} />;
}

export function FullPageSpinner({ message }: { message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
      <Spinner size="lg" />
      {message && (
        <p className="text-sm text-navy-500 dark:text-navy-400 no-select">{message}</p>
      )}
    </div>
  );
}
