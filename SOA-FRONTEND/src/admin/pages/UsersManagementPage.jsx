import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Ban, CheckCircle2, Eye, PowerOff, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import { adminUserApi } from '../api/adminUserApi';
import { AdminLayout } from '../components/layout/AdminLayout';
import { AdminSearch } from '../components/common/AdminSearch';
import { AdminTable } from '../components/common/AdminTable';
import { AdminPagination } from '../components/common/AdminPagination';
import { AdminStatusBadge } from '../components/common/AdminStatusBadge';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { Button } from '../../components/common/Button';
import { ErrorState } from '../../components/common/ErrorState';
import { extractAdminError, formatDateOnly } from '../utils/adminFormatters';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

const PAGE_SIZE = 10;

export function UsersManagementPage() {
  useDocumentTitle('User Management');
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  const [confirmAction, setConfirmAction] = useState(null); // { user, nextStatus }
  const [updating, setUpdating] = useState(false);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await adminUserApi.listUsers();
      setUsers([...list].sort((a, b) => Number(a.id) - Number(b.id)));
    } catch (err) {
      setError(extractAdminError(err, 'Unable to load registered users.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      const uStatus = (u.status || 'ACTIVE').toUpperCase();
      const uRole = (u.role || 'USER').toUpperCase();
      if (statusFilter !== 'ALL' && uStatus !== statusFilter) return false;
      if (roleFilter !== 'ALL' && uRole !== roleFilter) return false;
      if (
        q &&
        !u.name?.toLowerCase().includes(q) &&
        !u.email?.toLowerCase().includes(q) &&
        !String(u.id).includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [users, search, statusFilter, roleFilter]);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, roleFilter]);

  const paginated = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  const handleConfirmStatus = async () => {
    if (!confirmAction) return;
    const { user, nextStatus } = confirmAction;
    setUpdating(true);
    try {
      const updated = await adminUserApi.updateUserStatus(user.id, nextStatus);
      setUsers((prev) => prev.map((u) => (Number(u.id) === Number(user.id) ? updated : u)));
      toast.success(`Updated ${user.email} status to ${nextStatus}`);
      setConfirmAction(null);
    } catch (err) {
      toast.error(extractAdminError(err, 'Failed to update user status.'));
    } finally {
      setUpdating(false);
    }
  };

  const columns = [
    {
      key: 'id',
      label: 'User ID',
      render: (u) => <span className="font-bold text-navy-900 tabular-nums">#{u.id}</span>,
    },
    {
      key: 'name',
      label: 'Name',
      render: (u) => <span className="font-semibold text-navy-900">{u.name || '—'}</span>,
    },
    {
      key: 'email',
      label: 'Email',
      render: (u) => <span className="text-slate-600">{u.email}</span>,
    },
    {
      key: 'role',
      label: 'Role',
      render: (u) => <AdminStatusBadge status={u.role || 'USER'} />,
    },
    {
      key: 'createdAt',
      label: 'Registered',
      render: (u) => (
        <span className="text-xs text-slate-500">{formatDateOnly(u.createdAt)}</span>
      ),
    },
    {
      key: 'status',
      label: 'Account Status',
      render: (u) => <AdminStatusBadge status={u.status || 'ACTIVE'} showDot />,
    },
    {
      key: 'actions',
      label: 'Actions',
      headerClass: 'text-right',
      render: (u) => {
        const current = (u.status || 'ACTIVE').toUpperCase();
        return (
          <div className="flex items-center justify-end gap-1.5">
            <Link to={`/admin/users/${u.id}`}>
              <Button size="sm" variant="outline" title="View details">
                <Eye className="h-3.5 w-3.5" />
                View
              </Button>
            </Link>
            {current !== 'ACTIVE' && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setConfirmAction({ user: u, nextStatus: 'ACTIVE' })}
                className="text-emerald-700 border-emerald-200 hover:bg-emerald-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Activate
              </Button>
            )}
            {current === 'ACTIVE' && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setConfirmAction({ user: u, nextStatus: 'INACTIVE' })}
              >
                <PowerOff className="h-3.5 w-3.5" />
                Deactivate
              </Button>
            )}
            {current !== 'SUSPENDED' && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setConfirmAction({ user: u, nextStatus: 'SUSPENDED' })}
                className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
              >
                <Ban className="h-3.5 w-3.5" />
                Suspend
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <AdminLayout
      title="User Management"
      subtitle="Audit registered buyers and vendors, inspect order activity, and enforce account status."
      actions={
        <Button variant="outline" size="sm" onClick={fetchUsers} loading={loading}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </Button>
      }
    >
      {error ? (
        <ErrorState title="Could not load users" message={error} onRetry={fetchUsers} />
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-card overflow-hidden">
          <div className="p-4 sm:px-6 border-b border-slate-100">
            <AdminSearch
              value={search}
              onChange={setSearch}
              placeholder="Search users by name, email, or ID..."
            >
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by status"
                className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-navy-700 focus:border-electric-600 focus:outline-none"
              >
                <option value="ALL">All Statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="SUSPENDED">Suspended</option>
                <option value="INACTIVE">Inactive</option>
              </select>

              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                aria-label="Filter by role"
                className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-navy-700 focus:border-electric-600 focus:outline-none"
              >
                <option value="ALL">All Roles</option>
                <option value="USER">USER (Buyer)</option>
                <option value="VENDOR">VENDOR</option>
              </select>
            </AdminSearch>
          </div>

          <AdminTable
            columns={columns}
            rows={paginated}
            loading={loading}
            emptyMessage="No users match the selected filters."
          />

          <AdminPagination
            page={page}
            pageSize={PAGE_SIZE}
            totalItems={filtered.length}
            onPageChange={setPage}
          />
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        onConfirm={handleConfirmStatus}
        loading={updating}
        variant={confirmAction?.nextStatus === 'ACTIVE' ? 'primary' : 'danger'}
        title={`Set User Status to ${confirmAction?.nextStatus}`}
        message={
          confirmAction?.nextStatus === 'ACTIVE'
            ? `Restore active sign-in access for ${confirmAction?.user?.email}?`
            : `Set ${confirmAction?.user?.email} to ${confirmAction?.nextStatus}? Suspended or inactive users will be blocked from signing in.`
        }
        confirmLabel={`Confirm ${confirmAction?.nextStatus || ''}`}
      />
    </AdminLayout>
  );
}
