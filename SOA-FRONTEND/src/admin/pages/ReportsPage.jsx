import { useCallback, useEffect, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { adminAnalyticsApi } from '../api/adminAnalyticsApi';
import { AdminLayout } from '../components/layout/AdminLayout';
import { AdminTable } from '../components/common/AdminTable';
import { AdminStatusBadge } from '../components/common/AdminStatusBadge';
import { Button } from '../../components/common/Button';
import { ErrorState } from '../../components/common/ErrorState';
import {
  exportToCsv,
  extractAdminError,
  formatAdminCurrency,
  formatDateOnly,
} from '../utils/adminFormatters';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export function ReportsPage() {
  useDocumentTitle('Reports & CSV Export');
  const [reportType, setReportType] = useState('users'); // 'users' | 'vendors' | 'orders'
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchReport = useCallback(async () => {
    setLoading(true);
    setError('');
    const params = {};
    if (statusFilter) params.status = statusFilter;
    if (search.trim()) params.search = search.trim();
    if (fromDate) params.from = fromDate;
    if (toDate) params.to = toDate;

    try {
      let res;
      if (reportType === 'users') {
        res = await adminAnalyticsApi.getUsersReport(params);
      } else if (reportType === 'vendors') {
        res = await adminAnalyticsApi.getVendorsReport(params);
      } else {
        res = await adminAnalyticsApi.getOrdersReport(params);
      }
      setReport(res);
    } catch (err) {
      setError(extractAdminError(err, 'Failed to generate report.'));
    } finally {
      setLoading(false);
    }
  }, [reportType, statusFilter, search, fromDate, toDate]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const records = report?.records || [];

  const handleExportCsv = () => {
    if (records.length === 0) return;

    if (reportType === 'users') {
      exportToCsv(
        'marketgrid-users-report.csv',
        [
          { header: 'User ID', accessor: 'id' },
          { header: 'Name', accessor: 'name' },
          { header: 'Email', accessor: 'email' },
          { header: 'Role', accessor: 'role' },
          { header: 'Status', accessor: (r) => r.status || 'ACTIVE' },
          { header: 'Created At', accessor: (r) => r.createdAt || '' },
        ],
        records
      );
    } else if (reportType === 'vendors') {
      exportToCsv(
        'marketgrid-vendors-report.csv',
        [
          { header: 'Vendor ID', accessor: 'id' },
          { header: 'Store Name', accessor: 'name' },
          { header: 'Email', accessor: 'email' },
          { header: 'Approval Status', accessor: (r) => r.status || 'APPROVED' },
          { header: 'Products', accessor: (r) => r.productCount ?? 0 },
          { header: 'Total Stock Units', accessor: (r) => r.totalStockUnits ?? 0 },
          { header: 'Created At', accessor: (r) => r.createdAt || '' },
        ],
        records
      );
    } else {
      exportToCsv(
        'marketgrid-orders-report.csv',
        [
          { header: 'Order ID', accessor: 'id' },
          { header: 'User ID', accessor: 'userId' },
          { header: 'Product ID', accessor: 'productId' },
          { header: 'Product Name', accessor: 'productName' },
          { header: 'Unit Price', accessor: 'price' },
          { header: 'Quantity', accessor: 'quantity' },
          { header: 'Total Price', accessor: 'totalPrice' },
          { header: 'Status', accessor: 'status' },
          { header: 'Created At', accessor: (r) => r.createdAt || '' },
        ],
        records
      );
    }
  };

  const columnsByType = {
    users: [
      { key: 'id', label: 'ID', render: (r) => <span className="font-bold">#{r.id}</span> },
      { key: 'name', label: 'Name', render: (r) => <span className="font-semibold">{r.name}</span> },
      { key: 'email', label: 'Email' },
      { key: 'role', label: 'Role', render: (r) => <AdminStatusBadge status={r.role} /> },
      {
        key: 'status',
        label: 'Status',
        render: (r) => <AdminStatusBadge status={r.status || 'ACTIVE'} showDot />,
      },
      { key: 'createdAt', label: 'Registered', render: (r) => formatDateOnly(r.createdAt) },
    ],
    vendors: [
      { key: 'id', label: 'ID', render: (r) => <span className="font-bold">#{r.id}</span> },
      { key: 'name', label: 'Store Name', render: (r) => <span className="font-semibold">{r.name}</span> },
      { key: 'email', label: 'Email' },
      {
        key: 'status',
        label: 'Status',
        render: (r) => <AdminStatusBadge status={r.status || 'APPROVED'} showDot />,
      },
      { key: 'productCount', label: 'Products', render: (r) => r.productCount ?? 0 },
      { key: 'totalStockUnits', label: 'Stock Units', render: (r) => r.totalStockUnits ?? 0 },
    ],
    orders: [
      { key: 'id', label: 'Order ID', render: (r) => <span className="font-bold">#{r.id}</span> },
      { key: 'userId', label: 'User', render: (r) => `#${r.userId}` },
      { key: 'productName', label: 'Product' },
      { key: 'quantity', label: 'Qty' },
      {
        key: 'totalPrice',
        label: 'Verified Total',
        render: (r) => <span className="font-bold">{formatAdminCurrency(r.totalPrice)}</span>,
      },
      { key: 'status', label: 'Status', render: (r) => <AdminStatusBadge status={r.status || 'PLACED'} /> },
    ],
  };

  return (
    <AdminLayout
      title="Reports & Exports"
      subtitle="Generate verifiable reports from live MarketGrid databases and export to CSV."
      actions={
        <Button
          variant="primary"
          size="sm"
          onClick={handleExportCsv}
          disabled={loading || records.length === 0}
        >
          <Download className="h-4 w-4" />
          Export CSV
        </Button>
      }
    >
      {/* Report Type Tabs */}
      <div className="mb-6 flex flex-wrap gap-2">
        {[
          { key: 'users', label: 'Users Report' },
          { key: 'vendors', label: 'Vendors & Inventory Report' },
          { key: 'orders', label: 'Orders & Revenue Report' },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => {
              setReportType(t.key);
              setStatusFilter('');
            }}
            className={`rounded-xl px-4 py-2 text-sm font-bold transition-colors ${
              reportType === t.key
                ? 'bg-electric-600 text-white shadow-sm'
                : 'bg-white border border-slate-200 text-navy-700 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card mb-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
        <div>
          <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
            Search
          </label>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Keyword..."
            className="w-full h-9 rounded-lg border border-slate-200 px-3 text-sm focus:border-electric-600 focus:outline-none"
          />
        </div>

        {reportType !== 'orders' && (
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
              Status
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full h-9 rounded-lg border border-slate-200 px-3 text-sm bg-white focus:border-electric-600 focus:outline-none"
            >
              <option value="">All</option>
              {reportType === 'users' ? (
                <>
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="SUSPENDED">SUSPENDED</option>
                  <option value="INACTIVE">INACTIVE</option>
                </>
              ) : (
                <>
                  <option value="PENDING">PENDING</option>
                  <option value="APPROVED">APPROVED</option>
                  <option value="REJECTED">REJECTED</option>
                  <option value="SUSPENDED">SUSPENDED</option>
                </>
              )}
            </select>
          </div>
        )}

        <div>
          <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
            From Date
          </label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="w-full h-9 rounded-lg border border-slate-200 px-3 text-sm focus:border-electric-600 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
            To Date
          </label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="w-full h-9 rounded-lg border border-slate-200 px-3 text-sm focus:border-electric-600 focus:outline-none"
          />
        </div>

        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={fetchReport} loading={loading} className="h-9 flex-1">
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          {(search || statusFilter || fromDate || toDate) && (
            <Button
              variant="ghost"
              size="sm"
              className="h-9"
              onClick={() => {
                setSearch('');
                setStatusFilter('');
                setFromDate('');
                setToDate('');
              }}
            >
              Reset
            </Button>
          )}
        </div>
      </div>

      {/* Summary Banner */}
      {!loading && report && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-[11px] font-bold uppercase text-slate-500">Matched Records</p>
            <p className="mt-1 text-xl font-extrabold text-navy-900 tabular-nums">
              {report.totalMatched ?? records.length}
            </p>
          </div>
          {reportType === 'users' && (
            <>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-[11px] font-bold uppercase text-slate-500">Active</p>
                <p className="mt-1 text-xl font-extrabold text-emerald-700 tabular-nums">
                  {report.activeCount ?? 0}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-[11px] font-bold uppercase text-slate-500">Suspended</p>
                <p className="mt-1 text-xl font-extrabold text-rose-600 tabular-nums">
                  {report.suspendedCount ?? 0}
                </p>
              </div>
            </>
          )}
          {reportType === 'vendors' && (
            <>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-[11px] font-bold uppercase text-slate-500">Approved</p>
                <p className="mt-1 text-xl font-extrabold text-emerald-700 tabular-nums">
                  {report.approvedCount ?? 0}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-[11px] font-bold uppercase text-slate-500">Pending</p>
                <p className="mt-1 text-xl font-extrabold text-amber-600 tabular-nums">
                  {report.pendingCount ?? 0}
                </p>
              </div>
            </>
          )}
          {reportType === 'orders' && (
            <>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-[11px] font-bold uppercase text-slate-500">Units Ordered</p>
                <p className="mt-1 text-xl font-extrabold text-navy-900 tabular-nums">
                  {report.totalUnits ?? 0}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-[11px] font-bold uppercase text-slate-500">
                  Verified Revenue
                </p>
                <p className="mt-1 text-xl font-extrabold text-emerald-700 tabular-nums">
                  {formatAdminCurrency(report.totalVerifiedRevenue ?? 0)}
                </p>
              </div>
            </>
          )}
        </div>
      )}

      {error ? (
        <ErrorState title="Report generation failed" message={error} onRetry={fetchReport} />
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-card overflow-hidden">
          <AdminTable
            columns={columnsByType[reportType]}
            rows={records}
            loading={loading}
            emptyMessage="No matching records for this report query."
          />
        </div>
      )}
    </AdminLayout>
  );
}
