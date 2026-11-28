import { Flame, Server, ShieldAlert, Waypoints } from 'lucide-react';

const STATUS_CONFIG = {
  UP: {
    ring: 'border-[#2DD4A7]/40 hover:border-[#2DD4A7]',
    dot: 'bg-[#2DD4A7] shadow-[0_0_8px_#2DD4A7]',
    text: 'text-[var(--acp-green)]',
  },
  DEGRADED: {
    ring: 'border-[#F59E0B]/50 hover:border-[#F59E0B]',
    dot: 'bg-[#F59E0B] shadow-[0_0_8px_#F59E0B]',
    text: 'text-[var(--acp-amber)]',
  },
  DOWN: {
    ring: 'border-[#EF4444]/50 hover:border-[#EF4444]',
    dot: 'bg-[#EF4444] shadow-[0_0_8px_#EF4444]',
    text: 'text-[var(--acp-red)]',
  },
  UNKNOWN: {
    ring: 'border-[var(--acp-border)] hover:border-[#8B9BB4]',
    dot: 'bg-[#8B9BB4]',
    text: 'text-[var(--acp-text-secondary)]',
  },
};

export function ServiceNode({ node, selected, onSelect }) {
  const status = (node.status || 'UNKNOWN').toUpperCase();
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.UNKNOWN;
  const hasChaos = Boolean(node.chaosOverlay);
  const Icon =
    node.nodeType === 'API_GATEWAY'
      ? Waypoints
      : node.nodeType === 'CONTROL_PLANE'
        ? ShieldAlert
        : Server;

  return (
    <button
      type="button"
      onClick={() => onSelect(node)}
      aria-pressed={selected}
      className={`w-full text-left rounded-xl border bg-[var(--acp-bg-card)] p-3.5 transition-all focus-visible:outline-2 focus-visible:outline-[#22B8F0] ${
        hasChaos ? 'border-[#F59E0B]/70 shadow-[0_0_16px_rgba(245,158,11,0.16)]' : cfg.ring
      } ${
        selected
          ? 'ring-2 ring-[#22B8F0] bg-[var(--acp-bg-elevated)] shadow-[0_0_20px_rgba(34,184,240,0.2)]'
          : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] text-[var(--acp-cyan)]">
            <Icon className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-[var(--acp-text-primary)] truncate">{node.displayName}</p>
            <p className="text-[10px] font-mono text-[var(--acp-text-secondary)] truncate">{node.serviceName}</p>
          </div>
        </div>
        <span className={`inline-flex h-2.5 w-2.5 shrink-0 rounded-full mt-1 ${cfg.dot}`} />
      </div>

      <div className="mt-3 pt-2.5 border-t border-[var(--acp-border)] flex flex-wrap items-center justify-between gap-1.5 text-[10px] font-mono">
        <span className="rounded bg-[var(--acp-bg-elevated)] border border-[var(--acp-border)] px-1.5 py-0.5 text-[var(--acp-cyan)]">
          :{node.port || '—'}
        </span>
        <span className={`font-bold ${cfg.text}`}>{status}</span>
        <span className="text-[var(--acp-text-secondary)]">
          {node.latencyMs != null ? `${node.latencyMs}ms` : 'N/A'}
        </span>
      </div>

      <div className="mt-2 flex items-center justify-between gap-1 text-[10px] text-[var(--acp-text-secondary)]">
        <span className="truncate">{node.nodeType || 'SERVICE'}</span>
        <span className="font-mono">{node.connectionState || '—'}</span>
      </div>

      {hasChaos && (
        <div className="mt-2 inline-flex items-center gap-1 rounded-md border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-2 py-0.5 text-[10px] font-mono font-bold text-[var(--acp-amber)]">
          <Flame className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>SIM CHAOS: {node.chaosOverlay.failureType}</span>
        </div>
      )}
    </button>
  );
}
