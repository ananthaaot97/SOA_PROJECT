import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Shield,
  Ticket,
  User as UserIcon,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { adminAuthApi } from '../api/adminAuthApi';
import { useAdminAuth } from '../context/AdminAuthContext';
import { evaluatePasswordStrength, extractAdminError } from '../utils/adminFormatters';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export function AdminSignupPage() {
  useDocumentTitle('Admin Invitation Setup');
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { signupWithInvitation, bootstrapOwner, isAuthenticated } = useAdminAuth();

  const initialToken = searchParams.get('token') || '';
  const requestedBootstrap = searchParams.get('mode') === 'bootstrap';

  const [bootstrapStatus, setBootstrapStatus] = useState({
    initialized: true,
    bootstrapEndpointEnabled: false,
  });
  const [bootstrapMode, setBootstrapMode] = useState(false);

  const [invitationToken, setInvitationToken] = useState(initialToken);
  const [bootstrapSecret, setBootstrapSecret] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [verifyingInvite, setVerifyingInvite] = useState(false);
  const [inviteCheck, setInviteCheck] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/admin/dashboard', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  useEffect(() => {
    adminAuthApi
      .getBootstrapStatus()
      .then((res) => {
        setBootstrapStatus(res);
        if (requestedBootstrap && !res.initialized && res.bootstrapEndpointEnabled) {
          setBootstrapMode(true);
        }
      })
      .catch(() => {});
  }, [requestedBootstrap]);

  const strength = evaluatePasswordStrength(password);

  const handleVerifyInvitation = async () => {
    setServerError('');
    if (!invitationToken.trim()) {
      setErrors((prev) => ({ ...prev, invitationToken: 'Enter your invitation token first.' }));
      return;
    }
    setVerifyingInvite(true);
    setInviteCheck(null);
    try {
      const res = await adminAuthApi.validateInvitation({ invitationToken, email });
      setInviteCheck(res);
      if (res.restrictedEmail && !email.trim()) {
        setEmail(res.restrictedEmail);
      }
      toast.success('Invitation token verified');
    } catch (err) {
      const msg = extractAdminError(err, 'Invalid or expired invitation token.');
      setInviteCheck({ valid: false, error: msg });
      toast.error(msg);
    } finally {
      setVerifyingInvite(false);
    }
  };

  const validate = () => {
    const next = {};
    if (bootstrapMode) {
      if (!bootstrapSecret.trim()) next.bootstrapSecret = 'Bootstrap secret is required.';
    } else if (!invitationToken.trim()) {
      next.invitationToken = 'A valid administrator invitation token is required.';
    }

    if (!name.trim() || name.trim().length < 2) {
      next.name = 'Full name must be at least 2 characters.';
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      next.email = 'Valid email address is required.';
    }
    if (!strength.valid) {
      next.password = 'Password must be 8+ chars with uppercase, lowercase, and a number.';
    }
    if (password !== confirmPassword) {
      next.confirmPassword = 'Passwords do not match.';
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
      if (bootstrapMode) {
        await bootstrapOwner({ bootstrapSecret, name, email, password });
        toast.success('Initial platform administrator provisioned!');
      } else {
        await signupWithInvitation({ invitationToken, name, email, password });
        toast.success('Administrator account activated!');
      }
      navigate('/admin/dashboard', { replace: true });
    } catch (err) {
      const msg = extractAdminError(err, 'Unable to register administrator account.');
      setServerError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-navy-900 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-lg text-center mb-8">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-electric-600 text-white shadow-lg mb-4">
          <Shield className="h-6 w-6" />
        </div>
        <p className="text-xs font-bold uppercase tracking-widest text-electric-400">
          Invitation-Only Provisioning
        </p>
        <h1 className="mt-1.5 text-2xl sm:text-3xl font-extrabold text-white">
          {bootstrapMode ? 'Bootstrap Platform Owner' : 'Administrator Registration'}
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          {bootstrapMode
            ? 'One-time setup using the server-side bootstrap secret.'
            : 'Public registration is disabled. A valid one-time invitation token is required.'}
        </p>
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-lg">
        <div className="rounded-2xl border border-slate-800 bg-white p-6 sm:p-8 shadow-2xl">
          {!bootstrapStatus.initialized && bootstrapStatus.bootstrapEndpointEnabled && (
            <div className="mb-5 flex items-center justify-between rounded-xl border border-electric-200 bg-electric-50 px-4 py-2.5 text-xs">
              <span className="font-semibold text-electric-800">
                {bootstrapMode
                  ? 'Initial Bootstrap Mode Active'
                  : 'No administrators exist yet.'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setBootstrapMode((prev) => !prev);
                  setServerError('');
                  setErrors({});
                }}
                className="font-bold text-electric-700 hover:underline"
              >
                {bootstrapMode ? 'Use Invitation Token' : 'Switch to Bootstrap'}
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {serverError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
              >
                {serverError}
              </div>
            )}

            {bootstrapMode ? (
              <Input
                label="Server Bootstrap Secret"
                type="password"
                required
                icon={KeyRound}
                placeholder="Enter MARKETGRID_ADMIN_BOOTSTRAP_SECRET"
                value={bootstrapSecret}
                onChange={(e) => setBootstrapSecret(e.target.value)}
                error={errors.bootstrapSecret}
              />
            ) : (
              <div className="space-y-2">
                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <Input
                      label="Invitation Token"
                      type="text"
                      required
                      icon={Ticket}
                      placeholder="mgadm_..."
                      value={invitationToken}
                      onChange={(e) => {
                        setInvitationToken(e.target.value);
                        setInviteCheck(null);
                      }}
                      error={errors.invitationToken}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleVerifyInvitation}
                    loading={verifyingInvite}
                    className="h-[42px] shrink-0"
                  >
                    Verify
                  </Button>
                </div>
                {inviteCheck?.valid && (
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Valid invitation
                    {inviteCheck.restrictedEmail
                      ? ` (locked to ${inviteCheck.restrictedEmail})`
                      : ''}
                  </p>
                )}
                {inviteCheck && !inviteCheck.valid && (
                  <p className="text-xs font-medium text-rose-600">{inviteCheck.error}</p>
                )}
              </div>
            )}

            <Input
              label="Full Name"
              type="text"
              required
              icon={UserIcon}
              placeholder="Jordan Taylor"
              value={name}
              onChange={(e) => setName(e.target.value)}
              error={errors.name}
            />

            <Input
              label="Administrator Email"
              type="email"
              required
              icon={Mail}
              placeholder="jordan@marketgrid.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={errors.email}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="relative">
                <Input
                  label="Password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  icon={Lock}
                  placeholder="Min. 8 chars"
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
                required
                icon={Lock}
                placeholder="Re-enter password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                error={errors.confirmPassword}
              />
            </div>

            {/* Password strength rules */}
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 grid grid-cols-2 gap-1.5 text-[11px]">
              <span className={strength.checks.length ? 'text-emerald-700 font-semibold' : 'text-slate-500'}>
                {strength.checks.length ? '✓' : '•'} 8+ characters
              </span>
              <span className={strength.checks.upper ? 'text-emerald-700 font-semibold' : 'text-slate-500'}>
                {strength.checks.upper ? '✓' : '•'} Uppercase letter
              </span>
              <span className={strength.checks.lower ? 'text-emerald-700 font-semibold' : 'text-slate-500'}>
                {strength.checks.lower ? '✓' : '•'} Lowercase letter
              </span>
              <span className={strength.checks.digit ? 'text-emerald-700 font-semibold' : 'text-slate-500'}>
                {strength.checks.digit ? '✓' : '•'} Number (0-9)
              </span>
            </div>

            <Button type="submit" variant="primary" size="lg" loading={submitting} className="w-full">
              {bootstrapMode ? 'Create Platform Owner' : 'Activate Admin Account'}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-100 text-center text-xs text-slate-500">
            Already provisioned?{' '}
            <Link to="/admin/login" className="font-semibold text-electric-600 hover:text-electric-700">
              Sign in to Admin Portal
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
