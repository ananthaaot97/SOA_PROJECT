import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  IndianRupee,
  Package,
  RefreshCw,
  ScrollText,
  Store,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { adminAnalyticsApi } from '../api/adminAnalyticsApi';
import { adminMonitoringApi } from '../api/adminMonitoringApi';
import { useAdminAuth } from '../context/AdminAuthContext';
import { AdminLayout } from '../components/layout/AdminLayout';
import { AdminStatCard } from '../components/common/AdminStatCard';
import { AdminStatusBadge } from '../components/common/AdminStatusBadge';
import { Button } from '../../components/common/Button';
import { ErrorState } from '../../components/common/ErrorState';
import { extractAdminError, formatAdminCurrency, formatDateTime } from '../utils/adminFormatters';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useTheme } from '../../hooks/useTheme';

const LIGHT_CHART_COLORS = ['#2563EB', '#10B981', '#F59E0B', '#EF4444'];
const DARK_CHART_COLORS = ['#58A6FF', '#3FB950', '#D29922', '#F85149'];

export function AdminDashboard() {
  useDocumentTitle('Command Matrix');
  const { admin } = useAdminAuth();
  const { isDark } = useTheme();
  const chartColors = isDark ? DARK_CHART_COLORS : LIGHT_CHART_COLORS;
  const gridStroke = isDark ? '#1D2D45' : '#E2E8F0';
  const axisTickFill = isDark ? '#8B9BB4' : '#475569';
  const tooltipStyle = isDark
    ? {
        backgroundColor: '#111E32',
        borderColor: '#1D2D45',
        color: '#E6EDF3',
        borderRadius: '10px',
        fontSize: '12px',
      }
    : { borderRadius: '10px', fontSize: '12px' };
  const tooltipLabelStyle = isDark ? { color: '#E6EDF3' } : undefined;
  const tooltipItemStyle = isDark ? { color: '#E6EDF3' } : undefined;

  const [overview, setOverview] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [ov, an, mon] = await Promise.all([
        adminAnalyticsApi.getOverview(),
        adminAnalyticsApi.getAnalytics('30d'),
        adminMonitoringApi.getServicesHealth().catch(() => null),
      ]);
      setOverview(ov);
      setAnalytics(an);
      setHealth(mon);
    } catch (err) {
      setError(extractAdminError(err, 'Failed to load admin overview.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const pendingVendors = overview?.pendingVendorApplications || [];
  const recentActivity = overview?.recentActivity || [];

  return (
    <AdminLayout
      title={`Welcome back${admin?.name ? `, ${admin.name}` : ''}`}
      subtitle="Platform-wide telemetry, vendor approval queue, and service health."
      actions={
        <Button variant="outline" size="sm" onClick={loadDashboard} loading={loading}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </Button>
      }
    >
      {error ? (
        <ErrorState title="Dashboard unavailable" message={error} onRetry={loadDashboard} />
      ) : (
        <div className="space-y-8">
          {/* Primary Metric Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <AdminStatCard
              loading={loading}
              label="Total Users"
              value={overview?.totalUsers ?? 0}
              helper={`${overview?.activeUsers ?? 0} active · ${overview?.suspendedUsers ?? 0} suspended`}
              icon={Users}
              tone="blue"
            />
            <AdminStatCard
              loading={loading}
              label="Active / Suspended"
              value={`${overview?.activeUsers ?? 0} / ${overview?.suspendedUsers ?? 0}`}
              helper={`${overview?.inactiveUsers ?? 0} inactive accounts`}
              icon={overview?.suspendedUsers > 0 ? UserX : UserCheck}
              tone={overview?.suspendedUsers > 0 ? 'amber' : 'emerald'}
            />
            <AdminStatCard
              loading={loading}
              label="Vendors (Pending)"
              value={`${overview?.totalVendors ?? 0} (${overview?.pendingVendors ?? 0})`}
              helper={`${overview?.approvedVendors ?? 0} approved · ${overview?.rejectedVendors ?? 0} rejected`}
              icon={Store}
              tone="amber"
            />
            <AdminStatCard
              loading={loading}
              label="Catalog Products"
              value={overview?.totalProducts ?? 0}
              helper={`${overview?.totalInventoryUnits ?? 0} total units`}
              icon={Package}
              tone="navy"
            />
            <AdminStatCard
              loading={loading}
              label="Total Orders"
              value={overview?.totalOrders ?? 0}
              helper="Verified order records"
              icon={ClipboardList}
              tone="blue"
            />
            <AdminStatCard
              loading={loading}
              label="Total Order Revenue"
              value={formatAdminCurrency(overview?.totalOrderRevenue ?? 0)}
              helper="Sum of verified order totals"
              icon={IndianRupee}
              tone="emerald"
            />
            <AdminStatCard
              loading={loading}
              label="Approved Vendors"
              value={overview?.approvedVendors ?? 0}
              helper={`${overview?.suspendedVendors ?? 0} suspended stores`}
              icon={CheckCircle2}
              tone="emerald"
            />
            <AdminStatCard
              loading={loading}
              label="Service Health"
              value={
                health ? `${health.upCount}/${health.totalServices} UP` : loading ? '—' : 'Unknown'
              }
              helper={
                health?.downCount > 0 ? `${health.downCount} service(s) down` : 'Eureka & Actuator'
              }
              icon={Activity}
              tone={health?.downCount > 0 ? 'rose' : 'emerald'}
            />
          </div>

          {/* Analytics Charts Row */}
          {!loading && analytics && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-base font-bold text-navy-900">Vendor Approval Breakdown</h2>
                    <p className="text-xs text-slate-500">Live counts by vendor status</p>
                  </div>
                  <Link
                    to="/admin/analytics"
                    className="text-xs font-semibold text-electric-600 hover:underline"
                  >
                    Full Analytics &rarr;
                  </Link>
                </div>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.vendorApprovalDistribution || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                      <XAxis dataKey="name" tick={{ fontSize: 12, fill: axisTickFill }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: axisTickFill }} />
                      <Tooltip
                        contentStyle={tooltipStyle}
                        labelStyle={tooltipLabelStyle}
                        itemStyle={tooltipItemStyle}
                      />
                      <Bar
                        dataKey="value"
                        radius={[8, 8, 0, 0]}
                        fill={isDark ? '#58A6FF' : '#2563EB'}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-base font-bold text-navy-900">User Account Distribution</h2>
                    <p className="text-xs text-slate-500">Active, suspended, and inactive users</p>
                  </div>
                  <Link
                    to="/admin/users"
                    className="text-xs font-semibold text-electric-600 hover:underline"
                  >
                    Manage Users &rarr;
                  </Link>
                </div>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={analytics.userStatusDistribution || []}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={55}
                        outerRadius={90}
                        paddingAngle={3}
                      >
                        {(analytics.userStatusDistribution || []).map((_, index) => (
                          <Cell
                            key={`cell-${index}`}
                            fill={chartColors[index % chartColors.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={tooltipStyle}
                        labelStyle={tooltipLabelStyle}
                        itemStyle={tooltipItemStyle}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}

          {/* Pending Approvals + Recent Audit Activity + Service Health */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Pending Vendor Approvals */}
            <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white shadow-card overflow-hidden">
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-amber-500" />
                  <h2 className="text-base font-bold text-navy-900">Pending Vendor Approvals</h2>
                </div>
                <Link
                  to="/admin/vendor-approvals"
                  className="text-xs font-semibold text-electric-600 hover:text-electric-700 inline-flex items-center gap-1"
                >
                  Review queue <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              {pendingVendors.length === 0 ? (
                <div className="px-6 py-10 text-center text-sm text-slate-500">
                  All vendor applications have been reviewed.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {pendingVendors.slice(0, 5).map((v) => (
                    <div
                      key={v.id}
                      className="px-6 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-navy-900 truncate">{v.name}</p>
                        <p className="text-xs text-slate-500 truncate">{v.email}</p>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <AdminStatusBadge status={v.status} showDot />
                        <Link
                          to={`/admin/vendors/${v.id}`}
                          className="text-xs font-semibold text-electric-600 hover:underline"
                        >
                          Inspect
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Audit Logs */}
            <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white shadow-card overflow-hidden">
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <ScrollText className="h-4 w-4 text-electric-600" />
                  <h2 className="text-base font-bold text-navy-900">Recent Admin Activity</h2>
                </div>
                <Link
                  to="/admin/audit-logs"
                  className="text-xs font-semibold text-electric-600 hover:text-electric-700 inline-flex items-center gap-1"
                >
                  Full Audit Log <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              {recentActivity.length === 0 ? (
                <div className="px-6 py-10 text-center text-sm text-slate-500">
                  No administrative audit events recorded yet.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {recentActivity.slice(0, 5).map((log) => (
                    <div key={log.id} className="px-6 py-3.5 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-navy-800">{log.action}</span>
                        <span className="text-[11px] text-slate-400">
                          {formatDateTime(log.timestamp)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 truncate">{log.description}</p>
                      <p className="text-[11px] text-slate-400">By {log.adminEmail}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Service Health Bar */}
            {health?.services && (
              <div className="lg:col-span-12 rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-base font-bold text-navy-900">Microservice Health Snapshot</h2>
                    <p className="text-xs text-slate-500">
                      Last probed {formatDateTime(health.checkedAt)}
                    </p>
                  </div>
                  <Link
                    to="/admin/monitoring"
                    className="text-xs font-semibold text-electric-600 hover:underline"
                  >
                    Open Monitoring &rarr;
                  </Link>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {health.services.map((svc) => (
                    <div
                      key={svc.serviceName}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-navy-900 truncate">
                          {svc.displayName}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">{svc.serviceName}</p>
                      </div>
                      <AdminStatusBadge status={svc.status} showDot />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
