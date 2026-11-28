import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, KeyRound, Lock, Mail, Shield } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAdminAuth } from '../context/AdminAuthContext';
import { adminAuthApi } from '../api/adminAuthApi';
import { extractAdminError } from '../utils/adminFormatters';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export function AdminLoginPage() {
  useDocumentTitle('Admin Sign In');
  const { login, isAuthenticated } = useAdminAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState(location.state?.email || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [bootstrapStatus, setBootstrapStatus] = useState({
    initialized: true,
    bootstrapEndpointEnabled: false,
  });

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/admin/dashboard', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  useEffect(() => {
    adminAuthApi
      .getBootstrapStatus()
      .then((res) => setBootstrapStatus(res))
      .catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!email.trim() || !password) {
      setErrorMsg('Administrator email and password are required.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await login({ email, password });
      toast.success(`Welcome back, ${res.admin?.name || 'Administrator'}`);
      const target = location.state?.from?.pathname;
      navigate(target && target.startsWith('/admin') ? target : '/admin/dashboard', {
        replace: true,
      });
    } catch (err) {
      const msg = extractAdminError(err, 'Invalid administrator credentials.');
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-navy-900 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center mb-8">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-electric-600 text-white shadow-lg mb-4">
          <Shield className="h-6 w-6" />
        </div>
        <p className="text-xs font-bold uppercase tracking-widest text-electric-400">
          MarketGrid Control Plane
        </p>
        <h1 className="mt-1.5 text-2xl sm:text-3xl font-extrabold text-white">
          Administrator Sign In
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Restricted portal for authorized platform administrators only.
        </p>
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="rounded-2xl border border-slate-800 bg-white p-6 sm:p-8 shadow-2xl">
          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
              >
                {errorMsg}
              </div>
            )}

            <Input
              label="Administrator Email"
              type="email"
              name="email"
              autoComplete="email"
              required
              icon={Mail}
              placeholder="admin@marketgrid.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />

            <div className="relative">
              <Input
                label="Password"
                type={showPassword ? 'text' : 'password'}
                name="password"
                autoComplete="current-password"
                required
                icon={Lock}
                placeholder="Enter administrator password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-[34px] rounded-md p-1 text-slate-400 hover:text-navy-700"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            <Button type="submit" variant="primary" size="lg" loading={submitting} className="w-full">
              Access Admin Console
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-100 space-y-2.5 text-center text-xs text-slate-500">
            <p>
              Have an admin invitation token?{' '}
              <Link
                to="/admin/signup"
                className="font-semibold text-electric-600 hover:text-electric-700"
              >
                Complete invited setup
              </Link>
            </p>
            {!bootstrapStatus.initialized && bootstrapStatus.bootstrapEndpointEnabled && (
              <p>
                First-time setup?{' '}
                <Link
                  to="/admin/signup?mode=bootstrap"
                  className="inline-flex items-center gap-1 font-semibold text-navy-800 hover:text-electric-600"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  Bootstrap initial owner
                </Link>
              </p>
            )}
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-slate-500">
          <Link to="/" className="hover:text-slate-300 transition-colors">
            &larr; Return to MarketGrid Storefront
          </Link>
        </p>
      </div>
    </div>
  );
}
