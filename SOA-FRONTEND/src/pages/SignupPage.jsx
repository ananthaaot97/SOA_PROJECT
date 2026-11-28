import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail, ShoppingBag, Store, User as UserIcon, ArrowRight } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { extractErrorMessage } from '../utils/formatters';
import { Logo } from '../components/layout/Logo';
import { Card } from '../components/common/Card';
import { Input } from '../components/common/Input';
import { Button } from '../components/common/Button';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

export function SignupPage() {
  useDocumentTitle('Create Account');
  const { signup } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const initialRole = searchParams.get('role')?.toUpperCase() === 'VENDOR' ? 'VENDOR' : 'USER';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState(initialRole);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');

  const validate = () => {
    const next = {};
    if (!name.trim() || name.trim().length < 2) {
      next.name = 'Full name must be at least 2 characters.';
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      next.email = 'Please enter a valid email address.';
    }
    if (!password || password.length < 6) {
      next.password = 'Password must be at least 6 characters.';
    }
    if (password !== confirmPassword) {
      next.confirmPassword = 'Passwords do not match.';
    }
    if (role !== 'USER' && role !== 'VENDOR') {
      next.role = 'Invalid account role selected.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    if (!validate()) return;

    setSubmitting(true);
    try {
      await signup({ name, email, password, role });
      toast.success('Account created! Please sign in to continue.');
      navigate('/login', { state: { email: email.trim() }, replace: true });
    } catch (err) {
      const message = extractErrorMessage(err, 'Could not create account. Please try again.');
      setServerError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-lg text-center mb-8">
        <div className="flex justify-center mb-5">
          <Logo />
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900">
          Create your MarketGrid account
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Join as a buyer to shop products or as a vendor to open your storefront.
        </p>
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-lg">
        <Card padding="p-6 sm:p-8">
          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            {serverError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
              >
                {serverError}
              </div>
            )}

            {/* Account Type Selector: strictly USER or VENDOR */}
            <div>
              <span className="block text-sm font-semibold text-navy-700 mb-2">
                Account Type <span className="text-rose-500">*</span>
              </span>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setRole('USER')}
                  className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all ${
                    role === 'USER'
                      ? 'border-electric-600 bg-electric-50/70 ring-2 ring-electric-600/15'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                      role === 'USER'
                        ? 'bg-electric-600 text-white'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    <ShoppingBag className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-navy-900">Buyer</p>
                    <p className="text-xs text-slate-500">Shop &amp; track orders</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setRole('VENDOR')}
                  className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all ${
                    role === 'VENDOR'
                      ? 'border-electric-600 bg-electric-50/70 ring-2 ring-electric-600/15'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                      role === 'VENDOR'
                        ? 'bg-electric-600 text-white'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    <Store className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-navy-900">Vendor</p>
                    <p className="text-xs text-slate-500">Sell &amp; manage stock</p>
                  </div>
                </button>
              </div>
              {role === 'VENDOR' && (
                <p className="mt-2 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-600">
                  Vendor onboarding is two steps: after registering and signing in, you&apos;ll
                  enter your store name to activate your vendor profile.
                </p>
              )}
            </div>

            <Input
              label="Full Name"
              type="text"
              name="name"
              autoComplete="name"
              required
              icon={UserIcon}
              placeholder="Alex Morgan"
              value={name}
              onChange={(e) => setName(e.target.value)}
              error={errors.name}
            />

            <Input
              label="Email Address"
              type="email"
              name="email"
              autoComplete="email"
              required
              icon={Mail}
              placeholder="alex@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={errors.email}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="relative">
                <Input
                  label="Password"
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  autoComplete="new-password"
                  required
                  icon={Lock}
                  placeholder="Min. 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  error={errors.password}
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

              <Input
                label="Confirm Password"
                type={showPassword ? 'text' : 'password'}
                name="confirmPassword"
                autoComplete="new-password"
                required
                icon={Lock}
                placeholder="Re-enter password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                error={errors.confirmPassword}
              />
            </div>

            <Button type="submit" variant="primary" size="lg" loading={submitting} className="w-full">
              Create {role === 'VENDOR' ? 'Vendor' : 'Buyer'} Account
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <div className="mt-6 pt-6 border-t border-slate-100 text-center text-sm text-slate-600">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-electric-600 hover:text-electric-700">
              Sign in
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
