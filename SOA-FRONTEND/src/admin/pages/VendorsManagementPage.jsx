import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Ban, CheckCircle2, Eye, RefreshCw, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { adminVendorApi } from '../api/adminVendorApi';
import { AdminLayout } from '../components/layout/AdminLayout';
import { AdminSearch } from '../components/common/AdminSearch';
import { AdminTable } from '../components/common/AdminTable';
import { AdminPagination } from '../components/common/AdminPagination';
import { AdminStatusBadge } from '../components/common/AdminStatusBadge';
import { AdminModal } from '../components/common/AdminModal';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { ErrorState } from '../../components/common/ErrorState';
import { extractAdminError, formatDateOnly } from '../utils/adminFormatters';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

const PAGE_SIZE = 10;

export function VendorsManagementPage() {
  useDocumentTitle('Vendor Management');
  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  const [confirmState, setConfirmState] = useState(null); // { vendor, action: 'APPROVE' | 'SUSPEND' | 'REACTIVATE' }
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [acting, setActing] = useState(false);

  const fetchVendors = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await adminVendorApi.listVendors();
      setVendors([...list].sort((a, b) => Number(a.id) - Number(b.id)));
    } catch (err) {
      setError(extractAdminError(err, 'Failed to load vendors.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchVendors();
  }, [fetchVendors]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vendors.filter((v) => {
      const st = (v.status || 'APPROVED').toUpperCase();
      if (statusFilter !== 'ALL' && st !== statusFilter) return false;
      if (
        q &&
        !v.name?.toLowerCase().includes(q) &&
        !v.email?.toLowerCase().includes(q) &&
        !String(v.id).includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [vendors, search, statusFilter]);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter]);

  const paginated = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  const mergeUpdatedVendor = (updated) => {
    setVendors((prev) =>
      prev.map((v) => (Number(v.id) === Number(updated.id) ? { ...v, ...updated } : v))
    );
  };

  const executeConfirmAction = async () => {
    if (!confirmState) return;
    const { vendor, action } = confirmState;
    setActing(true);
    try {
      let updated;
      if (action === 'APPROVE') {
        updated = await adminVendorApi.approveVendor(vendor.id);
      } else if (action === 'SUSPEND') {
        updated = await adminVendorApi.updateVendorStatus(vendor.id, 'SUSPENDED');
      } else {
        updated = await adminVendorApi.updateVendorStatus(vendor.id, 'APPROVED');
      }
      mergeUpdatedVendor(updated);
      toast.success(`Vendor "${vendor.name}" updated to ${updated.status}`);
      setConfirmState(null);
    } catch (err) {
      toast.error(extractAdminError(err, 'Failed to update vendor status.'));
    } finally {
      setActing(false);
    }
  };

  const executeReject = async (e) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setActing(true);
    try {
      const updated = await adminVendorApi.rejectVendor(rejectTarget.id, rejectReason);
      mergeUpdatedVendor(updated);
      toast.success(`Rejected vendor "${rejectTarget.name}"`);
      setRejectTarget(null);
      setRejectReason('');
    } catch (err) {
      toast.error(extractAdminError(err, 'Failed to reject vendor.'));
    } finally {
      setActing(false);
    }
  };

  const columns = [
    {
      key: 'id',
      label: 'Vendor ID',
      render: (v) => <span className="font-bold text-navy-900 tabular-nums">#{v.id}</span>,
    },
    {
      key: 'name',
      label: 'Store Name',
      render: (v) => (
        <div>
          <p className="font-bold text-navy-900">{v.name}</p>
          <p className="text-xs text-slate-400">Created {formatDateOnly(v.createdAt)}</p>
        </div>
      ),
    },
    {
      key: 'email',
      label: 'Vendor Email',
      render: (v) => <span className="text-slate-600">{v.email}</span>,
    },
    {
      key: 'productCount',
      label: 'Inventory',
      render: (v) => (
        <span className="text-xs font-semibold text-navy-800 tabular-nums">
          {v.productCount ?? 0} SKUs ({v.totalStockUnits ?? 0} units)
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Approval Status',
      render: (v) => <AdminStatusBadge status={v.status || 'APPROVED'} showDot />,
    },
    {
      key: 'actions',
      label: 'Actions',
      headerClass: 'text-right',
      render: (v) => {
        const st = (v.status || 'APPROVED').toUpperCase();
        return (
          <div className="flex items-center justify-end gap-1.5">
            <Link to={`/admin/vendors/${v.id}`}>
              <Button size="sm" variant="outline">
                <Eye className="h-3.5 w-3.5" />
                Details
              </Button>
            </Link>
            {st === 'PENDING' && (
              <>
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => setConfirmState({ vendor: v, action: 'APPROVE' })}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Approve
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => {
                    setRejectTarget(v);
                    setRejectReason('');
                  }}
                >
                  <XCircle className="h-3.5 w-3.5" />
                  Reject
                </Button>
              </>
            )}
            {st === 'APPROVED' && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setConfirmState({ vendor: v, action: 'SUSPEND' })}
                className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
              >
                <Ban className="h-3.5 w-3.5" />
                Suspend
              </Button>
            )}
            {(st === 'SUSPENDED' || st === 'REJECTED') && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setConfirmState({ vendor: v, action: 'REACTIVATE' })}
                className="text-emerald-700 border-emerald-200 hover:bg-emerald-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {st === 'SUSPENDED' ? 'Reactivate' : 'Approve'}
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <AdminLayout
      title="Vendor Management"
      subtitle="Control vendor store approvals, inspect store inventories, and suspend non-compliant vendors."
      actions={
        <div className="flex items-center gap-2">
          <Link to="/admin/vendor-approvals">
            <Button variant="primary" size="sm">
              Approval Queue
            </Button>
          </Link>
          <Button variant="outline" size="sm" onClick={fetchVendors} loading={loading}>
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
        </div>
      }
    >
      {error ? (
        <ErrorState title="Could not load vendors" message={error} onRetry={fetchVendors} />
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-card overflow-hidden">
          <div className="p-4 sm:px-6 border-b border-slate-100">
            <AdminSearch
              value={search}
              onChange={setSearch}
              placeholder="Search vendors by store name, email, or ID..."
            >
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by approval status"
                className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-navy-700 focus:border-electric-600 focus:outline-none"
              >
                <option value="ALL">All Statuses</option>
                <option value="PENDING">Pending</option>
                <option value="APPROVED">Approved</option>
                <option value="REJECTED">Rejected</option>
                <option value="SUSPENDED">Suspended</option>
              </select>
            </AdminSearch>
          </div>

          <AdminTable
            columns={columns}
            rows={paginated}
            loading={loading}
            emptyMessage="No vendors match your filters."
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
        isOpen={Boolean(confirmState)}
        onClose={() => setConfirmState(null)}
        onConfirm={executeConfirmAction}
        loading={acting}
        variant={confirmState?.action === 'SUSPEND' ? 'danger' : 'primary'}
        title={
          confirmState?.action === 'APPROVE'
            ? 'Approve Vendor Store'
            : confirmState?.action === 'SUSPEND'
            ? 'Suspend Vendor Store'
            : 'Reactivate Vendor Store'
        }
        message={
          confirmState?.action === 'SUSPEND'
            ? `Suspend "${confirmState?.vendor?.name}"? Suspended vendors are blocked from creating, editing, or deleting products in the Product Service.`
            : `Grant APPROVED status to "${confirmState?.vendor?.name}" so they can manage products?`
        }
        confirmLabel={
          confirmState?.action === 'SUSPEND'
            ? 'Suspend Vendor'
            : confirmState?.action === 'APPROVE'
            ? 'Approve Vendor'
            : 'Reactivate'
        }
      />

      <AdminModal
        isOpen={Boolean(rejectTarget)}
        onClose={() => !acting && setRejectTarget(null)}
        title="Reject Vendor Application"
        subtitle={rejectTarget ? `${rejectTarget.name} (${rejectTarget.email})` : ''}
      >
        <form onSubmit={executeReject} className="space-y-4">
          <Input
            label="Rejection Reason (optional)"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="e.g. Incomplete storefront verification details"
          />
          <div className="flex justify-end gap-2.5">
            <Button variant="outline" onClick={() => setRejectTarget(null)} disabled={acting}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={acting}>
              Confirm Rejection
            </Button>
          </div>
        </form>
      </AdminModal>
    </AdminLayout>
  );
}
