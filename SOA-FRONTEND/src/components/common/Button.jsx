import { Loader2 } from 'lucide-react';

const VARIANTS = {
  primary:
    'bg-electric-600 text-white hover:bg-electric-700 active:bg-electric-800 shadow-sm border border-transparent',
  secondary:
    'bg-navy-800 text-white hover:bg-navy-700 active:bg-navy-900 shadow-sm border border-transparent',
  outline:
    'bg-white text-navy-700 border border-slate-300 hover:bg-slate-50 hover:border-slate-400 shadow-sm',
  ghost: 'bg-transparent text-navy-700 hover:bg-slate-100 border border-transparent',
  danger:
    'bg-rose-600 text-white hover:bg-rose-700 active:bg-rose-800 shadow-sm border border-transparent',
};

const SIZES = {
  sm: 'h-9 px-3 text-sm rounded-lg gap-1.5',
  md: 'h-10 px-4 text-sm rounded-lg gap-2',
  lg: 'h-11 px-5 text-base rounded-xl gap-2',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  className = '',
  type = 'button',
  ...props
}) {
  const isDisabled = disabled || loading;

  return (
    <button
      type={type}
      disabled={isDisabled}
      className={`inline-flex items-center justify-center font-semibold transition-all duration-150 disabled:opacity-55 disabled:cursor-not-allowed ${
        VARIANTS[variant] || VARIANTS.primary
      } ${SIZES[size] || SIZES.md} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />}
      {children}
    </button>
  );
}
