import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  IndianRupee,
  LayoutDashboard,
  Loader2,
  Package,
  Plus,
  Store,
  UserCog,
} from 'lucide-react';
import { productApi } from '../../api/productApi';
import { useAuth } from '../../context/AuthContext';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { StatCard } from '../../components/dashboard/StatCard';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/ErrorState';
import { StatCardSkeleton, TableRowSkeleton } from '../../components/common/Skeleton';
import { extractErrorMessage, formatCurrency, getStockStatus } from '../../utils/formatters';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export const VENDOR_NAV_ITEMS = [
  { to: '/vendor/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/vendor/products', label: 'My Products', icon: Package, end: true },
  { to: '/vendor/products/new', label: 'Add Product', icon: Plus },
  { to: '/vendor/profile', label: 'Profile', icon: UserCog },
];

export function VendorDashboard() {
  useDocumentTitle('Vendor Dashboard');
  const { vendorProfile, vendorLoading, user, refreshVendorProfile } = useAuth();

  const [products, setProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [error, setError] = useState('');
  const [profileError, setProfileError] = useState('');

  const loadVendorData = useCallback(async () => {
    if (!user?.email) return;
    setProfileError('');
    setError('');

    let activeProfile = vendorProfile;
    if (!activeProfile) {
      try {
        activeProfile = await refreshVendorProfile(user.email);
      } catch (err) {
        setProfileError(extractErrorMessage(err, 'Could not verify vendor profile.'));
        setLoadingProducts(false);
        return;
      }
    }

    if (!activeProfile) {
      setLoadingProducts(false);
      return;
    }

    setLoadingProducts(true);
    try {
      const allProducts = await productApi.getAllProducts();
      const mine = allProducts
        .filter((p) => Number(p.vendorId) === Number(activeProfile.id))
        .sort((a, b) => Number(b.id) - Number(a.id));
      setProducts(mine);
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not load your product catalog.'));
    } finally {
      setLoadingProducts(false);
    }
  }, [user?.email, vendorProfile, refreshVendorProfile]);

  useEffect(() => {
    loadVendorData();
  }, [loadVendorData]);

  const metrics = useMemo(() => {
    const totalProducts = products.length;
    const totalUnits = products.reduce((sum, p) => sum + Number(p.quantity || 0), 0);
    const inventoryValue = products.reduce(
      (sum, p) => sum + Number(p.price || 0) * Number(p.quantity || 0),
      0
    );
    const lowStockCount = products.filter((p) => Number(p.quantity || 0) <= 5).length;
    return { totalProducts, totalUnits, inventoryValue, lowStockCount };
  }, [products]);

  if (vendorLoading) {
    return (
      <DashboardLayout title="Vendor Hub" navItems={VENDOR_NAV_ITEMS}>
        <div className="py-16 flex flex-col items-center gap-3">
          <Loader2 className="h-7 w-7 animate-spin text-electric-600" />
          <p className="text-sm text-slate-500">Checking your vendor store profile...</p>
        </div>
      </DashboardLayout>
    );
  }

  if (profileError) {
    return (
      <DashboardLayout title="Vendor Hub" navItems={VENDOR_NAV_ITEMS}>
        <ErrorState
          title="Unable to verify store profile"
          message={profileError}
          onRetry={loadVendorData}
        />
      </DashboardLayout>
    );
  }

  if (!vendorProfile) {
    return <Navigate to="/vendor/onboarding" replace />;
  }

  return (
    <DashboardLayout
      title={vendorProfile.name || 'Vendor Dashboard'}
      subtitle={`Storefront #${vendorProfile.id} · ${vendorProfile.email}`}
      navItems={VENDOR_NAV_ITEMS}
      actions={
        <Link to="/vendor/products/new">
          <Button size="sm" variant="primary">
            <Plus className="h-4 w-4" />
            Add Product
          </Button>
        </Link>
      }
    >
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 mb-8">
        {loadingProducts ? (
          Array.from({ length: 4 }).map((_, idx) => <StatCardSkeleton key={idx} />)
        ) : (
          <>
            <StatCard
              label="Total Products"
              value={metrics.totalProducts}
              helper="Active catalog SKUs"
              icon={Package}
              tone="electric"
            />
            <StatCard
              label="Total Stock Units"
              value={metrics.totalUnits}
              helper="Available inventory"
              icon={Boxes}
              tone="navy"
            />
            <StatCard
              label="Inventory Value"
              value={formatCurrency(metrics.inventoryValue)}
              helper="Current retail valuation"
              icon={IndianRupee}
              tone="emerald"
            />
            <StatCard
              label="Low / Out of Stock"
              value={metrics.lowStockCount}
              helper="Items with <= 5 units"
              icon={AlertTriangle}
              tone="amber"
            />
          </>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Product Snapshot */}
        <div className="lg:col-span-8">
          <Card padding="p-0" className="overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-navy-900">Inventory Overview</h2>
                <p className="text-xs text-slate-500">
                  Latest products linked to Vendor #{vendorProfile.id}
                </p>
              </div>
              <Link
                to="/vendor/products"
                className="text-xs font-semibold text-electric-600 hover:text-electric-700 inline-flex items-center gap-1"
              >
                Manage all
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {error ? (
              <div className="p-6">
                <ErrorState message={error} onRetry={loadVendorData} />
              </div>
            ) : loadingProducts ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <tbody className="divide-y divide-slate-100">
                    <TableRowSkeleton cols={4} />
                    <TableRowSkeleton cols={4} />
                    <TableRowSkeleton cols={4} />
                  </tbody>
                </table>
              </div>
            ) : products.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={Package}
                  title="Your storefront has no products yet"
                  description="Add your first product to make it visible on the MarketGrid marketplace."
                  action={
                    <Link to="/vendor/products/new">
                      <Button size="sm" variant="primary">
                        <Plus className="h-4 w-4" />
                        Add First Product
                      </Button>
                    </Link>
                  }
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500 border-b border-slate-100">
                    <tr>
                      <th className="px-6 py-3">Product</th>
                      <th className="px-6 py-3">Price</th>
                      <th className="px-6 py-3">Stock</th>
                      <th className="px-6 py-3">Status</th>
                      <th className="px-6 py-3 text-right">Edit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {products.slice(0, 6).map((item) => {
                      const stock = getStockStatus(item.quantity);
                      return (
                        <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="px-6 py-3.5">
                            <p className="font-semibold text-navy-900">{item.name}</p>
                            <p className="text-xs text-slate-400">ID #{item.id}</p>
                          </td>
                          <td className="px-6 py-3.5 font-semibold text-navy-800 tabular-nums">
                            {formatCurrency(item.price)}
                          </td>
                          <td className="px-6 py-3.5 font-bold text-navy-800 tabular-nums">
                            {item.quantity}
                          </td>
                          <td className="px-6 py-3.5">
                            <Badge variant={stock.variant}>{stock.label}</Badge>
                          </td>
                          <td className="px-6 py-3.5 text-right">
                            <Link
                              to={`/vendor/products/${item.id}/edit`}
                              className="text-xs font-semibold text-electric-600 hover:text-electric-700"
                            >
                              Edit &rarr;
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

        {/* Store Profile Card */}
        <div className="lg:col-span-4 space-y-6">
          <Card padding="p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-electric-50 text-electric-600">
                <Store className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-navy-900 truncate">
                  {vendorProfile.name}
                </h2>
                <p className="text-xs text-slate-500 truncate">Verified Vendor Profile</p>
              </div>
            </div>

            <dl className="space-y-2.5 text-sm border-t border-slate-100 pt-4">
              <div className="flex justify-between">
                <dt className="text-slate-500">Vendor ID</dt>
                <dd className="font-bold text-navy-900 tabular-nums">#{vendorProfile.id}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500 shrink-0">Email</dt>
                <dd className="font-medium text-navy-800 truncate">{vendorProfile.email}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Status</dt>
                <dd>
                  <Badge variant="success">Active Store</Badge>
                </dd>
              </div>
            </dl>
          </Card>

          <Card padding="p-6" className="space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Store Actions
            </h2>
            <Link to="/vendor/products" className="block">
              <Button variant="outline" className="w-full justify-between">
                <span>Manage Inventory &amp; Stock</span>
                <ArrowRight className="h-4 w-4 text-slate-400" />
              </Button>
            </Link>
            <Link to="/vendor/products/new" className="block">
              <Button variant="primary" className="w-full justify-between">
                <span>Create New Product</span>
                <Plus className="h-4 w-4" />
              </Button>
            </Link>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}
