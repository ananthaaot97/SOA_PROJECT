import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Cpu, RefreshCw, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { resilienceApi } from '../api/resilienceApi';
import { AdminLayout } from '../components/layout/AdminLayout';
import { CircuitBreakerPanel } from '../components/CircuitBreakerPanel';
import { IncidentDiagnostics } from '../components/IncidentDiagnostics';
import { MitigationPanel } from '../components/MitigationPanel';
import { ResilienceActionTable } from '../components/ResilienceActionTable';
import { AdminModal } from '../components/common/AdminModal';
import { Button } from '../../components/common/Button';
import { ErrorState } from '../../components/common/ErrorState';
import { extractAdminError, formatDateTime } from '../utils/adminFormatters';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

const MODES = [
  {
    key: 'OBSERVE',
    label: 'OBSERVE',
    summary: 'Monitor services, detect issues, and generate diagnostics without executing recovery actions.',
  },
  {
    key: 'RECOMMEND',
    label: 'RECOMMEND',
    summary: 'Detect issues, generate recommended mitigations, and require Admin confirmation to execute.',
  },
  {
    key: 'APPROVED_AUTO',
    label: 'APPROVED AUTO',
    summary: 'Permit predefined safe recovery actions on authorized targets with full Trust Ledger auditing.',
  },
];

export function ResilienceAutopilotPage() {
  useDocumentTitle('Resilience Autopilot — MarketGrid 3.0');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pendingMode, setPendingMode] = useState(null);
  const [changingMode, setChangingMode] = useState(false);
  const [busyAction, setBusyAction] = useState('');
  const [busyIncidentId, setBusyIncidentId] = useState('');

  const fetchDashboard = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    setError('');
    try {
      const res = await resilienceApi.getDashboard();
      setData(res);
    } catch (err) {
      setError(extractAdminError(err, 'Unable to load Resilience Autopilot telemetry.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard(false);
  }, [fetchDashboard]);

  const handleConfirmModeChange = async () => {
    if (!pendingMode) return;
    setChangingMode(true);
    try {
      await resilienceApi.updateMode(pendingMode);
      toast.success(`Autopilot mode switched to ${pendingMode}.`);
      setPendingMode(null);
      await fetchDashboard(true);
    } catch (err) {
      toast.error(extractAdminError(err, 'Failed to change operating mode.'));
    } finally {
      setChangingMode(false);
    }
  };

  const handleToggleFallbackCache = async (engaged) => {
    setBusyAction('FALLBACK_CACHE');
    try {
      const act = await resilienceApi.toggleFallbackCache(engaged, 'marketgrid-product');
      toast.success(act.result || 'Fallback cache action recorded.');
      await fetchDashboard(true);
    } catch (err) {
      toast.error(extractAdminError(err, 'Fallback cache action failed.'));
    } finally {
      setBusyAction('');
    }
  };

  const handleResetBreaker = async (breakerName) => {
    setBusyAction('CIRCUIT_BREAKER_RESET');
    try {
      const act = await resilienceApi.resetCircuitBreaker(breakerName);
      toast.success(act.result || 'Circuit breaker reset recorded.');
      await fetchDashboard(true);
    } catch (err) {
      toast.error(extractAdminError(err, 'Failed to reset circuit breaker.'));
    } finally {
      setBusyAction('');
    }
  };

  const handleToggleShedding = async (enabled) => {
    setBusyAction('TRAFFIC_SHEDDING');
    try {
      const act = await resilienceApi.toggleTrafficShedding(enabled);
      toast.success(act.result || 'Traffic shedding state updated.');
      await fetchDashboard(true);
    } catch (err) {
      toast.error(extractAdminError(err, 'Failed to update traffic shedding.'));
    } finally {
      setBusyAction('');
    }
  };

  const handleMitigateIncident = async (incidentId) => {
    setBusyIncidentId(incidentId);
    try {
      await resilienceApi.mitigateIncident(incidentId);
      toast.success(`Incident ${incidentId} mitigated and logged to Trust Ledger.`);
      await fetchDashboard(true);
    } catch (err) {
      toast.error(extractAdminError(err, 'Failed to mitigate incident.'));
    } finally {
      setBusyIncidentId('');
    }
  };

  const operatingMode = data?.operatingMode || 'RECOMMEND';
  const healthIndex = data?.healthIndexPercent ?? 100;

  return (
    <AdminLayout
      title="Resilience Autopilot"
      subtitle="Rule-based diagnostics, Resilience4j circuit breaker governance, and audited recovery controls."
      breadcrumbSection="MarketGrid 3.0 Suite"
      actions={
        <button
          type="button"
          onClick={() => fetchDashboard(false)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-3 py-2 text-xs font-bold text-white"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Sync Autopilot</span>
        </button>
      }
    >
      {error ? (
        <ErrorState title="Resilience Autopilot unavailable" message={error} onRetry={() => fetchDashboard(false)} />
      ) : (
        <div className="space-y-6">
          {/* Top Health Index + Operating Mode Pipeline */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 rounded-2xl border border-[var(--acp-border)] bg-[var(--acp-bg-card)] p-5 flex flex-col justify-between space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2DD4A7]/40 bg-[#2DD4A7]/10 px-2.5 py-0.5 text-[10px] font-mono font-bold text-[var(--acp-green)]">
                  <Cpu className="h-3 w-3" />
                  {data?.diagnosticsEngine || 'RULE-BASED DIAGNOSTICS'}
                </span>
                <span className="text-[11px] font-mono text-[var(--acp-text-secondary)]">
                  {data?.lastUpdated ? `Updated ${formatDateTime(data.lastUpdated)}` : ''}
                </span>
              </div>

              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-[var(--acp-text-secondary)]">
                  Autopilot Health Index
                </p>
                <div className="mt-1 flex items-baseline gap-3">
                  <span
                    className={`text-4xl font-extrabold font-mono tabular-nums ${
                      healthIndex >= 90
                        ? 'text-[var(--acp-green)]'
                        : healthIndex >= 65
                          ? 'text-[var(--acp-amber)]'
                          : 'text-[var(--acp-red)]'
                    }`}
                  >
                    {healthIndex}%
                  </span>
                  <span className="rounded-lg border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] px-2.5 py-1 text-[11px] font-mono font-bold text-[var(--acp-cyan)]">
                    {data?.systemStatus || 'RESILIENT'}
                  </span>
                </div>
                <p className="mt-2 text-xs text-[var(--acp-text-secondary)]">
                  Derived from {data?.probedServicesSummary?.up ?? 0}/
                  {data?.probedServicesSummary?.total ?? 0} live Eureka nodes and active chaos envelopes.
                </p>
              </div>

              <div className="rounded-xl border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] px-3 py-2 text-[11px] font-mono text-[var(--acp-text-secondary)] flex items-center justify-between">
                <span>Automation:</span>
                <strong className="text-[var(--acp-text-primary)]">{data?.automationStatus || operatingMode}</strong>
              </div>
            </div>

            {/* Mode Selector & Workflow Pipeline */}
            <div className="lg:col-span-7 rounded-2xl border border-[var(--acp-border)] bg-[var(--acp-bg-card)] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-extrabold text-[var(--acp-text-primary)] flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-[var(--acp-cyan)]" />
                    Autopilot Operating Mode Pipeline
                  </h2>
                  <p className="text-xs text-[var(--acp-text-secondary)]">
                    Mode changes are audited and cryptographically chained to the Trust Ledger.
                  </p>
                </div>
                <span className="text-xs font-mono font-bold text-[var(--acp-cyan)]">
                  Current: {operatingMode}
                </span>
              </div>

              {/* Stage Pipeline */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-stretch">
                {MODES.map((m, idx) => {
                  const active = operatingMode === m.key;
                  return (
                    <div key={m.key} className="flex items-stretch gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (!active) setPendingMode(m.key);
                        }}
                        className={`flex-1 text-left rounded-xl border p-3.5 transition-all ${
                          active
                            ? 'border-[#22B8F0] bg-[var(--acp-bg-elevated)] shadow-[0_0_16px_rgba(34,184,240,0.18)]'
                            : 'border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] hover:border-[#22B8F0]/40'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-extrabold font-mono text-[var(--acp-text-primary)]">
                            {m.label}
                          </span>
                          {active && (
                            <span className="h-2 w-2 rounded-full bg-[#22B8F0] shadow-[0_0_8px_#22B8F0]" />
                          )}
                        </div>
                        <p className="mt-1.5 text-[11px] text-[var(--acp-text-secondary)] leading-relaxed">
                          {m.summary}
                        </p>
                      </button>
                      {idx < MODES.length - 1 && (
                        <div className="hidden sm:flex items-center text-[var(--acp-text-secondary)]">
                          <ArrowRight className="h-4 w-4 shrink-0" />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Recovery Mechanism Controls */}
          <CircuitBreakerPanel
            controls={data?.controls}
            operatingMode={operatingMode}
            busyAction={busyAction}
            onToggleFallbackCache={handleToggleFallbackCache}
            onResetCircuitBreaker={handleResetBreaker}
            onToggleTrafficShedding={handleToggleShedding}
          />

          {/* Diagnostics + Rule-Based Mitigation Panels */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
            <IncidentDiagnostics
              activeIncidents={data?.activeIncidents || []}
              operatingMode={operatingMode}
              busyIncidentId={busyIncidentId}
              onMitigate={handleMitigateIncident}
            />
            <MitigationPanel
              diagnosticsEngine={data?.diagnosticsEngine || 'RULE-BASED DIAGNOSTICS'}
              recommendations={data?.ruleBasedMitigations || []}
            />
          </div>

          {/* Audit Table */}
          <ResilienceActionTable
            actions={data?.actionHistory || []}
            loading={loading && !data}
          />
        </div>
      )}

      <AdminModal
        isOpen={Boolean(pendingMode)}
        onClose={() => setPendingMode(null)}
        title={`Switch Operating Mode to ${pendingMode}`}
        subtitle="Requires Admin confirmation and appends AUTOPILOT_MODE_CHANGED to the Trust Ledger."
      >
        <div className="space-y-4 text-xs">
          <p className="text-[var(--acp-text-primary)]">
            {MODES.find((m) => m.key === pendingMode)?.summary}
          </p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setPendingMode(null)}>
              Cancel
            </Button>
            <Button type="button" size="sm" onClick={handleConfirmModeChange} loading={changingMode}>
              Confirm Mode Switch
            </Button>
          </div>
        </div>
      </AdminModal>
    </AdminLayout>
  );
}
