import { useCallback, useEffect, useState } from 'react';
import { Flame, RefreshCw, ShieldAlert } from 'lucide-react';
import toast from 'react-hot-toast';
import { chaosApi } from '../api/chaosApi';
import { AdminLayout } from '../components/layout/AdminLayout';
import { ChaosExperimentForm } from '../components/ChaosExperimentForm';
import { ActiveExperimentPanel } from '../components/ActiveExperimentPanel';
import { AdminTable } from '../components/common/AdminTable';
import { AdminStatusBadge } from '../components/common/AdminStatusBadge';
import { ErrorState } from '../../components/common/ErrorState';
import { extractAdminError, formatDateTime } from '../utils/adminFormatters';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export function ChaosLabPage() {
  useDocumentTitle('Chaos Lab — Safe Resilience Testing');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [launching, setLaunching] = useState(false);
  const [stoppingId, setStoppingId] = useState('');
  const [error, setError] = useState('');

  const fetchOverview = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    setError('');
    try {
      const res = await chaosApi.getExperiments();
      setData(res);
    } catch (err) {
      setError(extractAdminError(err, 'Unable to load Chaos Lab overview.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOverview(false);
  }, [fetchOverview]);

  const handleLaunch = async (payload) => {
    setLaunching(true);
    try {
      const launched = await chaosApi.launchExperiment(payload);
      toast.success(`Launched simulation ${launched.experimentId} on ${launched.targetService}`);
      await fetchOverview(true);
    } catch (err) {
      toast.error(extractAdminError(err, 'Failed to launch chaos experiment.'));
    } finally {
      setLaunching(false);
    }
  };

  const handleStop = async (experimentId) => {
    setStoppingId(experimentId);
    try {
      await chaosApi.stopExperiment(experimentId);
      toast.success(`Stopped chaos experiment ${experimentId} cleanly.`);
      await fetchOverview(true);
    } catch (err) {
      toast.error(extractAdminError(err, 'Failed to stop chaos experiment.'));
    } finally {
      setStoppingId('');
    }
  };

  const historyColumns = [
    {
      key: 'experimentId',
      label: 'Experiment ID',
      render: (r) => <span className="font-mono text-xs text-[var(--acp-cyan)]">{r.experimentId}</span>,
    },
    {
      key: 'name',
      label: 'Name',
      render: (r) => <span className="font-semibold text-[var(--acp-text-primary)]">{r.name}</span>,
    },
    {
      key: 'targetService',
      label: 'Target',
      render: (r) => <span className="font-mono text-xs text-[var(--acp-text-primary)]">{r.targetService}</span>,
    },
    {
      key: 'failureType',
      label: 'Failure Type',
      render: (r) => <span className="font-mono text-xs text-[var(--acp-text-secondary)]">{r.failureType}</span>,
    },
    {
      key: 'config',
      label: 'Intensity / TTL',
      render: (r) => (
        <span className="font-mono text-xs text-[var(--acp-amber)]">
          {r.failureIntensityPercent}% · {r.latencyMs}ms · {r.durationSeconds}s
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (r) => <AdminStatusBadge status={r.status} showDot />,
    },
    {
      key: 'cleanupStatus',
      label: 'Cleanup',
      render: (r) => <span className="font-mono text-xs text-[var(--acp-green)]">{r.cleanupStatus}</span>,
    },
    {
      key: 'startTime',
      label: 'Started At',
      render: (r) => <span className="text-xs text-[var(--acp-text-secondary)]">{formatDateTime(r.startTime)}</span>,
    },
  ];

  return (
    <AdminLayout
      title="Chaos Lab"
      subtitle="Controlled resilience experiments to verify Resilience4j circuit breakers, diagnostics, and Trust Ledger auditing."
      breadcrumbSection="MarketGrid 3.0 Suite"
      actions={
        <button
          type="button"
          onClick={() => fetchOverview(false)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--acp-border)] bg-[var(--acp-bg-card)] px-3 py-2 text-xs font-semibold text-[var(--acp-text-primary)] hover:border-[#22B8F0]/50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Lab</span>
        </button>
      }
    >
      {error ? (
        <ErrorState title="Chaos Lab unavailable" message={error} onRetry={() => fetchOverview(false)} />
      ) : (
        <div className="space-y-6">
          {/* Simulation Mode Disclosure */}
          <div className="rounded-2xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-4 py-3 flex items-start gap-3 text-xs text-[var(--acp-text-primary)]">
            <ShieldAlert className="h-4 w-4 text-[var(--acp-amber)] shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-[var(--acp-amber)] uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                <Flame className="h-3.5 w-3.5" /> SIMULATION MODE ACTIVE
              </p>
              <p className="mt-0.5 text-[var(--acp-text-primary)]">
                {data?.simulationNotice ||
                  'All experiments run safely inside the Control Plane simulation sandbox without disrupting live customer transactions.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            <div className="xl:col-span-7">
              <ChaosExperimentForm
                allowedTargets={data?.allowedTargets || []}
                allowedFailureTypes={data?.allowedFailureTypes || []}
                safetyLimits={data?.safetyLimits || {}}
                onLaunch={handleLaunch}
                launching={launching}
              />
            </div>

            <div className="xl:col-span-5">
              <ActiveExperimentPanel
                activeExperiments={data?.activeExperiments || []}
                onStop={handleStop}
                stoppingId={stoppingId}
                onExpireSync={() => fetchOverview(true)}
              />
            </div>
          </div>

          {/* Experiment History */}
          <div className="rounded-2xl border border-[var(--acp-border)] bg-[var(--acp-bg-card)] overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--acp-border)] flex items-center justify-between">
              <div>
                <h2 className="text-sm font-extrabold text-[var(--acp-text-primary)]">Chaos Experiment History</h2>
                <p className="text-xs text-[var(--acp-text-secondary)]">
                  Persistent audit trail of launched, stopped, and auto-expired simulation runs
                </p>
              </div>
              <span className="text-xs font-mono text-[var(--acp-text-secondary)]">
                {(data?.history || []).length} run(s)
              </span>
            </div>
            <AdminTable
              columns={historyColumns}
              rows={data?.history || []}
              rowKey={(r) => r.experimentId}
              loading={loading && !data}
              emptyMessage="No chaos experiments recorded yet."
            />
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
