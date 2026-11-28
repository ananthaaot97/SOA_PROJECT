import { useState } from 'react';
import { AlertTriangle, DatabaseZap, RotateCcw, ShieldOff } from 'lucide-react';
import { AdminModal } from './common/AdminModal';
import { Button } from '../../components/common/Button';
import { formatDateTime } from '../utils/adminFormatters';

export function CircuitBreakerPanel({
  controls,
  operatingMode,
  busyAction,
  onToggleFallbackCache,
  onResetCircuitBreaker,
  onToggleTrafficShedding,
}) {
  const [confirmModal, setConfirmModal] = useState(null);
  const observeBlocked = operatingMode === 'OBSERVE';

  const fallback = controls?.fallbackCache || {};
  const cb = controls?.circuitBreaker || {};
  const traffic = controls?.trafficShedding || {};

  const cbState = (cb.state || 'CLOSED').toUpperCase();
  const cbTone =
    cbState === 'CLOSED'
      ? 'text-[var(--acp-green)] border-[#2DD4A7]/35 bg-[#2DD4A7]/10'
      : cbState === 'HALF_OPEN'
        ? 'text-[var(--acp-amber)] border-[#F59E0B]/35 bg-[#F59E0B]/10'
        : 'text-[var(--acp-red)] border-[#EF4444]/35 bg-[#EF4444]/10';

  const handleConfirm = async () => {
    const action = confirmModal;
    setConfirmModal(null);
    if (action === 'RESET_CB') {
      await onResetCircuitBreaker(cb.name || 'productService');
    } else if (action === 'SHED_TRAFFIC') {
      await onToggleTrafficShedding(!traffic.enabled);
    }
  };

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* 1. Engage Fallback Cache */}
        <div className="rounded-2xl border border-[var(--acp-border)] bg-[var(--acp-bg-card)] p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#22B8F0]/30 bg-[#22B8F0]/10 text-[var(--acp-cyan)]">
                  <DatabaseZap className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[var(--acp-text-primary)]">Engage Fallback Cache</h3>
                  <span className="inline-block rounded border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-1.5 py-0.2 text-[9px] font-mono font-bold text-[var(--acp-amber)]">
                    SIMULATED
                  </span>
                </div>
              </div>
              <span
                className={`rounded-full border px-2 py-0.5 text-[10px] font-mono font-bold ${
                  fallback.engaged
                    ? 'text-[var(--acp-green)] border-[#2DD4A7]/35 bg-[#2DD4A7]/10'
                    : 'text-[var(--acp-text-secondary)] border-[var(--acp-border)] bg-[var(--acp-bg-elevated)]'
                }`}
              >
                {fallback.engaged ? 'ENGAGED' : 'STANDBY'}
              </span>
            </div>

            <p className="text-xs text-[var(--acp-text-secondary)]">
              Simulates serving stale-while-revalidate product catalog snapshots when upstream inventory latency spikes.
            </p>

            <div className="rounded-xl border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] p-2.5 text-[11px] font-mono space-y-1">
              <p className="text-[var(--acp-text-secondary)]">
                Target: <span className="text-[var(--acp-cyan)]">{fallback.targetService || 'marketgrid-product'}</span>
              </p>
              <p className="text-[var(--acp-text-secondary)]">
                Last exec: <span className="text-[var(--acp-text-primary)]">{fallback.lastExecutionTime ? formatDateTime(fallback.lastExecutionTime) : 'Never'}</span>
              </p>
              <p className="text-[var(--acp-text-secondary)] truncate" title={fallback.lastResult}>
                Result: <span className="text-[var(--acp-text-primary)]">{fallback.lastResult || 'Standby'}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={observeBlocked || busyAction === 'FALLBACK_CACHE'}
            onClick={() => onToggleFallbackCache(!fallback.engaged)}
            className={`w-full rounded-xl px-3 py-2 text-xs font-bold transition-colors disabled:opacity-50 ${
              fallback.engaged
                ? 'border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] text-[var(--acp-text-primary)] hover:border-[#22B8F0]/50'
                : 'bg-sky-600 hover:bg-sky-700 text-white hover:bg-cyan-300'
            }`}
          >
            {observeBlocked
              ? 'Locked in OBSERVE Mode'
              : busyAction === 'FALLBACK_CACHE'
                ? 'Applying...'
                : fallback.engaged
                  ? 'Disengage Fallback Cache (Sim)'
                  : 'Engage Fallback Cache (Sim)'}
          </button>
        </div>

        {/* 2. Reset Circuit Breaker */}
        <div className="rounded-2xl border border-[var(--acp-border)] bg-[var(--acp-bg-card)] p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#2DD4A7]/30 bg-[#2DD4A7]/10 text-[var(--acp-green)]">
                  <RotateCcw className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[var(--acp-text-primary)]">Reset Circuit Breaker</h3>
                  <span className="inline-block rounded border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-1.5 py-0.2 text-[9px] font-mono font-bold text-[var(--acp-amber)]">
                    SIMULATED (R4J CONFIG)
                  </span>
                </div>
              </div>
              <span className={`rounded-full border px-2 py-0.5 text-[10px] font-mono font-bold ${cbTone}`}>
                {cbState}
              </span>
            </div>

            <p className="text-xs text-[var(--acp-text-secondary)] font-mono">
              {cb.name || 'productService'}
            </p>

            <div className="rounded-xl border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] p-2.5 text-[11px] font-mono space-y-1">
              <p className="text-[var(--acp-text-secondary)]">
                Failure Rate: <span className="text-[var(--acp-amber)]">{cb.failureRatePercent ?? 0}%</span> / Threshold{' '}
                <span className="text-[var(--acp-text-primary)]">{cb.failureRateThresholdPercent ?? 50}%</span>
              </p>
              <p className="text-[var(--acp-text-secondary)]">
                Sliding Window: <span className="text-[var(--acp-text-primary)]">{cb.slidingWindowSize ?? 10} calls</span> · Resets:{' '}
                <span className="text-[var(--acp-cyan)]">{cb.resetCount ?? 0}</span>
              </p>
              <p className="text-[var(--acp-text-secondary)]">
                Transition: <span className="text-[var(--acp-text-primary)]">{cb.lastTransitionAt ? formatDateTime(cb.lastTransitionAt) : '—'}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={observeBlocked || busyAction === 'CIRCUIT_BREAKER_RESET'}
            onClick={() => setConfirmModal('RESET_CB')}
            className="w-full rounded-xl border border-[#2DD4A7]/40 bg-[#2DD4A7]/15 px-3 py-2 text-xs font-bold text-[var(--acp-green)] hover:bg-[#2DD4A7]/25 disabled:opacity-50 transition-colors"
          >
            {observeBlocked
              ? 'Locked in OBSERVE Mode'
              : busyAction === 'CIRCUIT_BREAKER_RESET'
                ? 'Resetting...'
                : 'Reset Circuit Breaker (Sim)'}
          </button>
        </div>

        {/* 3. Shed Ingress Traffic */}
        <div className="rounded-2xl border border-[var(--acp-border)] bg-[var(--acp-bg-card)] p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#F59E0B]/30 bg-[#F59E0B]/10 text-[var(--acp-amber)]">
                  <ShieldOff className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[var(--acp-text-primary)]">Shed Ingress Traffic</h3>
                  <span className="inline-block rounded border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-1.5 py-0.2 text-[9px] font-mono font-bold text-[var(--acp-amber)]">
                    SIMULATED
                  </span>
                </div>
              </div>
              <span
                className={`rounded-full border px-2 py-0.5 text-[10px] font-mono font-bold ${
                  traffic.enabled
                    ? 'text-[var(--acp-amber)] border-[#F59E0B]/35 bg-[#F59E0B]/10'
                    : 'text-[var(--acp-green)] border-[#2DD4A7]/35 bg-[#2DD4A7]/10'
                }`}
              >
                {traffic.enabled ? 'SHEDDING' : 'NORMAL'}
              </span>
            </div>

            <p className="text-xs text-[var(--acp-text-secondary)]">
              Simulated controlled gateway rate-shedding for non-critical reads while preserving Admin &amp; active checkout routes.
            </p>

            <div className="rounded-xl border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] p-2.5 text-[11px] font-mono space-y-1">
              <p className="text-[var(--acp-text-secondary)]">
                Gateway: <span className="text-[var(--acp-cyan)]">{traffic.targetService || 'marketgrid-gateway'}</span>
              </p>
              <p className="text-[var(--acp-text-secondary)]">
                State: <span className="text-[var(--acp-text-primary)]">{traffic.gatewayTrafficState || 'NORMAL_INGRESS'}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={observeBlocked || busyAction === 'TRAFFIC_SHEDDING'}
            onClick={() => setConfirmModal('SHED_TRAFFIC')}
            className={`w-full rounded-xl px-3 py-2 text-xs font-bold transition-colors disabled:opacity-50 ${
              traffic.enabled
                ? 'border border-[#2DD4A7]/40 bg-[#2DD4A7]/15 text-[var(--acp-green)] hover:bg-[#2DD4A7]/25'
                : 'border border-[#F59E0B]/40 bg-[#F59E0B]/15 text-[var(--acp-amber)] hover:bg-[#F59E0B]/25'
            }`}
          >
            {observeBlocked
              ? 'Locked in OBSERVE Mode'
              : busyAction === 'TRAFFIC_SHEDDING'
                ? 'Updating...'
                : traffic.enabled
                  ? 'Restore Normal Ingress (Sim)'
                  : 'Enable Controlled Shedding (Sim)'}
          </button>
        </div>
      </div>

      <AdminModal
        isOpen={Boolean(confirmModal)}
        onClose={() => setConfirmModal(null)}
        title={
          confirmModal === 'RESET_CB'
            ? 'Confirm Circuit Breaker Reset'
            : traffic.enabled
              ? 'Restore Normal Gateway Ingress'
              : 'Confirm Controlled Traffic Shedding'
        }
        subtitle="Audited Resilience Autopilot control action (Simulation Mode)"
      >
        <div className="space-y-4 text-xs">
          <div className="rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-3 text-[var(--acp-amber)] flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              {confirmModal === 'RESET_CB'
                ? 'Resets the simulated Resilience4j productService circuit breaker state back to CLOSED and records an immutable SHA-256 Trust Ledger entry.'
                : traffic.enabled
                  ? 'Restores simulated gateway ingress traffic to NORMAL_INGRESS.'
                  : 'Enables simulated 20% non-critical read load shedding at API Gateway while keeping Buyer checkout and Admin paths protected.'}
            </span>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setConfirmModal(null)}>
              Cancel
            </Button>
            <Button type="button" size="sm" onClick={handleConfirm}>
              Confirm Action
            </Button>
          </div>
        </div>
      </AdminModal>
    </>
  );
}
