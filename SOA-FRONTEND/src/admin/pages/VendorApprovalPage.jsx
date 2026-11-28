import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, Eye, RefreshCw, Store, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { adminVendorApi } from '../api/adminVendorApi';
import { AdminLayout } from '../components/layout/AdminLayout';
import { AdminStatusBadge } from '../components/common/AdminStatusBadge';
import { AdminModal } from '../components/common/AdminModal';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { ErrorState } from '../../components/common/ErrorState';
import { extractAdminError, formatDateTime } from '../utils/adminFormatters';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export function VendorApprovalPage() {
  useDocumentTitle('Vendor Approvals');
  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('PENDING');

  const [approveTarget, setApproveTarget] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [acting, setActing] = useState(false);

  const loadVendors = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await adminVendorApi.listVendors();
      setVendors(list);
    } catch (err) {
      setError(extractAdminError(err, 'Unable to load vendor applications.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadVendors();
  }, [loadVendors]);

  const pendingList = vendors.filter((v) => (v.status || 'APPROVED').toUpperCase() === 'PENDING');
  const rejectedList = vendors.filter((v) => (v.status || '').toUpperCase() === 'REJECTED');
  const activeList = tab === 'PENDING' ? pendingList : rejectedList;

  const handleApprove = async () => {
    if (!approveTarget) return;
    setActing(true);
    try {
      const updated = await adminVendorApi.approveVendor(approveTarget.id);
      setVendors((prev) =>
        prev.map((v) => (Number(v.id) === Number(updated.id) ? { ...v, ...updated } : v))
      );
      toast.success(`Approved vendor "${approveTarget.name}"`);
      setApproveTarget(null);
    } catch (err) {
      toast.error(extractAdminError(err, 'Approval failed.'));
    } finally {
      setActing(false);
    }
  };

  const handleReject = async (e) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setActing(true);
    try {
      const updated = await adminVendorApi.rejectVendor(rejectTarget.id, rejectReason);
      setVendors((prev) =>
        prev.map((v) => (Number(v.id) === Number(updated.id) ? { ...v, ...updated } : v))
      );
      toast.success(`Rejected vendor "${rejectTarget.name}"`);
      setRejectTarget(null);
      setRejectReason('');
    } catch (err) {
      toast.error(extractAdminError(err, 'Rejection failed.'));
    } finally {
      setActing(false);
    }
  };

  return (
    <AdminLayout
      title="Vendor Approvals"
      subtitle="Review newly onboarded vendor store applications before granting catalog write access."
      actions={
        <Button variant="outline" size="sm" onClick={loadVendors} loading={loading}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </Button>
      }
    >
      <div className="mb-6 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setTab('PENDING')}
          className={`rounded-xl px-4 py-2 text-sm font-bold transition-colors ${
            tab === 'PENDING'
              ? 'bg-electric-600 text-white shadow-sm'
              : 'bg-white border border-slate-200 text-navy-700 hover:bg-slate-50'
          }`}
        >
          Pending Review ({pendingList.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('REJECTED')}
          className={`rounded-xl px-4 py-2 text-sm font-bold transition-colors ${
            tab === 'REJECTED'
              ? 'bg-navy-800 text-white shadow-sm'
              : 'bg-white border border-slate-200 text-navy-700 hover:bg-slate-50'
          }`}
        >
          Rejected ({rejectedList.length})
        </button>
      </div>

      {error ? (
        <ErrorState title="Could not load applications" message={error} onRetry={loadVendors} />
      ) : loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-40 rounded-2xl border border-slate-200 bg-white animate-pulse" />
          ))}
        </div>
      ) : activeList.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-14 px-6 text-center">
          <Clock className="h-10 w-10 text-slate-400 mx-auto mb-3" />
          <h2 className="text-base font-bold text-navy-900">
            {tab === 'PENDING' ? 'No pending vendor applications' : 'No rejected applications'}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {tab === 'PENDING'
              ? 'New stores created during vendor step-2 onboarding will appear here for review.'
              : 'Rejected vendor profiles appear here and can be approved later if eligible.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {activeList.map((vendor) => (
            <div
              key={vendor.id}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card flex flex-col justify-between gap-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                    <Store className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-navy-900">{vendor.name}</h3>
                    <p className="text-xs text-slate-500">{vendor.email}</p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Vendor #{vendor.id} · Submitted {formatDateTime(vendor.createdAt)}
                    </p>
                  </div>
                </div>
                <AdminStatusBadge status={vendor.status || 'PENDING'} showDot />
              </div>

              {vendor.rejectionReason && (
                <p className="rounded-xl bg-rose-50 border border-rose-100 px-3 py-2 text-xs text-rose-700">
                  Reason: {vendor.rejectionReason}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                <Link to={`/admin/vendors/${vendor.id}`}>
                  <Button size="sm" variant="outline">
                    <Eye className="h-3.5 w-3.5" />
                    Inspect Profile
                  </Button>
                </Link>

                <div className="flex items-center gap-2">
                  {tab === 'PENDING' && (
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => {
                        setRejectTarget(vendor);
                        setRejectReason('');
                      }}
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject
                    </Button>
                  )}
                  <Button size="sm" variant="primary" onClick={() => setApproveTarget(vendor)}>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Approve
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(approveTarget)}
        onClose={() => setApproveTarget(null)}
        onConfirm={handleApprove}
        loading={acting}
        variant="primary"
        title="Approve Vendor Application"
        message={`Approve "${approveTarget?.name}" (${approveTarget?.email})? They will immediately gain permission to publish and manage products.`}
        confirmLabel="Approve Vendor"
      />

      <AdminModal
        isOpen={Boolean(rejectTarget)}
        onClose={() => !acting && setRejectTarget(null)}
        title="Reject Vendor Application"
        subtitle={rejectTarget ? `${rejectTarget.name} (${rejectTarget.email})` : ''}
      >
        <form onSubmit={handleReject} className="space-y-4">
          <Input
            label="Rejection Reason (optional)"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Reason for rejecting this vendor application"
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
