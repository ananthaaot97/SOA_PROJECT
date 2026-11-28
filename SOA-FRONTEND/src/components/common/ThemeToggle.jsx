import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../hooks/useTheme';

export function ThemeToggle({ className = '', showLabel = false, size = 'md' }) {
  const { isDark, toggleTheme } = useTheme();

  const sizeClasses =
    size === 'sm'
      ? 'h-9 px-2.5 text-xs gap-1.5'
      : 'h-10 px-3 text-sm gap-2';

  const label = isDark ? 'Switch to light mode' : 'Switch to dark mode';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      aria-pressed={isDark}
      title={label}
      className={`inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white text-navy-700 hover:bg-slate-50 hover:border-slate-300 dark:border-[#30363D] dark:bg-[#21262D] dark:text-[#E6EDF3] dark:hover:bg-[#30363D] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${sizeClasses} ${className}`}
    >
      {isDark ? (
        <Sun className="h-4 w-4 text-amber-400 shrink-0" aria-hidden="true" />
      ) : (
        <Moon className="h-4 w-4 text-navy-700 shrink-0" aria-hidden="true" />
      )}
      {showLabel && (
        <span className="font-semibold whitespace-nowrap">
          {isDark ? 'Light' : 'Dark'}
        </span>
      )}
    </button>
  );
}
