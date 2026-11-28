import { useCallback, useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import {
  AlertTriangle,
  Calendar,
  Check,
  Edit3,
  Hash,
  Lock,
  Mail,
  Shield,
  Store,
  User as UserIcon,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { vendorProfileApi } from '../../api/vendorProfileApi';
import { useAuth } from '../../context/AuthContext';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { VENDOR_NAV_ITEMS } from './VendorDashboard';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { ErrorState } from '../../components/common/ErrorState';
import { ProfileImageUploader } from '../../components/common/ProfileImageUploader';
import { extractErrorMessage } from '../../utils/formatters';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

function formatRegistrationDate(value) {
  if (!value) return 'Not available (legacy store)';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not available';
  return date.toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

function getApprovalVariant(status) {
  const normalized = String(status || 'APPROVED').toUpperCase();
  if (normalized === 'APPROVED') return 'success';
  if (normalized === 'PENDING') return 'warning';
  if (normalized === 'REJECTED') return 'danger';
  return 'default';
}

function getAccountVariant(status) {
  const normalized = String(status || 'ACTIVE').toUpperCase();
  if (normalized === 'ACTIVE') return 'success';
  if (normalized === 'SUSPENDED') return 'danger';
  return 'warning';
}

export function VendorProfilePage() {
  useDocumentTitle('Vendor Profile');
  const { user, vendorLoading, setVendorProfile } = useAuth();

  const [profile, setProfile] = useState(null);
  const [notOnboarded, setNotOnboarded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [editing, setEditing] = useState(false);
  const [storeNameInput, setStoreNameInput] = useState('');
  const [storeNameError, setStoreNameError] = useState('');
  const [saving, setSaving] = useState(false);

  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [removingLogo, setRemovingLogo] = useState(false);

  const fetchVendorProfile = useCallback(async () => {
    setLoading(true);
    setError('');
    setNotOnboarded(false);
    try {
      const data = await vendorProfileApi.getProfile();
      setProfile(data);
      setStoreNameInput(data?.name || '');
      setVendorProfile(data);
    } catch (err) {
      if (err.response?.status === 404) {
        setNotOnboarded(true);
      } else {
        setError(extractErrorMessage(err, 'Unable to load your vendor store profile.'));
      }
    } finally {
      setLoading(false);
    }
  }, [setVendorProfile]);

  useEffect(() => {
    fetchVendorProfile();
  }, [fetchVendorProfile]);

  if (!loading && !vendorLoading && notOnboarded) {
    return <Navigate to="/vendor/onboarding" replace />;
  }

  const handleStartEdit = () => {
    setStoreNameInput(profile?.name || '');
    setStoreNameError('');
    setEditing(true);
  };

  const handleCancelEdit = () => {
    setStoreNameInput(profile?.name || '');
    setStoreNameError('');
    setEditing(false);
  };

  const handleSaveStoreProfile = async (e) => {
    e.preventDefault();
    const trimmed = storeNameInput.trim();

    if (trimmed.length < 2) {
      setStoreNameError('Store name must be at least 2 characters.');
      return;
    }
    if (trimmed.length > 100) {
      setStoreNameError('Store name must not exceed 100 characters.');
      return;
    }

    setSaving(true);
    setStoreNameError('');
    try {
      const updated = await vendorProfileApi.updateProfile({ name: trimmed });
      setProfile(updated);
      setVendorProfile(updated);
      setEditing(false);
      toast.success('Store profile updated successfully.');
    } catch (err) {
      const message = extractErrorMessage(err, 'Failed to update store profile.');
      setStoreNameError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const handleUploadLogo = async (file) => {
    setUploadingLogo(true);
    setUploadProgress(0);
    try {
      const updated = await vendorProfileApi.uploadProfileImage(file, (pct) => {
        setUploadProgress(pct);
      });
      setProfile(updated);
      setVendorProfile(updated);
      toast.success('Store logo updated successfully.');
      return true;
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to upload store logo.'));
      return false;
    } finally {
      setUploadingLogo(false);
      setUploadProgress(0);
    }
  };

  const handleRemoveLogo = async () => {
    setRemovingLogo(true);
    try {
      const updated = await vendorProfileApi.deleteProfileImage();
      setProfile(updated);
      setVendorProfile(updated);
      toast.success('Store logo removed.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to remove store logo.'));
    } finally {
      setRemovingLogo(false);
    }
  };

  return (
    <DashboardLayout
      title="Vendor Profile"
      subtitle="Manage your store name and branding logo, and review your verified vendor status"
      navItems={VENDOR_NAV_ITEMS}
      actions={
        !loading && !error && !editing ? (
          <Button type="button" size="sm" onClick={handleStartEdit}>
            <Edit3 className="h-3.5 w-3.5" />
            Edit Store Profile
          </Button>
        ) : null
      }
    >
      {loading ? (
        <div className="space-y-6">
          <Card className="animate-pulse h-40" />
          <Card className="animate-pulse h-72" />
        </div>
      ) : error ? (
        <ErrorState
          title="Could not load vendor profile"
          message={error}
          onRetry={fetchVendorProfile}
        />
      ) : (
        <div className="space-y-6 max-w-4xl">
          {profile?.status === 'REJECTED' && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Store Application Rejected</p>
                {profile?.rejectionReason && (
                  <p className="text-xs mt-0.5">{profile.rejectionReason}</p>
                )}
              </div>
            </div>
          )}

          {/* Store Logo Card */}
          <Card>
            <ProfileImageUploader
              imageUrl={profile?.profileImageUrl}
              displayName={profile?.name || profile?.email}
              entityLabel="Store Logo"
              onUpload={handleUploadLogo}
              onRemove={handleRemoveLogo}
              uploading={uploadingLogo}
              uploadProgress={uploadProgress}
              removing={removingLogo}
            />
          </Card>

          {/* Store Profile Info & Editing Card */}
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-navy-900">Store Information</h2>
                <p className="text-xs text-slate-500">
                  Vendor ID, ownership details, role, approval status, and account status are controlled by the backend.
                </p>
              </div>
              {!editing && (
                <Button type="button" variant="outline" size="sm" onClick={handleStartEdit}>
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit Store Profile
                </Button>
              )}
            </div>

            {editing ? (
              <form onSubmit={handleSaveStoreProfile} className="mt-5 space-y-5" noValidate>
                <Input
                  id="vendor-store-name"
                  label="Store Name"
                  value={storeNameInput}
                  onChange={(e) => {
                    setStoreNameInput(e.target.value);
                    if (storeNameError) setStoreNameError('');
                  }}
                  placeholder="Enter your store name"
                  required
                  icon={Store}
                  error={storeNameError}
                  maxLength={100}
                />

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-navy-700">
                    <Lock className="h-3.5 w-3.5 text-slate-400" />
                    Read-Only Governance Fields
                  </div>
                  <p className="text-xs text-slate-500">
                    Vendor ID (#{profile?.id}), registered email ({profile?.email}), owner info, approval status ({profile?.status || 'APPROVED'}), and account status cannot be modified directly.
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleCancelEdit}
                    disabled={saving}
                  >
                    <X className="h-4 w-4" />
                    Cancel
                  </Button>
                  <Button type="submit" loading={saving} disabled={saving}>
                    {!saving && <Check className="h-4 w-4" />}
                    Save Changes
                  </Button>
                </div>
              </form>
            ) : (
              <dl className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <dt className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                    <Store className="h-3.5 w-3.5" />
                    Store Name
                  </dt>
                  <dd className="mt-1.5 text-sm font-bold text-navy-900">
                    {profile?.name || 'Not set'}
                  </dd>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <dt className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                    <Hash className="h-3.5 w-3.5" />
                    Vendor ID
                  </dt>
                  <dd className="mt-1.5 text-sm font-bold text-navy-900 tabular-nums">
                    #{profile?.id}
                  </dd>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <dt className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                    <Mail className="h-3.5 w-3.5" />
                    Registered Email
                  </dt>
                  <dd className="mt-1.5 text-sm font-bold text-navy-900 break-all">
                    {profile?.email}
                  </dd>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <dt className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                    <UserIcon className="h-3.5 w-3.5" />
                    Account Owner
                  </dt>
                  <dd className="mt-1.5 text-sm font-bold text-navy-900">
                    {user?.name || user?.email || profile?.email}
                    {(profile?.userId || user?.id) && (
                      <span className="ml-2 text-xs font-medium text-slate-500 tabular-nums">
                        (User #{profile?.userId || user?.id})
                      </span>
                    )}
                  </dd>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <dt className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                    <Shield className="h-3.5 w-3.5" />
                    Vendor Approval Status
                  </dt>
                  <dd className="mt-1.5">
                    <Badge variant={getApprovalVariant(profile?.status)}>
                      {profile?.status || 'APPROVED'}
                    </Badge>
                  </dd>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <dt className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                    <Shield className="h-3.5 w-3.5" />
                    Account Status &amp; Role
                  </dt>
                  <dd className="mt-1.5 flex items-center gap-2">
                    <Badge variant={getAccountVariant(user?.status)}>
                      {user?.status || 'ACTIVE'}
                    </Badge>
                    <Badge variant="primary">{user?.role || 'VENDOR'}</Badge>
                  </dd>
                </div>

                <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <dt className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                    <Calendar className="h-3.5 w-3.5" />
                    Vendor Registration Date
                  </dt>
                  <dd className="mt-1.5 text-sm font-semibold text-navy-800">
                    {formatRegistrationDate(profile?.createdAt)}
                  </dd>
                </div>
              </dl>
            )}
          </Card>
        </div>
      )}
    </DashboardLayout>
  );
}
