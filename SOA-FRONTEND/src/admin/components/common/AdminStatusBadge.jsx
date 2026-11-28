const STATUS_STYLES = {
  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  UP: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
  DEGRADED: 'bg-amber-50 text-amber-700 border-amber-200',
  SUSPENDED: 'bg-rose-50 text-rose-700 border-rose-200',
  REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
  DOWN: 'bg-rose-50 text-rose-700 border-rose-200',
  REVOKED: 'bg-rose-50 text-rose-700 border-rose-200',
  INACTIVE: 'bg-slate-100 text-slate-600 border-slate-200',
  EXPIRED: 'bg-slate-100 text-slate-600 border-slate-200',
  UNKNOWN: 'bg-slate-100 text-slate-600 border-slate-200',
  USED: 'bg-electric-50 text-electric-700 border-electric-200',
  ADMIN: 'bg-navy-800 text-white border-navy-800',
  VENDOR: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  USER: 'bg-sky-50 text-sky-700 border-sky-200',
  PLACED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

const DOT_COLORS = {
  ACTIVE: 'bg-emerald-500',
  APPROVED: 'bg-emerald-500',
  UP: 'bg-emerald-500',
  PENDING: 'bg-amber-500',
  DEGRADED: 'bg-amber-500',
  SUSPENDED: 'bg-rose-500',
  REJECTED: 'bg-rose-500',
  DOWN: 'bg-rose-500',
  REVOKED: 'bg-rose-500',
  INACTIVE: 'bg-slate-400',
  EXPIRED: 'bg-slate-400',
  UNKNOWN: 'bg-slate-400',
};

export function AdminStatusBadge({ status, showDot = false, className = '' }) {
  const key = (status || 'UNKNOWN').toString().toUpperCase();
  const style = STATUS_STYLES[key] || 'bg-slate-100 text-slate-700 border-slate-200';
  const dot = DOT_COLORS[key];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold tracking-wide uppercase ${style} ${className}`}
    >
      {showDot && dot && <span className={`h-1.5 w-1.5 rounded-full ${dot}`} aria-hidden="true" />}
      {key}
    </span>
  );
}
