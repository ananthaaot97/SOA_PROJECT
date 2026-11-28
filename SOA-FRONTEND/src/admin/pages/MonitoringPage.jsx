import { useCallback, useEffect, useState } from 'react';
import { Database, RefreshCw, Server } from 'lucide-react';
import { adminMonitoringApi } from '../api/adminMonitoringApi';
import { AdminLayout } from '../components/layout/AdminLayout';
import { AdminStatCard } from '../components/common/AdminStatCard';
import { AdminStatusBadge } from '../components/common/AdminStatusBadge';
import { Button } from '../../components/common/Button';
import { ErrorState } from '../../components/common/ErrorState';
import { extractAdminError, formatDateTime } from '../utils/adminFormatters';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export function MonitoringPage() {
  useDocumentTitle('Platform Monitoring');
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchHealth = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminMonitoringApi.getServicesHealth();
      setHealth(res);
    } catch (err) {
      setError(extractAdminError(err, 'Failed to probe microservice health.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchHealth();
  }, [fetchHealth]);

  const services = health?.services || [];
  const adminDb = health?.adminDatabase;

  return (
    <AdminLayout
      title="Platform Monitoring"
      subtitle="Live Eureka discovery & Spring Boot Actuator health probes across all MarketGrid services."
      actions={
        <Button variant="primary" size="sm" onClick={fetchHealth} loading={loading}>
          <RefreshCw className="h-3.5 w-3.5" />
          Probe Services
        </Button>
      }
    >
      {error ? (
        <ErrorState title="Monitoring unavailable" message={error} onRetry={fetchHealth} />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <AdminStatCard
              loading={loading}
              label="Total Services Monitored"
              value={health?.totalServices ?? 0}
              helper="Eureka + 6 Spring Boot services"
              icon={Server}
              tone="blue"
            />
            <AdminStatCard
              loading={loading}
              label="Healthy (UP)"
              value={health?.upCount ?? 0}
              helper={health?.checkedAt ? `Checked ${formatDateTime(health.checkedAt)}` : ''}
              icon={Server}
              tone="emerald"
            />
            <AdminStatCard
              loading={loading}
              label="Admin Database"
              value={adminDb?.status || 'UNKNOWN'}
              helper={adminDb?.name || 'PostgreSQL'}
              icon={Database}
              tone={adminDb?.status === 'UP' ? 'emerald' : 'rose'}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {loading
              ? [1, 2, 3, 4, 5, 6].map((i) => (
                  <div
                    key={i}
                    className="h-36 rounded-2xl border border-slate-200 bg-white animate-pulse"
                  />
                ))
              : services.map((svc) => (
                  <div
                    key={svc.serviceName}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="text-base font-bold text-navy-900">{svc.displayName}</h2>
                        <p className="text-xs font-mono text-slate-500">{svc.serviceName}</p>
                      </div>
                      <AdminStatusBadge status={svc.status} showDot />
                    </div>

                    <div className="text-xs text-slate-600 space-y-1 border-t border-slate-100 pt-3">
                      <p>
                        Registered instances:{' '}
                        <strong className="text-navy-900">{svc.instances ?? 0}</strong>
                      </p>
                      <p>
                        Last check:{' '}
                        <span className="text-slate-500">{formatDateTime(svc.lastChecked)}</span>
                      </p>
                      {svc.details && <p className="text-emerald-700 font-medium">{svc.details}</p>}
                      {svc.error && <p className="text-rose-600 font-medium">{svc.error}</p>}
                    </div>
                  </div>
                ))}
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
