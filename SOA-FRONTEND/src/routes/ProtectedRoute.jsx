import { Navigate, Link, useLocation } from 'react-router-dom';
import { Loader2, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getRoleDashboardPath } from '../utils/jwt';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';

export function ProtectedRoute({ children, allowedRoles }) {
  const { isAuthenticated, role, initializing } = useAuth();
  const location = useLocation();

  if (initializing) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-electric-600" />
        <p className="text-sm font-medium text-slate-500">Verifying your MarketGrid session...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(role)) {
    const homeDashboard = getRoleDashboardPath(role);
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <Card className="max-w-md w-full text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 mb-4">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold text-navy-900">Access Restricted</h1>
          <p className="mt-2 text-sm text-slate-600">
            Your account role (<span className="font-semibold text-navy-800">{role}</span>) does not
            have permission to access this area.
          </p>
          <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
            <Link to={homeDashboard}>
              <Button variant="primary" className="w-full sm:w-auto">
                Go to My Dashboard
              </Button>
            </Link>
            <Link to="/products">
              <Button variant="outline" className="w-full sm:w-auto">
                Browse Marketplace
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return children;
}
