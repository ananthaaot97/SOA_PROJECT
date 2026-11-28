export function AdminStatCard({ label, value, helper, icon: Icon, tone = 'blue', loading = false }) {
  const tones = {
    blue: 'bg-electric-50 text-electric-600 border-electric-100',
    emerald: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    amber: 'bg-amber-50 text-amber-600 border-amber-100',
    rose: 'bg-rose-50 text-rose-600 border-rose-100',
    navy: 'bg-slate-100 text-navy-800 border-slate-200',
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card animate-pulse">
        <div className="h-3 w-24 rounded bg-slate-200 mb-3" />
        <div className="h-7 w-20 rounded bg-slate-200 mb-2" />
        <div className="h-3 w-32 rounded bg-slate-100" />
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-card hover:shadow-card-hover transition-shadow">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{label}</p>
          <p className="mt-2 text-2xl font-extrabold text-navy-900 tabular-nums truncate">
            {value}
          </p>
          {helper && <p className="mt-1 text-xs text-slate-500 truncate">{helper}</p>}
        </div>
        {Icon && (
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
              tones[tone] || tones.blue
            }`}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
        )}
      </div>
    </div>
  );
}
