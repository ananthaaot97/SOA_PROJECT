import { useCallback, useEffect, useState } from 'react';
import { Copy, KeyRound, Mail, Plus, Save, Shield, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { adminSystemApi } from '../api/adminSystemApi';
import { adminAuthApi } from '../api/adminAuthApi';
import { useAdminAuth } from '../context/AdminAuthContext';
import { AdminLayout } from '../components/layout/AdminLayout';
import { AdminStatusBadge } from '../components/common/AdminStatusBadge';
import { AdminTable } from '../components/common/AdminTable';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { ErrorState } from '../../components/common/ErrorState';
import { extractAdminError, formatDateTime } from '../utils/adminFormatters';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export function SystemManagementPage() {
  useDocumentTitle('System & Admin Provisioning');
  const { admin: currentAdmin } = useAdminAuth();

  const [config, setConfig] = useState(null);
  const [invitations, setInvitations] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [savingConfig, setSavingConfig] = useState(false);

  // Invitation generator form
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteHours, setInviteHours] = useState('24');
  const [creatingInvite, setCreatingInvite] = useState(false);
  const [generatedToken, setGeneratedToken] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [cfg, invs, accs] = await Promise.all([
        adminSystemApi.getConfig(),
        adminAuthApi.listInvitations(),
        adminAuthApi.listAccounts(),
      ]);
      setConfig(cfg);
      setInvitations(invs);
      setAccounts(accs);
    } catch (err) {
      setError(extractAdminError(err, 'Failed to load system settings.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    if (!config) return;
    setSavingConfig(true);
    try {
      const updated = await adminSystemApi.updateConfig(config);
      setConfig(updated);
      toast.success('Platform configuration saved');
    } catch (err) {
      toast.error(extractAdminError(err, 'Failed to save configuration.'));
    } finally {
      setSavingConfig(false);
    }
  };

  const handleCreateInvitation = async (e) => {
    e.preventDefault();
    setCreatingInvite(true);
    setGeneratedToken('');
    try {
      const res = await adminAuthApi.createInvitation({
        email: inviteEmail,
        expiresInHours: inviteHours,
      });
      setGeneratedToken(res.invitationToken);
      setInvitations((prev) => [res.invitation, ...prev]);
      setInviteEmail('');
      toast.success('One-time admin invitation generated');
    } catch (err) {
      toast.error(extractAdminError(err, 'Could not generate invitation.'));
    } finally {
      setCreatingInvite(false);
    }
  };

  const handleRevokeInvite = async (invId) => {
    try {
      const updated = await adminAuthApi.revokeInvitation(invId);
      setInvitations((prev) => prev.map((i) => (i.id === invId ? updated : i)));
      toast.success('Invitation revoked');
    } catch (err) {
      toast.error(extractAdminError(err, 'Failed to revoke invitation.'));
    }
  };

  const handleToggleAdminStatus = async (account) => {
    const nextStatus = account.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      const updated = await adminAuthApi.updateAccountStatus(account.id, nextStatus);
      setAccounts((prev) => prev.map((a) => (a.id === account.id ? updated : a)));
      toast.success(`Admin ${account.email} is now ${nextStatus}`);
    } catch (err) {
      toast.error(extractAdminError(err, 'Failed to update admin status.'));
    }
  };

  const copyToken = async () => {
    if (!generatedToken) return;
    await navigator.clipboard.writeText(generatedToken);
    toast.success('Invitation token copied to clipboard');
  };

  const inviteColumns = [
    { key: 'id', label: 'ID', render: (i) => <span className="font-bold">#{i.id}</span> },
    {
      key: 'email',
      label: 'Target Email',
      render: (i) => i.email || <span className="text-slate-400">Any email</span>,
    },
    { key: 'createdBy', label: 'Issued By' },
    {
      key: 'expiresAt',
      label: 'Expires',
      render: (i) => <span className="text-xs">{formatDateTime(i.expiresAt)}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      render: (i) => <AdminStatusBadge status={i.status} showDot />,
    },
    {
      key: 'actions',
      label: 'Action',
      headerClass: 'text-right',
      render: (i) =>
        i.status === 'ACTIVE' ? (
          <div className="text-right">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => handleRevokeInvite(i.id)}
              className="text-rose-600 hover:bg-rose-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Revoke
            </Button>
          </div>
        ) : (
          <span className="block text-right text-xs text-slate-400">—</span>
        ),
    },
  ];

  const adminColumns = [
    { key: 'id', label: 'ID', render: (a) => <span className="font-bold">#{a.id}</span> },
    { key: 'name', label: 'Name', render: (a) => <span className="font-semibold">{a.name}</span> },
    { key: 'email', label: 'Email' },
    {
      key: 'lastLoginAt',
      label: 'Last Login',
      render: (a) => <span className="text-xs">{formatDateTime(a.lastLoginAt)}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      render: (a) => <AdminStatusBadge status={a.status} showDot />,
    },
    {
      key: 'actions',
      label: 'Action',
      headerClass: 'text-right',
      render: (a) => (
        <div className="text-right">
          {Number(a.id) === Number(currentAdmin?.id) ? (
            <span className="text-xs font-semibold text-slate-400">Current Session</span>
          ) : (
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleToggleAdminStatus(a)}
            >
              {a.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <AdminLayout
      title="System & Admin Provisioning"
      subtitle="Manage safe platform settings, generate one-time admin invitations, and govern admin accounts."
    >
      {error ? (
        <ErrorState title="System settings unavailable" message={error} onRetry={loadAll} />
      ) : loading ? (
        <div className="h-64 rounded-2xl border border-slate-200 bg-white animate-pulse" />
      ) : (
        <div className="space-y-8">
          {/* Platform Configuration */}
          {config && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
              <h2 className="text-base font-bold text-navy-900 mb-1">
                Marketplace Platform Settings
              </h2>
              <p className="text-xs text-slate-500 mb-5">
                Last updated by {config.updatedBy || 'system'} · {formatDateTime(config.updatedAt)}
              </p>

              <form onSubmit={handleSaveConfig} className="space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Input
                    label="Platform Name"
                    value={config.platformName || ''}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, platformName: e.target.value }))
                    }
                    required
                  />
                  <Input
                    label="Support Contact Email"
                    type="email"
                    icon={Mail}
                    value={config.supportEmail || ''}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, supportEmail: e.target.value }))
                    }
                    required
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                  <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="text-sm font-bold text-navy-900">Maintenance Mode</span>
                      <input
                        type="checkbox"
                        checked={Boolean(config.maintenanceMode)}
                        onChange={(e) =>
                          setConfig((prev) => ({ ...prev, maintenanceMode: e.target.checked }))
                        }
                        className="h-4 w-4 rounded border-slate-300 text-electric-600 focus:ring-electric-600"
                      />
                    </label>
                    <Input
                      label="Maintenance Notice"
                      value={config.maintenanceMessage || ''}
                      onChange={(e) =>
                        setConfig((prev) => ({ ...prev, maintenanceMessage: e.target.value }))
                      }
                    />
                  </div>

                  <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="text-sm font-bold text-navy-900">
                        Marketplace Announcement
                      </span>
                      <input
                        type="checkbox"
                        checked={Boolean(config.announcementEnabled)}
                        onChange={(e) =>
                          setConfig((prev) => ({
                            ...prev,
                            announcementEnabled: e.target.checked,
                          }))
                        }
                        className="h-4 w-4 rounded border-slate-300 text-electric-600 focus:ring-electric-600"
                      />
                    </label>
                    <Input
                      label="Announcement Banner Text"
                      value={config.announcementText || ''}
                      onChange={(e) =>
                        setConfig((prev) => ({ ...prev, announcementText: e.target.value }))
                      }
                      placeholder="e.g. Scheduled inventory sync tonight at 11 PM UTC"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <Button type="submit" variant="primary" loading={savingConfig}>
                    <Save className="h-4 w-4" />
                    Save Configuration
                  </Button>
                </div>
              </form>
            </div>
          )}

          {/* One-Time Admin Invitations */}
          <div className="rounded-2xl border border-slate-200 bg-white shadow-card overflow-hidden">
            <div className="p-6 border-b border-slate-100">
              <div className="flex items-center gap-2 mb-1">
                <KeyRound className="h-4 w-4 text-electric-600" />
                <h2 className="text-base font-bold text-navy-900">
                  Admin Invitation Provisioning
                </h2>
              </div>
              <p className="text-xs text-slate-500 mb-5">
                Generate expiring, single-use invitation tokens. Only SHA-256 hashes are persisted
                in PostgreSQL.
              </p>

              <form
                onSubmit={handleCreateInvitation}
                className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
              >
                <div className="sm:col-span-6">
                  <Input
                    label="Restrict to Email (optional)"
                    type="email"
                    placeholder="new-admin@marketgrid.com"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-sm font-semibold text-navy-700 mb-1.5">
                    Expires In
                  </label>
                  <select
                    value={inviteHours}
                    onChange={(e) => setInviteHours(e.target.value)}
                    className="w-full h-[42px] rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-electric-600 focus:outline-none"
                  >
                    <option value="1">1 hour</option>
                    <option value="12">12 hours</option>
                    <option value="24">24 hours</option>
                    <option value="72">72 hours</option>
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <Button
                    type="submit"
                    variant="primary"
                    loading={creatingInvite}
                    className="w-full h-[42px]"
                  >
                    <Plus className="h-4 w-4" />
                    Generate Invite
                  </Button>
                </div>
              </form>

              {generatedToken && (
                <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-emerald-800">
                      One-Time Invitation Token (shown once — copy now):
                    </p>
                    <code className="mt-1 block text-xs font-mono text-navy-900 break-all">
                      {generatedToken}
                    </code>
                  </div>
                  <Button size="sm" variant="outline" onClick={copyToken} className="shrink-0">
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </Button>
                </div>
              )}
            </div>

            <AdminTable
              columns={inviteColumns}
              rows={invitations}
              emptyMessage="No admin invitations generated yet."
            />
          </div>

          {/* Administrator Accounts */}
          <div className="rounded-2xl border border-slate-200 bg-white shadow-card overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
              <Shield className="h-4 w-4 text-electric-600" />
              <div>
                <h2 className="text-base font-bold text-navy-900">Administrator Accounts</h2>
                <p className="text-xs text-slate-500">
                  Manage active status for provisioned administrators
                </p>
              </div>
            </div>
            <AdminTable
              columns={adminColumns}
              rows={accounts}
              emptyMessage="No administrator accounts found."
            />
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
