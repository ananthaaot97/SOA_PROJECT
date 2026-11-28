import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Cpu,
  Database,
  Radio,
  RefreshCw,
  Route,
  Server,
  ShieldCheck,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { adminMonitoringApi } from '../api/adminMonitoringApi';
import { AdminLayout } from '../components/layout/AdminLayout';
import { HealthMetricCard } from '../components/HealthMetricCard';
import { ServiceMeshGraph } from '../components/ServiceMeshGraph';
import { ServiceInspector } from '../components/ServiceInspector';
import { ErrorState } from '../../components/common/ErrorState';
import { extractAdminError, formatDateTime } from '../utils/adminFormatters';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

const REFRESH_OPTIONS = [
  { label: '5s auto', value: 5000 },
  { label: '10s auto', value: 10000 },
  { label: '30s auto', value: 30000 },
  { label: 'Manual', value: 0 },
];

export function DigitalTwinPage() {
  useDocumentTitle('Digital Twin — Live Mesh Topology');
  const [topology, setTopology] = useState(null);
  const [selectedNode, setSelectedNode] = useState(null);
  const [refreshMs, setRefreshMs] = useState(10000);
  const [loading, setLoading] = useState(true);
  const [syncingDb, setSyncingDb] = useState(false);
  const [error, setError] = useState('');

  const fetchTopology = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    setError('');
    try {
      const data = await adminMonitoringApi.getTopology();
      setTopology(data);
      setSelectedNode((prev) => {
        if (!prev) {
          return (data.services || []).find((s) => s.serviceName === 'marketgrid-gateway') || null;
        }
        const updatedSvc = (data.services || []).find((s) => s.serviceName === prev.serviceName);
        if (updatedSvc) return updatedSvc;
        const updatedDb = (data.databases || []).find((d) => d.id === prev.serviceName || d.id === prev.id);
        if (updatedDb) {
          return {
            ...updatedDb,
            serviceName: updatedDb.id,
            displayName: updatedDb.dbName,
            nodeType: 'POSTGRESQL_DB',
            telemetrySource: updatedDb.probeType,
          };
        }
        return prev;
      });
    } catch (err) {
      setError(extractAdminError(err, 'Failed to synchronize Digital Twin mesh telemetry.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTopology(false);
  }, [fetchTopology]);

  useEffect(() => {
    if (!refreshMs) return undefined;
    const id = setInterval(() => {
      fetchTopology(true);
    }, refreshMs);
    return () => clearInterval(id);
  }, [refreshMs, fetchTopology]);

  const handleSyncDatastores = async () => {
    setSyncingDb(true);
    try {
      const data = await adminMonitoringApi.syncDatastores();
      setTopology(data);
      toast.success('Datastores and telemetry synchronized.');
    } catch (err) {
      toast.error(extractAdminError(err, 'Failed to synchronize datastores.'));
    } finally {
      setSyncingDb(false);
    }
  };

  const clusterHealth = topology?.clusterHealthPercent ?? 0;
  const gatewayStatus = topology?.gatewayStatus || 'UNKNOWN';
  const cbStatus = topology?.circuitBreakerStatus || 'CLOSED';
  const jvm = topology?.jvmMemory;

  return (
    <AdminLayout
      title="Digital Twin — Live Mesh Topology"
      subtitle="Real-time microservice health, Eureka discovery, API Gateway routing, and database mesh visualization."
      breadcrumbSection="MarketGrid 3.0 Suite"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Auto refresh interval"
            value={refreshMs}
            onChange={(e) => setRefreshMs(Number(e.target.value))}
            className="h-9 rounded-xl border border-[var(--acp-border)] bg-[var(--acp-bg-card)] px-2.5 text-xs font-mono text-[var(--acp-text-primary)]"
          >
            {REFRESH_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleSyncDatastores}
            disabled={syncingDb || loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--acp-border)] bg-[var(--acp-bg-card)] px-3 py-2 text-xs font-semibold text-[var(--acp-text-primary)] hover:border-[#22B8F0]/50 disabled:opacity-50"
          >
            <Database className={`h-3.5 w-3.5 text-[var(--acp-blue)] ${syncingDb ? 'animate-spin' : ''}`} />
            <span>Sync Datastores</span>
          </button>

          <button
            type="button"
            onClick={() => fetchTopology(false)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-3 py-2 text-xs font-bold text-white hover:opacity-95 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Sync Telemetry</span>
          </button>
        </div>
      }
    >
      {error ? (
        <ErrorState title="Digital Twin telemetry unreachable" message={error} onRetry={() => fetchTopology(false)} />
      ) : (
        <div className="space-y-6">
          {/* Cluster Live Banner */}
          <div className="rounded-2xl border border-[var(--acp-border)] bg-[var(--acp-bg-card)] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#22B8F0]/40 bg-[#22B8F0]/10 px-2.5 py-0.5 text-[11px] font-mono font-bold text-[var(--acp-cyan)]">
                <Radio className="h-3 w-3 animate-pulse" />
                LIVE TOPOLOGY
              </span>
              <span className="text-xs font-mono text-[var(--acp-text-primary)]">
                Cluster: <strong className="text-[var(--acp-cyan)]">{topology?.clusterName || 'marketgrid-prod-mesh-01'}</strong>
              </span>
            </div>
            <p className="text-[11px] font-mono text-[var(--acp-text-secondary)]">
              Last probe: {topology?.checkedAt ? formatDateTime(topology.checkedAt) : 'Syncing...'} · Real Eureka + Actuator probes (remote JVM/DB metrics clearly marked)
            </p>
          </div>

          {/* 6 Infrastructure Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
            <HealthMetricCard
              loading={loading && !topology}
              label="Cluster Health"
              value={`${clusterHealth}%`}
              sublabel="Eureka + Actuator UP ratio"
              icon={Activity}
              tone={clusterHealth >= 90 ? 'green' : clusterHealth >= 60 ? 'amber' : 'red'}
              tag="LIVE"
            />
            <HealthMetricCard
              loading={loading && !topology}
              label="Active Nodes"
              value={`${topology?.activeNodes ?? 0} / ${topology?.totalNodes ?? 0}`}
              sublabel="Registered services online"
              icon={Server}
              tone="cyan"
              tag="LIVE"
            />
            <HealthMetricCard
              loading={loading && !topology}
              label="Circuit Breaker"
              value={cbStatus}
              sublabel="Resilience4j productService"
              icon={ShieldCheck}
              tone={cbStatus.includes('OPEN') ? 'amber' : 'green'}
              tag={cbStatus.includes('SIM') ? 'SIM' : 'R4J'}
            />
            <HealthMetricCard
              loading={loading && !topology}
              label="Gateway Routes"
              value={topology?.activeGatewayRoutes ?? 5}
              sublabel="Users·Vendors·Prod·Order·Admin"
              icon={Route}
              tone="blue"
            />
            <HealthMetricCard
              loading={loading && !topology}
              label="JVM Memory"
              value={jvm ? `${jvm.usedMb} MB` : '—'}
              sublabel={jvm ? `${jvm.usagePercent}% of ${jvm.maxMb} MB (Admin)` : 'Loading'}
              icon={Cpu}
              tone="cyan"
              tag="LIVE"
            />
            <HealthMetricCard
              loading={loading && !topology}
              label="Gateway Status"
              value={gatewayStatus}
              sublabel="Edge ingress :8080"
              icon={Radio}
              tone={gatewayStatus === 'UP' ? 'green' : 'red'}
              tag="LIVE"
            />
          </div>

          {/* Interactive Service Mesh Graph + Node Inspector */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            <div className="xl:col-span-8">
              <ServiceMeshGraph
                services={topology?.services || []}
                databases={topology?.databases || []}
                edges={topology?.edges || []}
                selectedNodeId={selectedNode?.serviceName}
                onSelectNode={setSelectedNode}
              />
            </div>

            <div className="xl:col-span-4 xl:sticky xl:top-24">
              <ServiceInspector
                node={selectedNode}
                jvmMemory={jvm}
                onClose={() => setSelectedNode(null)}
              />
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
