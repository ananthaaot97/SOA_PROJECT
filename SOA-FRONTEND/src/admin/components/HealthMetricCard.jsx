export function HealthMetricCard({
  label,
  value,
  sublabel,
  icon: Icon,
  tone = 'cyan',
  tag,
  loading = false,
}) {
  const toneStyles = {
    cyan: {
      iconBox: 'bg-[#22B8F0]/10 text-[var(--acp-cyan)] border-[#22B8F0]/30',
      value: 'text-[var(--acp-cyan)]',
    },
    green: {
      iconBox: 'bg-[#2DD4A7]/10 text-[var(--acp-green)] border-[#2DD4A7]/30',
      value: 'text-[var(--acp-green)]',
    },
    amber: {
      iconBox: 'bg-[#F59E0B]/10 text-[var(--acp-amber)] border-[#F59E0B]/30',
      value: 'text-[var(--acp-amber)]',
    },
    red: {
      iconBox: 'bg-[#EF4444]/10 text-[var(--acp-red)] border-[#EF4444]/30',
      value: 'text-[var(--acp-red)]',
    },
    blue: {
      iconBox: 'bg-[#3B82F6]/10 text-[var(--acp-blue)] border-[#3B82F6]/30',
      value: 'text-[var(--acp-text-primary)]',
    },
  };

  const active = toneStyles[tone] || toneStyles.cyan;

  if (loading) {
    return (
      <div className="rounded-2xl border border-[var(--acp-border)] bg-[var(--acp-bg-card)] p-4 animate-pulse">
        <div className="h-3 w-20 rounded bg-[var(--acp-border)] mb-3" />
        <div className="h-7 w-24 rounded bg-[var(--acp-border)] mb-2" />
        <div className="h-3 w-28 rounded bg-[var(--acp-bg-elevated)]" />
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-[var(--acp-border)] bg-[var(--acp-bg-card)] p-4 hover:border-[#22B8F0]/40 transition-colors">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--acp-text-secondary)]">
              {label}
            </p>
            {tag && (
              <span className="rounded border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] px-1.5 py-0.2 text-[9px] font-mono font-bold text-[var(--acp-cyan)]">
                {tag}
              </span>
            )}
          </div>
          <p className={`mt-1.5 text-xl font-extrabold font-mono tabular-nums truncate ${active.value}`}>
            {value}
          </p>
          {sublabel && <p className="mt-1 text-[11px] text-[var(--acp-text-secondary)] truncate">{sublabel}</p>}
        </div>

        {Icon && (
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${active.iconBox}`}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
          </div>
        )}
      </div>
    </div>
  );
}
