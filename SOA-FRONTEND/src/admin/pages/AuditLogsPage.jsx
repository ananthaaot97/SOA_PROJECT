import { useCallback, useEffect, useMemo, useState } from 'react';
import { Lock, RefreshCw } from 'lucide-react';
import { adminAuditApi } from '../api/adminAuditApi';
import { AdminLayout } from '../components/layout/AdminLayout';
import { AdminSearch } from '../components/common/AdminSearch';
import { AdminTable } from '../components/common/AdminTable';
import { AdminPagination } from '../components/common/AdminPagination';
import { AdminStatusBadge } from '../components/common/AdminStatusBadge';
import { Button } from '../../components/common/Button';
import { ErrorState } from '../../components/common/ErrorState';
import { extractAdminError, formatDateTime } from '../utils/adminFormatters';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

const PAGE_SIZE = 15;

export function AuditLogsPage() {
  useDocumentTitle('Audit Logs');
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [entityFilter, setEntityFilter] = useState('');
  const [page, setPage] = useState(1);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (entityFilter) params.entityType = entityFilter;
      if (search.trim()) params.search = search.trim();
      const data = await adminAuditApi.listLogs(params);
      setLogs(data);
    } catch (err) {
      setError(extractAdminError(err, 'Unable to load audit logs.'));
    } finally {
      setLoading(false);
    }
  }, [entityFilter, search]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  useEffect(() => {
    setPage(1);
  }, [search, entityFilter]);

  const paginated = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return logs.slice(start, start + PAGE_SIZE);
  }, [logs, page]);

  const columns = [
    {
      key: 'timestamp',
      label: 'Timestamp',
      render: (l) => (
        <span className="text-xs text-slate-600 whitespace-nowrap">
          {formatDateTime(l.timestamp)}
        </span>
      ),
    },
    {
      key: 'adminEmail',
      label: 'Administrator',
      render: (l) => <span className="font-semibold text-navy-900">{l.adminEmail}</span>,
    },
    {
      key: 'action',
      label: 'Action',
      render: (l) => <AdminStatusBadge status={l.action} />,
    },
    {
      key: 'entityType',
      label: 'Target',
      render: (l) => (
        <span className="text-xs font-semibold text-slate-700">
          {l.entityType} {l.entityId ? `#${l.entityId}` : ''}
        </span>
      ),
    },
    {
      key: 'description',
      label: 'Description',
      render: (l) => <span className="text-xs text-slate-600">{l.description}</span>,
    },
    {
      key: 'ipAddress',
      label: 'IP Address',
      render: (l) => (
        <span className="text-xs font-mono text-slate-500">{l.ipAddress || '—'}</span>
      ),
    },
  ];

  return (
    <AdminLayout
      title="Audit Logs"
      subtitle="Immutable, server-recorded trail of administrative authentication and governance actions."
      actions={
        <Button variant="outline" size="sm" onClick={fetchLogs} loading={loading}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </Button>
      }
    >
      <div className="mb-4 rounded-xl border border-slate-200 bg-white px-4 py-3 flex items-center gap-2.5 text-xs text-slate-600">
        <Lock className="h-4 w-4 text-electric-600 shrink-0" />
        <span>
          Audit records are append-only on the backend and cannot be modified or deleted through the
          Admin Portal.
        </span>
      </div>

      {error ? (
        <ErrorState title="Could not load audit trail" message={error} onRetry={fetchLogs} />
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-card overflow-hidden">
          <div className="p-4 sm:px-6 border-b border-slate-100">
            <AdminSearch
              value={search}
              onChange={setSearch}
              placeholder="Search by admin email, action, target ID, or description..."
            >
              <select
                value={entityFilter}
                onChange={(e) => setEntityFilter(e.target.value)}
                aria-label="Filter by entity type"
                className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-navy-700 focus:border-electric-600 focus:outline-none"
              >
                <option value="">All Entities</option>
                <option value="ADMIN">ADMIN</option>
                <option value="ADMIN_INVITATION">ADMIN_INVITATION</option>
                <option value="USER">USER</option>
                <option value="VENDOR">VENDOR</option>
                <option value="PLATFORM_CONFIG">PLATFORM_CONFIG</option>
              </select>
            </AdminSearch>
          </div>

          <AdminTable
            columns={columns}
            rows={paginated}
            loading={loading}
            emptyMessage="No audit entries found."
          />

          <AdminPagination
            page={page}
            pageSize={PAGE_SIZE}
            totalItems={logs.length}
            onPageChange={setPage}
          />
        </div>
      )}
    </AdminLayout>
  );
}
