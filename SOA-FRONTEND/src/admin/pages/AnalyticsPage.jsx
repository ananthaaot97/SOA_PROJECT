import { useCallback, useEffect, useState } from 'react';
import { Info, RefreshCw } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { adminAnalyticsApi } from '../api/adminAnalyticsApi';
import { AdminLayout } from '../components/layout/AdminLayout';
import { Button } from '../../components/common/Button';
import { ErrorState } from '../../components/common/ErrorState';
import { extractAdminError } from '../utils/adminFormatters';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useTheme } from '../../hooks/useTheme';

const LIGHT_PIE_COLORS = ['#2563EB', '#10B981', '#F59E0B', '#EF4444'];
const DARK_PIE_COLORS = ['#58A6FF', '#3FB950', '#D29922', '#F85149'];

export function AnalyticsPage() {
  useDocumentTitle('Catalog & Inventory Analytics');
  const { isDark } = useTheme();
  const pieColors = isDark ? DARK_PIE_COLORS : LIGHT_PIE_COLORS;
  const gridStroke = isDark ? '#1D2D45' : '#E2E8F0';
  const axisTickFill = isDark ? '#8B9BB4' : '#475569';
  const primaryBarColor = isDark ? '#22B8F0' : '#2563EB';
  const areaFillColor = isDark ? 'rgba(34, 184, 240, 0.18)' : '#DBEAFE';
  const secondaryBarColor = isDark ? '#3B82F6' : '#0F172A';
  const revenueLineColor = isDark ? '#2DD4A7' : '#10B981';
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
  const [range, setRange] = useState('30d');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminAnalyticsApi.getAnalytics(range);
      setData(res);
    } catch (err) {
      setError(extractAdminError(err, 'Unable to load analytics.'));
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  const legacy = data?.legacyCountsWithoutTimestamp || {};
  const hasLegacyWithoutDates =
    (legacy.users || 0) > 0 || (legacy.vendors || 0) > 0 || (legacy.orders || 0) > 0;

  return (
    <AdminLayout
      title="Analytics & Trends"
      subtitle="Real-time metrics computed directly from MarketGrid microservice records."
      actions={
        <div className="flex items-center gap-2">
          <select
            value={range}
            onChange={(e) => setRange(e.target.value)}
            aria-label="Date range filter"
            className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-navy-800 focus:border-electric-600 focus:outline-none"
          >
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="90d">Last 90 Days</option>
            <option value="all">All Time</option>
          </select>
          <Button variant="outline" size="sm" onClick={fetchAnalytics} loading={loading}>
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
        </div>
      }
    >
      {error ? (
        <ErrorState title="Analytics unavailable" message={error} onRetry={fetchAnalytics} />
      ) : loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-80 rounded-2xl border border-slate-200 bg-white animate-pulse" />
          ))}
        </div>
      ) : data ? (
        <div className="space-y-6">
          {hasLegacyWithoutDates && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 flex items-start gap-3 text-xs text-slate-600">
              <Info className="h-4 w-4 text-electric-600 shrink-0 mt-0.5" />
              <span>
                Some pre-migration records do not have a <code>createdAt</code> timestamp (Users:{' '}
                <strong>{legacy.users}</strong>, Vendors: <strong>{legacy.vendors}</strong>,
                Orders: <strong>{legacy.orders}</strong>) and are excluded from date-series charts
                rather than fabricated. Distribution charts below include all records.
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Order Volume Trend */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
              <h2 className="text-base font-bold text-navy-900">Order Volume Trend</h2>
              <p className="text-xs text-slate-500 mb-4">Daily placed orders ({range})</p>
              <div className="h-64">
                {(data.orderAndRevenueTrends || []).length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-400">
                    No timestamped orders found in the selected date range.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.orderAndRevenueTrends}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fill: axisTickFill }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: axisTickFill }} />
                      <Tooltip
                        contentStyle={tooltipStyle}
                        labelStyle={tooltipLabelStyle}
                        itemStyle={tooltipItemStyle}
                      />
                      <Area
                        type="monotone"
                        dataKey="orders"
                        stroke={primaryBarColor}
                        fill={areaFillColor}
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Revenue Trend */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
              <h2 className="text-base font-bold text-navy-900">Order Revenue Trend</h2>
              <p className="text-xs text-slate-500 mb-4">Verified order totals in INR ({range})</p>
              <div className="h-64">
                {(data.orderAndRevenueTrends || []).length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-400">
                    No timestamped revenue records in the selected date range.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data.orderAndRevenueTrends}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fill: axisTickFill }} />
                      <YAxis tick={{ fontSize: 11, fill: axisTickFill }} />
                      <Tooltip
                        contentStyle={tooltipStyle}
                        labelStyle={tooltipLabelStyle}
                        itemStyle={tooltipItemStyle}
                      />
                      <Line
                        type="monotone"
                        dataKey="revenue"
                        stroke={revenueLineColor}
                        strokeWidth={2.5}
                        dot={{ r: 3 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* User Registration Trend */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
              <h2 className="text-base font-bold text-navy-900">User Registrations</h2>
              <p className="text-xs text-slate-500 mb-4">New buyer &amp; vendor accounts by day</p>
              <div className="h-64">
                {(data.userRegistrationTrends || []).length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-400">
                    No timestamped user registrations in this range.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.userRegistrationTrends}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fill: axisTickFill }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: axisTickFill }} />
                      <Tooltip
                        contentStyle={tooltipStyle}
                        labelStyle={tooltipLabelStyle}
                        itemStyle={tooltipItemStyle}
                      />
                      <Bar dataKey="count" fill={primaryBarColor} radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Vendor Registration Trend */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
              <h2 className="text-base font-bold text-navy-900">Vendor Onboarding Trend</h2>
              <p className="text-xs text-slate-500 mb-4">Store profiles created by day</p>
              <div className="h-64">
                {(data.vendorRegistrationTrends || []).length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-400">
                    No timestamped vendor onboarding records in this range.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.vendorRegistrationTrends}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fill: axisTickFill }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: axisTickFill }} />
                      <Tooltip
                        contentStyle={tooltipStyle}
                        labelStyle={tooltipLabelStyle}
                        itemStyle={tooltipItemStyle}
                      />
                      <Bar dataKey="count" fill={secondaryBarColor} radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Vendor Approval Distribution */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
              <h2 className="text-base font-bold text-navy-900">Vendor Approval Statistics</h2>
              <p className="text-xs text-slate-500 mb-4">All vendors across approval states</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.vendorApprovalDistribution || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: axisTickFill }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: axisTickFill }} />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      labelStyle={tooltipLabelStyle}
                      itemStyle={tooltipItemStyle}
                    />
                    <Bar dataKey="value" fill={primaryBarColor} radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Product Inventory Health */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
              <h2 className="text-base font-bold text-navy-900">Product Inventory Overview</h2>
              <p className="text-xs text-slate-500 mb-4">
                Catalog stock distribution (In Stock, Low Stock, Out of Stock)
              </p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.inventoryHealth || []}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={88}
                      paddingAngle={3}
                    >
                      {(data.inventoryHealth || []).map((_, idx) => (
                        <Cell key={idx} fill={pieColors[idx % pieColors.length]} />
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
        </div>
      ) : null}
    </AdminLayout>
  );
}
