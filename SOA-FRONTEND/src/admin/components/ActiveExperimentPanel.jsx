import { useEffect, useState } from 'react';
import { Clock, Flame, OctagonX, ShieldCheck } from 'lucide-react';
import { formatDateTime } from '../utils/adminFormatters';

export function ActiveExperimentPanel({ activeExperiments = [], onStop, stoppingId, onExpireSync }) {
  const [tickNow, setTickNow] = useState(Date.now());

  useEffect(() => {
    if (activeExperiments.length === 0) return undefined;
    const interval = setInterval(() => {
      setTickNow(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, [activeExperiments.length]);

  useEffect(() => {
    if (activeExperiments.length === 0) return;
    const anyExpired = activeExperiments.some((exp) => {
      if (!exp.endTime) return false;
      return new Date(exp.endTime).getTime() <= tickNow;
    });
    if (anyExpired && onExpireSync) {
      onExpireSync();
    }
  }, [tickNow, activeExperiments, onExpireSync]);

  return (
    <div className="rounded-2xl border border-[var(--acp-border)] bg-[var(--acp-bg-card)] p-5 space-y-4">
      <div className="flex items-center justify-between gap-2 border-b border-[var(--acp-border)] pb-3">
        <h2 className="text-sm font-extrabold text-[var(--acp-text-primary)] flex items-center gap-2">
          <Clock className="h-4 w-4 text-[var(--acp-cyan)]" />
          Active Experiments ({activeExperiments.length})
        </h2>
        <span className="rounded border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-2 py-0.5 text-[10px] font-mono font-bold text-[var(--acp-amber)]">
          SAFE TTL SANDBOX
        </span>
      </div>

      {activeExperiments.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] p-6 text-center space-y-1.5">
          <ShieldCheck className="h-6 w-6 text-[var(--acp-green)] mx-auto" />
          <p className="text-xs font-bold text-[var(--acp-text-primary)]">No Active Chaos Experiments</p>
          <p className="text-[11px] text-[var(--acp-text-secondary)]">
            All simulated fault envelopes are clear. Launch an experiment to test Diagnostics, Circuit Breakers, and Digital Twin overlays.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {activeExperiments.map((exp) => {
            const endMs = exp.endTime ? new Date(exp.endTime).getTime() : tickNow;
            const remaining = Math.max(0, Math.ceil((endMs - tickNow) / 1000));
            return (
              <div
                key={exp.experimentId}
                className="rounded-xl border border-[#F59E0B]/40 bg-[var(--acp-bg-elevated)] p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Flame className="h-4 w-4 text-[var(--acp-amber)] animate-pulse shrink-0" />
                      <p className="text-sm font-bold text-[var(--acp-text-primary)] truncate">{exp.name}</p>
                    </div>
                    <p className="text-[11px] font-mono text-[var(--acp-text-secondary)] mt-0.5">
                      {exp.experimentId} · Target: <span className="text-[var(--acp-cyan)]">{exp.targetService}</span>
                    </p>
                  </div>
                  <span className="rounded-full border border-[#F59E0B]/40 bg-[#F59E0B]/15 px-2.5 py-0.5 text-[10px] font-mono font-extrabold text-[var(--acp-amber)]">
                    {exp.status}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-[11px] font-mono">
                  <div className="rounded-lg border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] p-2">
                    <span className="block text-[9px] text-[var(--acp-text-secondary)] uppercase">Failure</span>
                    <strong className="text-[var(--acp-text-primary)] truncate block">{exp.failureType}</strong>
                  </div>
                  <div className="rounded-lg border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] p-2">
                    <span className="block text-[9px] text-[var(--acp-text-secondary)] uppercase">Intensity / Lat</span>
                    <strong className="text-[var(--acp-amber)]">
                      {exp.failureIntensityPercent}% / {exp.latencyMs}ms
                    </strong>
                  </div>
                  <div className="rounded-lg border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] p-2">
                    <span className="block text-[9px] text-[var(--acp-text-secondary)] uppercase">Remaining TTL</span>
                    <strong className="text-[var(--acp-cyan)]">{remaining}s</strong>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-[var(--acp-text-secondary)] font-mono">
                    Started {formatDateTime(exp.startTime)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onStop(exp.experimentId)}
                    disabled={stoppingId === exp.experimentId}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#EF4444] px-3 py-1.5 text-xs font-bold text-white hover:bg-red-600 disabled:opacity-60"
                  >
                    <OctagonX className="h-3.5 w-3.5" />
                    {stoppingId === exp.experimentId ? 'Stopping...' : 'Emergency Stop'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
