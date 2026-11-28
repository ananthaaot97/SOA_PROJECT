import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Store } from 'lucide-react';
import toast from 'react-hot-toast';
import { vendorApi } from '../../api/vendorApi';
import { useAuth } from '../../context/AuthContext';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Card } from '../../components/common/Card';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { extractErrorMessage } from '../../utils/formatters';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export function VendorOnboardingPage() {
  useDocumentTitle('Store Onboarding');
  const { user, vendorProfile, setVendorProfile } = useAuth();
  const navigate = useNavigate();

  const [storeName, setStoreName] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const trimmed = storeName.trim();
    if (trimmed.length < 2) {
      setError('Store name must be at least 2 characters long.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await vendorApi.createVendor({ name: trimmed });
      setVendorProfile(created);
      toast.success(`Store "${created.name}" activated!`);
      navigate('/vendor/dashboard', { replace: true });
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to create vendor profile.');
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const onboardingNav = [
    { to: '/vendor/onboarding', label: 'Store Onboarding', icon: Store, end: true },
  ];

  return (
    <DashboardLayout
      title="Vendor Store Onboarding"
      subtitle="Step 2 of 2 — Create your store profile to start publishing products."
      navItems={onboardingNav}
    >
      <div className="max-w-xl mx-auto py-4">
        {vendorProfile ? (
          <Card padding="p-8" className="text-center space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h2 className="text-xl font-bold text-navy-900">Your store is already active</h2>
            <p className="text-sm text-slate-600">
              Store <strong className="text-navy-800">{vendorProfile.name}</strong> (Vendor #
              {vendorProfile.id}) is linked to <strong>{vendorProfile.email}</strong>.
            </p>
            <Button variant="primary" onClick={() => navigate('/vendor/dashboard')}>
              Go to Vendor Dashboard
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Card>
        ) : (
          <Card padding="p-6 sm:p-8">
            <div className="flex items-center gap-3 mb-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-electric-50 text-electric-600">
                <Store className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold text-navy-900">Set up your storefront</h2>
                  <Badge variant="primary">Step 2 of 2</Badge>
                </div>
                <p className="text-xs text-slate-500">
                  Linked to your vendor account: {user?.email}
                </p>
              </div>
            </div>

            <div className="mb-6 rounded-xl bg-slate-50 border border-slate-200/80 p-4 text-xs text-slate-600 space-y-1.5">
              <p className="font-semibold text-navy-800">Why is this required?</p>
              <p>
                MarketGrid&apos;s Product Service links every product to your verified Vendor ID.
                Your email is assigned automatically from your authenticated JWT.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              <Input
                label="Store Name"
                name="storeName"
                required
                icon={Store}
                placeholder="e.g. Apex Electronics Studio"
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                error={error}
                helperText="Choose a clear brand or storefront name for your MarketGrid catalog."
              />

              <Button
                type="submit"
                variant="primary"
                size="lg"
                loading={submitting}
                className="w-full"
              >
                Activate Vendor Store
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
}
