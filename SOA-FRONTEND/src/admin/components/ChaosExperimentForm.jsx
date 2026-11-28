import { useState } from 'react';
import { AlertTriangle, Flame, Sparkles } from 'lucide-react';
import { AdminModal } from './common/AdminModal';
import { Button } from '../../components/common/Button';

const TARGET_LABELS = {
  'marketgrid-product': 'Catalog & Inventory (marketgrid-product :8083)',
  'marketgrid-order': 'Transaction & Order (marketgrid-order :8084)',
  'marketgrid-gateway': 'API Gateway Edge (marketgrid-gateway :8080)',
  'marketgrid-user': 'Identity & Auth (marketgrid-user :8081)',
  'marketgrid-vendor': 'Merchant / Vendor (marketgrid-vendor :8082)',
  'marketgrid-eureka': 'Eureka Service Registry (marketgrid-eureka :8761)',
};

const FAILURE_LABELS = {
  LATENCY_INJECTION: 'Latency Injection',
  SERVICE_UNAVAILABLE_SIM: 'Simulated Service Unavailability',
  ERROR_RESPONSE_SIM: 'Error Response Simulation',
  CIRCUIT_BREAKER_STRESS: 'Circuit Breaker Stress Test',
};

export function ChaosExperimentForm({
  allowedTargets = [],
  allowedFailureTypes = [],
  safetyLimits = {},
  onLaunch,
  launching = false,
}) {
  const [name, setName] = useState('Product Service Latency Surge');
  const [targetService, setTargetService] = useState('marketgrid-product');
  const [failureType, setFailureType] = useState('LATENCY_INJECTION');
  const [latencyMs, setLatencyMs] = useState(3200);
  const [intensity, setIntensity] = useState(65);
  const [durationSeconds, setDurationSeconds] = useState(20);
  const [description, setDescription] = useState(
    'Validate Resilience4j circuit breaker fallback and Diagnostics alert sensitivity under elevated product catalog latency.'
  );
  const [formError, setFormError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);

  const maxLatency = safetyLimits.maxLatencyMs ?? 10000;
  const minDur = safetyLimits.minDurationSeconds ?? 5;
  const maxDur = safetyLimits.maxDurationSeconds ?? 120;

  const validateAndOpenConfirm = (e) => {
    e.preventDefault();
    setFormError('');
    if (name.trim().length < 3) {
      setFormError('Experiment name must be at least 3 characters.');
      return;
    }
    if (latencyMs < 0 || latencyMs > maxLatency) {
      setFormError(`Latency injection must be between 0 and ${maxLatency} ms.`);
      return;
    }
    if (intensity < 1 || intensity > 100) {
      setFormError('Failure intensity must be between 1% and 100%.');
      return;
    }
    if (durationSeconds < minDur || durationSeconds > maxDur) {
      setFormError(`Duration must be between ${minDur} and ${maxDur} seconds.`);
      return;
    }
    setConfirmOpen(true);
  };

  const handleConfirmLaunch = async () => {
    setConfirmOpen(false);
    await onLaunch({
      name: name.trim(),
      targetService,
      failureType,
      latencyMs: Number(latencyMs),
      failureIntensityPercent: Number(intensity),
      durationSeconds: Number(durationSeconds),
      description: description.trim(),
    });
  };

  const targets = allowedTargets.length ? allowedTargets : Object.keys(TARGET_LABELS);
  const failures = allowedFailureTypes.length ? allowedFailureTypes : Object.keys(FAILURE_LABELS);

  return (
    <>
      <form
        onSubmit={validateAndOpenConfirm}
        className="rounded-2xl border border-[var(--acp-border)] bg-[var(--acp-bg-card)] p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--acp-border)] pb-3">
          <div>
            <h2 className="text-sm font-extrabold text-[var(--acp-text-primary)] flex items-center gap-2">
              <Flame className="h-4 w-4 text-[var(--acp-amber)]" />
              Configure Chaos Experiment
            </h2>
            <p className="text-xs text-[var(--acp-text-secondary)]">
              Enforced server-side allowlist, bounded blast radius, and automatic safe TTL expiry.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setName('Product Service Latency Surge');
              setTargetService('marketgrid-product');
              setFailureType('LATENCY_INJECTION');
              setLatencyMs(3200);
              setIntensity(65);
              setDurationSeconds(20);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] px-2.5 py-1 text-[11px] font-mono text-[var(--acp-cyan)] hover:border-[#22B8F0]/50"
          >
            <Sparkles className="h-3 w-3" /> Load Latency Preset
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="chaos-name" className="block text-xs font-semibold text-[var(--acp-text-primary)] mb-1.5">
              Experiment Name *
            </label>
            <input
              id="chaos-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={120}
              required
              className="w-full rounded-xl border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] px-3 py-2 text-sm text-[var(--acp-text-primary)]"
            />
          </div>

          <div>
            <label htmlFor="chaos-target" className="block text-xs font-semibold text-[var(--acp-text-primary)] mb-1.5">
              Target Microservice (Allowlisted) *
            </label>
            <select
              id="chaos-target"
              value={targetService}
              onChange={(e) => setTargetService(e.target.value)}
              className="w-full rounded-xl border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] px-3 py-2 text-sm text-[var(--acp-text-primary)]"
            >
              {targets.map((t) => (
                <option key={t} value={t}>
                  {TARGET_LABELS[t] || t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="chaos-failure-type" className="block text-xs font-semibold text-[var(--acp-text-primary)] mb-1.5">
              Failure Type *
            </label>
            <select
              id="chaos-failure-type"
              value={failureType}
              onChange={(e) => setFailureType(e.target.value)}
              className="w-full rounded-xl border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] px-3 py-2 text-sm text-[var(--acp-text-primary)]"
            >
              {failures.map((f) => (
                <option key={f} value={f}>
                  {FAILURE_LABELS[f] || f}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="chaos-duration" className="block text-xs font-semibold text-[var(--acp-text-primary)] mb-1.5">
              Duration ({minDur}–{maxDur} seconds) *
            </label>
            <input
              id="chaos-duration"
              type="number"
              min={minDur}
              max={maxDur}
              value={durationSeconds}
              onChange={(e) => setDurationSeconds(Number(e.target.value))}
              className="w-full rounded-xl border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] px-3 py-2 text-sm font-mono text-[var(--acp-text-primary)]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="chaos-latency" className="font-semibold text-[var(--acp-text-primary)]">
                Latency Injection (0–{maxLatency} ms)
              </label>
              <span className="font-mono text-[var(--acp-cyan)]">{latencyMs} ms</span>
            </div>
            <input
              id="chaos-latency"
              type="range"
              min={0}
              max={maxLatency}
              step={100}
              value={latencyMs}
              onChange={(e) => setLatencyMs(Number(e.target.value))}
              className="w-full accent-[#22B8F0]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="chaos-intensity" className="font-semibold text-[var(--acp-text-primary)]">
                Failure Intensity (1–100%)
              </label>
              <span className="font-mono text-[var(--acp-amber)]">{intensity}%</span>
            </div>
            <input
              id="chaos-intensity"
              type="range"
              min={1}
              max={100}
              value={intensity}
              onChange={(e) => setIntensity(Number(e.target.value))}
              className="w-full accent-[#F59E0B]"
            />
          </div>
        </div>

        <div>
          <label htmlFor="chaos-desc" className="block text-xs font-semibold text-[var(--acp-text-primary)] mb-1.5">
            Experiment Hypothesis / Description
          </label>
          <textarea
            id="chaos-desc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-xl border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] px-3 py-2 text-xs text-[var(--acp-text-primary)]"
          />
        </div>

        {formError && (
          <p role="alert" className="text-xs font-semibold text-[var(--acp-red)]">
            {formError}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <span className="text-[11px] font-mono text-[var(--acp-text-secondary)]">
            Guardrails: Auto-expiry enabled · Trust Ledger audited · Admin isolated
          </span>
          <button
            type="submit"
            disabled={launching}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-600 px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-950 hover:bg-amber-400 disabled:opacity-60 transition-colors"
          >
            <Flame className="h-4 w-4" />
            LAUNCH CHAOS EXPERIMENT
          </button>
        </div>
      </form>

      <AdminModal
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Confirm Simulated Chaos Launch"
        subtitle="Review target isolation & safety parameters before starting."
      >
        <div className="space-y-4 text-xs">
          <div className="rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-3 text-[var(--acp-amber)] flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              Runs in <strong>SIMULATION MODE</strong>: injects simulated telemetry &amp; incident events without terminating containers or blocking real customer checkout.
            </span>
          </div>

          <dl className="grid grid-cols-2 gap-2.5 rounded-xl border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] p-3">
            <div>
              <dt className="text-[var(--acp-text-secondary)]">Experiment</dt>
              <dd className="font-bold text-[var(--acp-text-primary)] mt-0.5">{name}</dd>
            </div>
            <div>
              <dt className="text-[var(--acp-text-secondary)]">Target Service</dt>
              <dd className="font-mono font-bold text-[var(--acp-cyan)] mt-0.5">{targetService}</dd>
            </div>
            <div>
              <dt className="text-[var(--acp-text-secondary)]">Failure Type</dt>
              <dd className="font-mono font-bold text-[var(--acp-text-primary)] mt-0.5">{failureType}</dd>
            </div>
            <div>
              <dt className="text-[var(--acp-text-secondary)]">Bounds &amp; Auto-Expiry</dt>
              <dd className="font-mono font-bold text-[var(--acp-amber)] mt-0.5">
                {latencyMs}ms · {intensity}% · {durationSeconds}s TTL
              </dd>
            </div>
          </dl>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setConfirmOpen(false)}>
              Cancel
            </Button>
            <Button type="button" size="sm" onClick={handleConfirmLaunch} loading={launching}>
              Confirm Launch
            </Button>
          </div>
        </div>
      </AdminModal>
    </>
  );
}
