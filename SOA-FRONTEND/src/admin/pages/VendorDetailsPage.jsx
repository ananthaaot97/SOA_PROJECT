import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Ban,
  Boxes,
  CheckCircle2,
  IndianRupee,
  Mail,
  Package,
  Store,
  XCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { adminVendorApi } from '../api/adminVendorApi';
import { AdminLayout } from '../components/layout/AdminLayout';
import { AdminStatCard } from '../components/common/AdminStatCard';
import { AdminStatusBadge } from '../components/common/AdminStatusBadge';
import { AdminTable } from '../components/common/AdminTable';
import { AdminModal } from '../components/common/AdminModal';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { ErrorState } from '../../components/common/ErrorState';
import { extractAdminError, formatAdminCurrency, formatDateTime } from '../utils/adminFormatters';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export function VendorDetailsPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [confirmAction, setConfirmAction] = useState(null); // 'APPROVE' | 'SUSPEND' | 'REACTIVATE'
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [acting, setActing] = useState(false);

  useDocumentTitle(data?.vendor ? `${data.vendor.name}` : 'Vendor Details');

  const fetchDetails = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminVendorApi.getVendorDetails(id);
      setData(res);
    } catch (err) {
      setError(extractAdminError(err, 'Failed to load vendor details.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchDetails();
  }, [fetchDetails]);

  const handleConfirmAction = async () => {
    if (!confirmAction || !data?.vendor) return;
    setActing(true);
    try {
      const updated =
        confirmAction === 'APPROVE'
          ? await adminVendorApi.approveVendor(data.vendor.id)
          : confirmAction === 'SUSPEND'
          ? await adminVendorApi.updateVendorStatus(data.vendor.id, 'SUSPENDED')
          : await adminVendorApi.updateVendorStatus(data.vendor.id, 'APPROVED');

      setData((prev) => ({ ...prev, vendor: updated }));
      toast.success(`Vendor status set to ${updated.status}`);
      setConfirmAction(null);
    } catch (err) {
      toast.error(extractAdminError(err, 'Failed to update vendor status.'));
    } finally {
      setActing(false);
    }
  };

  const handleReject = async (e) => {
    e.preventDefault();
    if (!data?.vendor) return;
    setActing(true);
    try {
      const updated = await adminVendorApi.rejectVendor(data.vendor.id, rejectReason);
      setData((prev) => ({ ...prev, vendor: updated }));
      toast.success('Vendor application rejected');
      setRejectOpen(false);
      setRejectReason('');
    } catch (err) {
      toast.error(extractAdminError(err, 'Failed to reject vendor.'));
    } finally {
      setActing(false);
    }
  };

  const vendor = data?.vendor;
  const products = data?.products || [];
  const stats = data?.inventoryStats || {
    totalProducts: 0,
    totalStockUnits: 0,
    inventoryValuation: 0,
  };
  const status = (vendor?.status || 'APPROVED').toUpperCase();

  const productColumns = [
    { key: 'id', label: 'ID', render: (p) => <span className="font-bold">#{p.id}</span> },
    { key: 'name', label: 'Product Name', render: (p) => <span className="font-semibold">{p.name}</span> },
    {
      key: 'price',
      label: 'Price',
      render: (p) => <span className="tabular-nums">{formatAdminCurrency(p.price)}</span>,
    },
    {
      key: 'quantity',
      label: 'Stock',
      render: (p) => <span className="font-bold tabular-nums">{p.quantity}</span>,
    },
  ];

  return (
    <AdminLayout
      title={vendor ? vendor.name : 'Vendor Details'}
      subtitle={vendor ? `Vendor #${vendor.id} · ${vendor.email}` : 'Inspecting vendor storefront'}
      actions={
        <Link to="/admin/vendors">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4" />
            All Vendors
          </Button>
        </Link>
      }
    >
      {error ? (
        <ErrorState title="Could not load vendor" message={error} onRetry={fetchDetails} />
      ) : loading ? (
        <div className="h-48 rounded-2xl border border-slate-200 bg-white animate-pulse" />
      ) : vendor ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <AdminStatCard
              label="Store Status"
              value={status}
              helper={`Vendor #${vendor.id}`}
              icon={Store}
              tone={status === 'APPROVED' ? 'emerald' : status === 'PENDING' ? 'amber' : 'rose'}
            />
            <AdminStatCard
              label="Total Products"
              value={stats.totalProducts}
              helper="Published SKUs"
              icon={Package}
              tone="blue"
            />
            <AdminStatCard
              label="Stock Units"
              value={stats.totalStockUnits}
              helper="Available inventory"
              icon={Boxes}
              tone="navy"
            />
            <AdminStatCard
              label="Inventory Valuation"
              value={formatAdminCurrency(stats.inventoryValuation)}
              helper="Price × stock"
              icon={IndianRupee}
              tone="emerald"
            />
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-lg font-bold text-navy-900">{vendor.name}</h2>
                <AdminStatusBadge status={status} showDot />
              </div>
              <p className="text-sm text-slate-600 flex items-center gap-1.5">
                <Mail className="h-4 w-4 text-slate-400" />
                {vendor.email}
              </p>
              <p className="text-xs text-slate-500">
                Onboarded: {formatDateTime(vendor.createdAt)}
              </p>
              {vendor.rejectionReason && (
                <p className="text-xs font-medium text-rose-600">
                  Rejection note: {vendor.rejectionReason}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {status === 'PENDING' && (
                <>
                  <Button variant="primary" size="sm" onClick={() => setConfirmAction('APPROVE')}>
                    <CheckCircle2 className="h-4 w-4" />
                    Approve Vendor
                  </Button>
                  <Button variant="danger" size="sm" onClick={() => setRejectOpen(true)}>
                    <XCircle className="h-4 w-4" />
                    Reject
                  </Button>
                </>
              )}
              {status === 'APPROVED' && (
                <Button variant="danger" size="sm" onClick={() => setConfirmAction('SUSPEND')}>
                  <Ban className="h-4 w-4" />
                  Suspend Vendor
                </Button>
              )}
              {(status === 'SUSPENDED' || status === 'REJECTED') && (
                <Button variant="primary" size="sm" onClick={() => setConfirmAction('REACTIVATE')}>
                  <CheckCircle2 className="h-4 w-4" />
                  {status === 'SUSPENDED' ? 'Reactivate Vendor' : 'Approve Vendor'}
                </Button>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white shadow-card overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100">
              <h3 className="text-base font-bold text-navy-900">Vendor Product Catalog</h3>
              <p className="text-xs text-slate-500">
                Retrieved via admin product listing for Vendor #{vendor.id}
              </p>
            </div>
            <AdminTable
              columns={productColumns}
              rows={products}
              emptyMessage="This vendor has no products listed yet."
            />
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        isOpen={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        onConfirm={handleConfirmAction}
        loading={acting}
        variant={confirmAction === 'SUSPEND' ? 'danger' : 'primary'}
        title={
          confirmAction === 'SUSPEND' ? 'Suspend Vendor Store' : 'Approve Vendor Store'
        }
        message={
          confirmAction === 'SUSPEND'
            ? `Suspend "${vendor?.name}"? They will be blocked from creating or modifying products.`
            : `Approve "${vendor?.name}" for marketplace product management?`
        }
        confirmLabel={confirmAction === 'SUSPEND' ? 'Suspend' : 'Approve'}
      />

      <AdminModal
        isOpen={rejectOpen}
        onClose={() => !acting && setRejectOpen(false)}
        title="Reject Vendor Application"
        subtitle={vendor ? `${vendor.name} (${vendor.email})` : ''}
      >
        <form onSubmit={handleReject} className="space-y-4">
          <Input
            label="Rejection Reason"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Reason communicated in audit log"
          />
          <div className="flex justify-end gap-2.5">
            <Button variant="outline" onClick={() => setRejectOpen(false)} disabled={acting}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={acting}>
              Reject Application
            </Button>
          </div>
        </form>
      </AdminModal>
    </AdminLayout>
  );
}
