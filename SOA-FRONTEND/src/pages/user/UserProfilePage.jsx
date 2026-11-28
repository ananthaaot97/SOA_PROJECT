import { useCallback, useEffect, useState } from 'react';
import { Calendar, Check, Edit3, Lock, Mail, Shield, User as UserIcon, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { userProfileApi } from '../../api/userProfileApi';
import { useAuth } from '../../context/AuthContext';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { USER_NAV_ITEMS } from './UserDashboard';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { ErrorState } from '../../components/common/ErrorState';
import { ProfileImageUploader } from '../../components/common/ProfileImageUploader';
import { extractErrorMessage } from '../../utils/formatters';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

function formatRegistrationDate(value) {
  if (!value) return 'Not available (legacy account)';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not available';
  return date.toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

function getStatusBadgeVariant(status) {
  const normalized = String(status || 'ACTIVE').toUpperCase();
  if (normalized === 'ACTIVE') return 'success';
  if (normalized === 'SUSPENDED') return 'danger';
  return 'warning';
}

export function UserProfilePage() {
  useDocumentTitle('Buyer Profile');
  const { updateUserProfileState } = useAuth();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [editing, setEditing] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [nameError, setNameError] = useState('');
  const [saving, setSaving] = useState(false);

  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [removingImage, setRemovingImage] = useState(false);

  const fetchProfile = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await userProfileApi.getProfile();
      setProfile(data);
      setNameInput(data?.name || '');
      updateUserProfileState(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load your profile information.'));
    } finally {
      setLoading(false);
    }
  }, [updateUserProfileState]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const handleStartEdit = () => {
    setNameInput(profile?.name || '');
    setNameError('');
    setEditing(true);
  };

  const handleCancelEdit = () => {
    setNameInput(profile?.name || '');
    setNameError('');
    setEditing(false);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    const trimmed = nameInput.trim();

    if (trimmed.length < 2) {
      setNameError('Full name must be at least 2 characters.');
      return;
    }
    if (trimmed.length > 100) {
      setNameError('Full name must not exceed 100 characters.');
      return;
    }

    setSaving(true);
    setNameError('');
    try {
      const updated = await userProfileApi.updateProfile({ name: trimmed });
      setProfile(updated);
      updateUserProfileState(updated);
      setEditing(false);
      toast.success('Profile updated successfully.');
    } catch (err) {
      const message = extractErrorMessage(err, 'Failed to update profile.');
      setNameError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const handleUploadImage = async (file) => {
    setUploadingImage(true);
    setUploadProgress(0);
    try {
      const updated = await userProfileApi.uploadProfileImage(file, (pct) => {
        setUploadProgress(pct);
      });
      setProfile(updated);
      updateUserProfileState(updated);
      toast.success('Profile picture updated successfully.');
      return true;
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to upload profile picture.'));
      return false;
    } finally {
      setUploadingImage(false);
      setUploadProgress(0);
    }
  };

  const handleRemoveImage = async () => {
    setRemovingImage(true);
    try {
      const updated = await userProfileApi.deleteProfileImage();
      setProfile(updated);
      updateUserProfileState(updated);
      toast.success('Profile picture removed.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to remove profile picture.'));
    } finally {
      setRemovingImage(false);
    }
  };

  return (
    <DashboardLayout
      title="My Profile"
      subtitle="View your buyer account information, manage your full name, and update your profile picture"
      navItems={USER_NAV_ITEMS}
      actions={
        !loading && !error && !editing ? (
          <Button type="button" size="sm" onClick={handleStartEdit}>
            <Edit3 className="h-3.5 w-3.5" />
            Edit Profile
          </Button>
        ) : null
      }
    >
      {loading ? (
        <div className="space-y-6">
          <Card className="animate-pulse h-40" />
          <Card className="animate-pulse h-64" />
        </div>
      ) : error ? (
        <ErrorState
          title="Could not load buyer profile"
          message={error}
          onRetry={fetchProfile}
        />
      ) : (
        <div className="space-y-6 max-w-4xl">
          {/* Profile Picture Card */}
          <Card>
            <ProfileImageUploader
              imageUrl={profile?.profileImageUrl}
              displayName={profile?.name || profile?.email}
              entityLabel="Profile Picture"
              onUpload={handleUploadImage}
              onRemove={handleRemoveImage}
              uploading={uploadingImage}
              uploadProgress={uploadProgress}
              removing={removingImage}
            />
          </Card>

          {/* Profile Details & Edit Form Card */}
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-navy-900">Account Details</h2>
                <p className="text-xs text-slate-500">
                  Identity fields such as email, role, and account status are secured by MarketGrid.
                </p>
              </div>
              {!editing && (
                <Button type="button" variant="outline" size="sm" onClick={handleStartEdit}>
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit Profile
                </Button>
              )}
            </div>

            {editing ? (
              <form onSubmit={handleSaveProfile} className="mt-5 space-y-5" noValidate>
                <Input
                  id="buyer-full-name"
                  label="Full Name"
                  value={nameInput}
                  onChange={(e) => {
                    setNameInput(e.target.value);
                    if (nameError) setNameError('');
                  }}
                  placeholder="Enter your full name"
                  required
                  icon={UserIcon}
                  error={nameError}
                  maxLength={100}
                />

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-navy-700">
                    <Lock className="h-3.5 w-3.5 text-slate-400" />
                    Registered Email (Read-Only)
                  </div>
                  <p className="text-sm font-medium text-navy-900">{profile?.email}</p>
                  <p className="text-xs text-slate-500">
                    Email address is tied to your signed JWT authentication identity and cannot be changed here.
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
                    <UserIcon className="h-3.5 w-3.5" />
                    Full Name
                  </dt>
                  <dd className="mt-1.5 text-sm font-bold text-navy-900">
                    {profile?.name || 'Not set'}
                  </dd>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <dt className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                    <Mail className="h-3.5 w-3.5" />
                    Email Address
                  </dt>
                  <dd className="mt-1.5 text-sm font-bold text-navy-900 break-all">
                    {profile?.email}
                  </dd>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <dt className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                    <Shield className="h-3.5 w-3.5" />
                    Account Role
                  </dt>
                  <dd className="mt-1.5">
                    <Badge variant="primary">{profile?.role || 'USER'}</Badge>
                  </dd>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <dt className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                    <Shield className="h-3.5 w-3.5" />
                    Account Status
                  </dt>
                  <dd className="mt-1.5">
                    <Badge variant={getStatusBadgeVariant(profile?.status)}>
                      {profile?.status || 'ACTIVE'}
                    </Badge>
                  </dd>
                </div>

                <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <dt className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                    <Calendar className="h-3.5 w-3.5" />
                    Account Registration Date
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
