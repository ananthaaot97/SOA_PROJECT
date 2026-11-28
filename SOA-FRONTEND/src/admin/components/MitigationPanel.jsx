import { BrainCircuit, CheckCircle2, Sparkles } from 'lucide-react';

export function MitigationPanel({ diagnosticsEngine = 'RULE-BASED DIAGNOSTICS', recommendations = [] }) {
  return (
    <div className="rounded-2xl border border-[var(--acp-border)] bg-[var(--acp-bg-card)] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--acp-border)] pb-3">
        <h2 className="text-sm font-extrabold text-[var(--acp-text-primary)] flex items-center gap-2">
          <BrainCircuit className="h-4 w-4 text-[var(--acp-cyan)]" />
          Mitigation Advisory Panel
        </h2>
        <span className="rounded border border-[#22B8F0]/40 bg-[#22B8F0]/10 px-2 py-0.5 text-[10px] font-mono font-bold text-[var(--acp-cyan)]">
          {diagnosticsEngine}
        </span>
      </div>

      {recommendations.length === 0 ? (
        <div className="rounded-xl border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] p-6 text-center space-y-1.5">
          <CheckCircle2 className="h-7 w-7 text-[var(--acp-green)] mx-auto" />
          <p className="text-xs font-extrabold tracking-widest uppercase text-[var(--acp-green)]">
            NO MITIGATIONS REQUIRED
          </p>
          <p className="text-xs text-[var(--acp-text-secondary)]">
            Rule-based telemetry evaluation found zero degraded dependencies requiring automated or manual recovery.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {recommendations.map((rec) => (
            <div
              key={rec.incidentId}
              className="rounded-xl border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] p-4 space-y-2 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono font-bold text-[var(--acp-cyan)]">
                  <Sparkles className="h-3.5 w-3.5" />
                  {rec.affectedService}
                </span>
                <span className="rounded border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-2 py-0.5 text-[10px] font-mono font-bold text-[var(--acp-amber)]">
                  {rec.status}
                </span>
              </div>
              <p className="font-semibold text-[var(--acp-text-primary)]">{rec.detectedIssue}</p>
              <p className="text-[var(--acp-text-secondary)]">
                <strong className="text-[var(--acp-text-primary)]">Analysis:</strong> {rec.rootCauseAnalysis}
              </p>
              <p className="text-[var(--acp-green)]">
                <strong>Suggested Action:</strong> {rec.suggestedRecovery}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
