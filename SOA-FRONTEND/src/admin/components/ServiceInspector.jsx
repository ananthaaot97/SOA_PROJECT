import { Activity, Cpu, Database, Flame, HardDrive, Server, ShieldCheck, X } from 'lucide-react';
import { formatDateTime } from '../utils/adminFormatters';

export function ServiceInspector({ node, jvmMemory, onClose }) {
  if (!node) {
    return (
      <div className="rounded-2xl border border-[var(--acp-border)] bg-[var(--acp-bg-card)] p-5 text-center space-y-2">
        <Server className="h-7 w-7 text-[var(--acp-cyan)] mx-auto opacity-80" aria-hidden="true" />
        <p className="text-sm font-bold text-[var(--acp-text-primary)]">Select a Node to Inspect</p>
        <p className="text-xs text-[var(--acp-text-secondary)]">
          Click any microservice, gateway, registry, or PostgreSQL node in the Digital Twin mesh to inspect telemetry, latency, and health probes.
        </p>
      </div>
    );
  }

  const isDb = node.nodeType === 'POSTGRESQL_DB';
  const isAdmin = node.serviceName === 'marketgrid-admin';
  const status = (node.status || 'UNKNOWN').toUpperCase();
  const statusColor =
    status === 'UP'
      ? 'text-[var(--acp-green)] border-[#2DD4A7]/35 bg-[#2DD4A7]/10'
      : status === 'DEGRADED'
        ? 'text-[var(--acp-amber)] border-[#F59E0B]/35 bg-[#F59E0B]/10'
        : 'text-[var(--acp-red)] border-[#EF4444]/35 bg-[#EF4444]/10';

  return (
    <div className="rounded-2xl border border-[var(--acp-border)] bg-[var(--acp-bg-card)] p-5 space-y-4">
      <div className="flex items-start justify-between gap-2 border-b border-[var(--acp-border)] pb-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            {isDb ? (
              <Database className="h-4 w-4 text-[var(--acp-blue)] shrink-0" />
            ) : (
              <Server className="h-4 w-4 text-[var(--acp-cyan)] shrink-0" />
            )}
            <h3 className="text-sm font-extrabold text-[var(--acp-text-primary)] truncate">
              {node.displayName || node.serviceName}
            </h3>
          </div>
          <p className="text-[11px] font-mono text-[var(--acp-text-secondary)] mt-0.5 truncate">
            {node.instanceId || node.serviceName}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close inspector panel"
          className="rounded-lg p-1 text-[var(--acp-text-secondary)] hover:bg-[var(--acp-bg-elevated)] hover:text-[var(--acp-text-primary)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex items-center justify-between gap-2">
        <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-mono font-bold ${statusColor}`}>
          {status}
        </span>
        <span className="text-[11px] font-mono text-[var(--acp-text-secondary)]">
          Port <strong className="text-[var(--acp-cyan)]">:{node.port || '—'}</strong>
        </span>
      </div>

      <dl className="grid grid-cols-2 gap-2.5 text-xs">
        <div className="rounded-xl border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] p-2.5">
          <dt className="text-[10px] uppercase text-[var(--acp-text-secondary)]">Probe Latency</dt>
          <dd className="mt-0.5 font-mono font-bold text-[var(--acp-text-primary)]">
            {node.latencyMs != null ? `${node.latencyMs} ms` : 'Unavailable'}
          </dd>
        </div>
        <div className="rounded-xl border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] p-2.5">
          <dt className="text-[10px] uppercase text-[var(--acp-text-secondary)]">Instances</dt>
          <dd className="mt-0.5 font-mono font-bold text-[var(--acp-text-primary)]">
            {isDb ? (node.ownerService || 'postgres') : (node.instances ?? 0)}
          </dd>
        </div>
        <div className="rounded-xl border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] p-2.5">
          <dt className="text-[10px] uppercase text-[var(--acp-text-secondary)] flex items-center gap-1">
            <HardDrive className="h-3 w-3" /> Memory
          </dt>
          <dd className="mt-0.5 font-mono font-bold text-[var(--acp-text-primary)]">
            {isAdmin && jvmMemory
              ? `${jvmMemory.usedMb} / ${jvmMemory.maxMb} MB`
              : 'Not exposed (Actuator)'}
          </dd>
        </div>
        <div className="rounded-xl border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] p-2.5">
          <dt className="text-[10px] uppercase text-[var(--acp-text-secondary)] flex items-center gap-1">
            <Cpu className="h-3 w-3" /> Telemetry
          </dt>
          <dd className="mt-0.5 font-mono font-bold text-[var(--acp-cyan)]">
            {node.telemetrySource || 'LIVE'}
          </dd>
        </div>
      </dl>

      {node.circuitBreakerName && (
        <div className="rounded-xl border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] p-3 text-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-[var(--acp-text-primary)] flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--acp-cyan)]" />
              Resilience4j Breaker
            </span>
            <span className="font-mono font-bold text-[var(--acp-green)]">{node.circuitBreakerState}</span>
          </div>
          <p className="text-[11px] font-mono text-[var(--acp-text-secondary)]">
            Instance: {node.circuitBreakerName} (50% threshold / 10 calls)
          </p>
        </div>
      )}

      {node.chaosOverlay && (
        <div className="rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-3 text-xs space-y-1">
          <p className="font-bold text-[var(--acp-amber)] flex items-center gap-1.5">
            <Flame className="h-3.5 w-3.5" />
            Simulated Chaos Active ({node.chaosOverlay.experimentId})
          </p>
          <p className="text-[11px] text-[var(--acp-text-primary)]">{node.chaosOverlay.name}</p>
          <p className="text-[11px] font-mono text-[var(--acp-amber)]">
            {node.chaosOverlay.failureType} · {node.chaosOverlay.intensityPercent}% ·{' '}
            {node.chaosOverlay.latencyMs}ms (SIMULATION MODE)
          </p>
        </div>
      )}

      {(node.details || node.error) && (
        <div className="rounded-xl border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] p-3 text-xs">
          <p className="text-[10px] uppercase font-bold text-[var(--acp-text-secondary)] mb-1">Probe Details</p>
          {node.details && <p className="text-[var(--acp-green)] font-mono">{node.details}</p>}
          {node.error && <p className="text-[var(--acp-red)] font-mono">{node.error}</p>}
        </div>
      )}

      {Array.isArray(node.recentChecks) && node.recentChecks.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--acp-text-secondary)] flex items-center gap-1.5">
            <Activity className="h-3 w-3 text-[var(--acp-cyan)]" />
            Recent Health Checks
          </p>
          <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
            {node.recentChecks.map((chk, i) => (
              <div
                key={i}
                className="flex items-center justify-between rounded-lg border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] px-2.5 py-1.5 text-[10px] font-mono"
              >
                <span className="text-[var(--acp-text-secondary)]">{formatDateTime(chk.timestamp)}</span>
                <span
                  className={
                    chk.status === 'UP'
                      ? 'text-[var(--acp-green)] font-bold'
                      : chk.status === 'DEGRADED'
                        ? 'text-[var(--acp-amber)] font-bold'
                        : 'text-[var(--acp-red)] font-bold'
                  }
                >
                  {chk.status} {chk.latencyMs >= 0 ? `(${chk.latencyMs}ms)` : ''}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
