import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail, ArrowRight } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { adminAuthApi } from '../admin/api/adminAuthApi';
import { ADMIN_TOKEN_STORAGE_KEY, isAdminTokenValid } from '../admin/utils/adminJwt';
import { getRoleDashboardPath } from '../utils/jwt';
import { extractErrorMessage } from '../utils/formatters';
import { Logo } from '../components/layout/Logo';
import { Card } from '../components/common/Card';
import { Input } from '../components/common/Input';
import { Button } from '../components/common/Button';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

export function LoginPage() {
  useDocumentTitle('Sign In');
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState(location.state?.email || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!email.trim() || !password) {
      setErrorMsg('Please enter both your email address and password.');
      return;
    }

    setSubmitting(true);
    try {
      const { user } = await login({ email, password });
      const role = user?.role;
      toast.success(`Welcome back${user?.name ? `, ${user.name}` : ''}!`);

      const redirectPath = location.state?.from?.pathname;
      const defaultPath = getRoleDashboardPath(role);
      navigate(redirectPath && redirectPath !== '/login' ? redirectPath : defaultPath, {
        replace: true,
      });
    } catch (err) {
      const status = err.response?.status;
      if (status !== 403) {
        try {
          const adminRes = await adminAuthApi.login({ email, password });
          if (adminRes?.token && isAdminTokenValid(adminRes.token)) {
            localStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, adminRes.token);
            toast.success(`Welcome back, ${adminRes.admin?.name || 'Administrator'}!`);
            navigate('/admin/dashboard', { replace: true });
            return;
          }
        } catch (adminErr) {
          if (adminErr.response?.status === 403) {
            const adminMsg =
              adminErr.response?.data?.error || 'Administrator account is inactive.';
            setErrorMsg(adminMsg);
            toast.error(adminMsg);
            return;
          }
        }
      }

      const message = extractErrorMessage(err, 'Invalid email or password.');
      setErrorMsg(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center mb-8">
        <div className="flex justify-center mb-5">
          <Logo />
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900">Sign in to MarketGrid</h1>
        <p className="mt-2 text-sm text-slate-600">
          Access your buyer orders, vendor storefront, or admin console.
        </p>
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <Card padding="p-6 sm:p-8">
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
              label="Email address"
              type="email"
              name="email"
              autoComplete="email"
              required
              icon={Mail}
              placeholder="you@example.com"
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
                placeholder="Enter your password"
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
              Sign In
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <div className="mt-6 pt-6 border-t border-slate-100 text-center space-y-2 text-sm text-slate-600">
            <p>
              New to MarketGrid?{' '}
              <Link to="/signup" className="font-semibold text-electric-600 hover:text-electric-700">
                Create an account
              </Link>
            </p>
            <p className="text-xs text-slate-500">
              Administrator?{' '}
              <Link to="/admin/login" className="font-semibold text-navy-700 hover:text-electric-600">
                Admin Portal
              </Link>
              {' · '}
              <Link to="/admin/signup" className="font-semibold text-navy-700 hover:text-electric-600">
                Invitation Setup
              </Link>
            </p>
          </div>
        </Card>

        <p className="mt-6 text-center text-xs text-slate-500">
          <Link to="/products" className="hover:text-navy-800 font-medium">
            &larr; Continue browsing public marketplace
          </Link>
        </p>
      </div>
    </div>
  );
}
