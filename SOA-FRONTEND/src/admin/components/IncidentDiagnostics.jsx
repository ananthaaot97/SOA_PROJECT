import { AlertOctagon, CheckCircle2, ShieldCheck } from 'lucide-react';
import { formatDateTime } from '../utils/adminFormatters';

export function IncidentDiagnostics({
  activeIncidents = [],
  operatingMode,
  busyIncidentId,
  onMitigate,
}) {
  const observeBlocked = operatingMode === 'OBSERVE';

  return (
    <div className="rounded-2xl border border-[var(--acp-border)] bg-[var(--acp-bg-card)] p-5 space-y-4">
      <div className="flex items-center justify-between gap-2 border-b border-[var(--acp-border)] pb-3">
        <h2 className="text-sm font-extrabold text-[var(--acp-text-primary)] flex items-center gap-2">
          <AlertOctagon className="h-4 w-4 text-[var(--acp-amber)]" />
          Incident Diagnostics
        </h2>
        <span className="text-[11px] font-mono text-[var(--acp-text-secondary)]">
          {activeIncidents.length} active
        </span>
      </div>

      {activeIncidents.length === 0 ? (
        <div className="rounded-xl border border-[#2DD4A7]/30 bg-[#2DD4A7]/5 p-6 text-center space-y-1.5">
          <ShieldCheck className="h-7 w-7 text-[var(--acp-green)] mx-auto" />
          <p className="text-xs font-extrabold tracking-widest uppercase text-[var(--acp-green)]">
            ZERO ACTIVE INCIDENTS
          </p>
          <p className="text-xs text-[var(--acp-text-secondary)]">
            All live Eureka probes and simulated chaos envelopes are currently nominal.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {activeIncidents.map((inc) => (
            <div
              key={inc.incidentId}
              className="rounded-xl border border-[#EF4444]/40 bg-[var(--acp-bg-elevated)] p-4 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-[#EF4444]/20 border border-[#EF4444]/40 px-2 py-0.5 text-[10px] font-mono font-bold text-[var(--acp-red)]">
                    {inc.severity}
                  </span>
                  <span className="text-xs font-mono font-bold text-[var(--acp-cyan)]">
                    {inc.affectedService}
                  </span>
                  <span className="text-[10px] font-mono text-[var(--acp-text-secondary)]">{inc.incidentId}</span>
                </div>
                <span className="text-[10px] font-mono text-[var(--acp-amber)]">
                  SLA: {inc.slaStatus} · {inc.source}
                </span>
              </div>

              <p className="text-xs font-semibold text-[var(--acp-text-primary)]">{inc.description}</p>

              <div className="text-[11px] text-[var(--acp-text-secondary)] space-y-1">
                <p>
                  <strong className="text-[var(--acp-text-primary)]">Root Cause:</strong> {inc.rootCause}
                </p>
                <p>
                  <strong className="text-[var(--acp-text-primary)]">Recommended Mitigation:</strong>{' '}
                  {inc.recommendedMitigation}
                </p>
                <p className="font-mono text-[10px]">
                  Detected: {formatDateTime(inc.detectionTime)}
                </p>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  disabled={observeBlocked || busyIncidentId === inc.incidentId}
                  onClick={() => onMitigate(inc.incidentId)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-[11px] font-bold text-white hover:opacity-90 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {observeBlocked
                    ? 'OBSERVE Mode Only'
                    : busyIncidentId === inc.incidentId
                      ? 'Mitigating...'
                      : 'Approve & Mark Mitigated'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
