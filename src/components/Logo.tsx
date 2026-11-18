import { Brain } from 'lucide-react';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
}

const sizeMap = {
  sm: { icon: 20, text: 'text-lg' },
  md: { icon: 28, text: 'text-xl' },
  lg: { icon: 36, text: 'text-2xl' },
  xl: { icon: 48, text: 'text-3xl' },
};

export default function Logo({ size = 'md', showText = true }: LogoProps) {
  const { icon, text } = sizeMap[size];
  return (
    <div className="flex items-center gap-2.5 no-select">
      <div className="relative flex-shrink-0">
        <div className="absolute inset-0 bg-brand-500/20 blur-xl rounded-full" />
        <div className="relative bg-gradient-to-br from-navy-800 to-navy-600 rounded-xl p-1.5 shadow-md">
          <Brain size={icon} className="text-brand-400" strokeWidth={2.2} />
        </div>
      </div>
      {showText && (
        <span className={`font-display font-bold tracking-tight text-navy-900 dark:text-white ${text}`}>
          Brain<span className="text-brand-500">stine</span>
        </span>
      )}
    </div>
  );
}
