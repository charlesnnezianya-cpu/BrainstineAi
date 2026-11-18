import { Sun, Moon, Monitor } from 'lucide-react';
import { useTheme } from '@/contexts/ThemeContext';
import type { Theme } from '@/types';
import type { LucideIcon } from 'lucide-react';

const options: { value: Theme; label: string; icon: LucideIcon }[] = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
];

export default function ThemeToggle() {
  const { theme, setTheme } = useTheme();

  return (
    <div className="inline-flex items-center gap-0.5 rounded-xl bg-navy-100 p-1 dark:bg-navy-800 no-select">
      {options.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          onClick={() => setTheme(value)}
          title={label}
          className={`flex items-center justify-center rounded-lg p-1.5 transition-all duration-200 ${
            theme === value
              ? 'bg-white text-brand-600 shadow-sm dark:bg-navy-700 dark:text-brand-400'
              : 'text-navy-500 hover:text-navy-700 dark:text-navy-400 dark:hover:text-navy-200'
          }`}
        >
          <Icon size={16} />
        </button>
      ))}
    </div>
  );
}
