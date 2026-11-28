import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Ban, CheckCircle2, ClipboardList, IndianRupee, Mail, PowerOff, User as UserIcon } from 'lucide-react';
import toast from 'react-hot-toast';
import { adminUserApi } from '../api/adminUserApi';
import { AdminLayout } from '../components/layout/AdminLayout';
import { AdminStatCard } from '../components/common/AdminStatCard';
import { AdminStatusBadge } from '../components/common/AdminStatusBadge';
import { AdminTable } from '../components/common/AdminTable';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { Button } from '../../components/common/Button';
import { ErrorState } from '../../components/common/ErrorState';
import { extractAdminError, formatAdminCurrency, formatDateTime } from '../utils/adminFormatters';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export function UserDetailsPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmNextStatus, setConfirmNextStatus] = useState(null);
  const [updating, setUpdating] = useState(false);

  useDocumentTitle(data?.user ? `User #${data.user.id}` : 'User Details');

  const fetchDetails = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminUserApi.getUserDetails(id);
      setData(res);
    } catch (err) {
      setError(extractAdminError(err, 'Failed to load user details.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchDetails();
  }, [fetchDetails]);

  const handleUpdateStatus = async () => {
    if (!confirmNextStatus || !data?.user) return;
    setUpdating(true);
    try {
      const updated = await adminUserApi.updateUserStatus(data.user.id, confirmNextStatus);
      setData((prev) => ({ ...prev, user: updated }));
      toast.success(`User status updated to ${confirmNextStatus}`);
      setConfirmNextStatus(null);
    } catch (err) {
      toast.error(extractAdminError(err, 'Could not update user status.'));
    } finally {
      setUpdating(false);
    }
  };

  const user = data?.user;
  const orders = data?.orders || [];
  const orderStats = data?.orderStats || { totalOrders: 0, totalSpend: 0 };
  const currentStatus = (user?.status || 'ACTIVE').toUpperCase();

  const orderColumns = [
    { key: 'id', label: 'Order ID', render: (o) => <span className="font-bold">#{o.id}</span> },
    { key: 'productName', label: 'Product' },
    { key: 'quantity', label: 'Qty', render: (o) => <span className="tabular-nums">{o.quantity}</span> },
    {
      key: 'totalPrice',
      label: 'Total',
      render: (o) => <span className="font-bold tabular-nums">{formatAdminCurrency(o.totalPrice)}</span>,
    },
    { key: 'status', label: 'Status', render: (o) => <AdminStatusBadge status={o.status || 'PLACED'} /> },
  ];

  return (
    <AdminLayout
      title={user ? `${user.name || user.email}` : 'User Details'}
      subtitle={user ? `User #${user.id} · ${user.email}` : 'Inspecting account'}
      actions={
        <Link to="/admin/users">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4" />
            All Users
          </Button>
        </Link>
      }
    >
      {error ? (
        <ErrorState title="Could not load user" message={error} onRetry={fetchDetails} />
      ) : loading ? (
        <div className="h-48 rounded-2xl border border-slate-200 bg-white animate-pulse" />
      ) : user ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <AdminStatCard
              label="Account Status"
              value={currentStatus}
              helper={`Role: ${user.role}`}
              icon={UserIcon}
              tone={currentStatus === 'ACTIVE' ? 'emerald' : 'rose'}
            />
            <AdminStatCard
              label="Total Orders Placed"
              value={orderStats.totalOrders}
              helper="Retrieved from Order Service"
              icon={ClipboardList}
              tone="blue"
            />
            <AdminStatCard
              label="Cumulative Order Value"
              value={formatAdminCurrency(orderStats.totalSpend)}
              helper="Verified order spend"
              icon={IndianRupee}
              tone="emerald"
            />
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-lg font-bold text-navy-900">{user.name}</h2>
                <AdminStatusBadge status={user.role} />
                <AdminStatusBadge status={currentStatus} showDot />
              </div>
              <p className="text-sm text-slate-600 flex items-center gap-1.5">
                <Mail className="h-4 w-4 text-slate-400" />
                {user.email}
              </p>
              <p className="text-xs text-slate-500">
                Registered: {formatDateTime(user.createdAt)}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {currentStatus !== 'ACTIVE' && (
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => setConfirmNextStatus('ACTIVE')}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Activate User
                </Button>
              )}
              {currentStatus === 'ACTIVE' && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setConfirmNextStatus('INACTIVE')}
                >
                  <PowerOff className="h-4 w-4" />
                  Deactivate
                </Button>
              )}
              {currentStatus !== 'SUSPENDED' && (
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => setConfirmNextStatus('SUSPENDED')}
                >
                  <Ban className="h-4 w-4" />
                  Suspend User
                </Button>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white shadow-card overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100">
              <h3 className="text-base font-bold text-navy-900">User Order Activity</h3>
              <p className="text-xs text-slate-500">Orders associated with User #{user.id}</p>
            </div>
            <AdminTable
              columns={orderColumns}
              rows={orders}
              emptyMessage="No orders placed by this account."
            />
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        isOpen={Boolean(confirmNextStatus)}
        onClose={() => setConfirmNextStatus(null)}
        onConfirm={handleUpdateStatus}
        loading={updating}
        variant={confirmNextStatus === 'ACTIVE' ? 'primary' : 'danger'}
        title={`Change Account Status to ${confirmNextStatus}`}
        message={`Confirm changing ${user?.email}'s status to ${confirmNextStatus}?`}
        confirmLabel={`Set ${confirmNextStatus || ''}`}
      />
    </AdminLayout>
  );
}
