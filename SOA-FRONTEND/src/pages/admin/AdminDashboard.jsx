import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Boxes,
  IndianRupee,
  Info,
  LayoutDashboard,
  Package,
  ShoppingBag,
  Store,
  Users,
} from 'lucide-react';
import { vendorApi } from '../../api/vendorApi';
import { productApi } from '../../api/productApi';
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

export const ADMIN_NAV_ITEMS = [
  { to: '/admin/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/vendors', label: 'Vendors & Stores', icon: Users },
  { to: '/products', label: 'Public Catalog', icon: ShoppingBag },
];

export function AdminDashboard() {
  useDocumentTitle('Admin Console');
  const [vendors, setVendors] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [vendorList, productList] = await Promise.all([
        vendorApi.getAllVendors(),
        productApi.getAllProducts(),
      ]);
      setVendors(vendorList);
      setProducts(productList);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load marketplace admin data.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const metrics = useMemo(() => {
    const totalVendors = vendors.length;
    const totalProducts = products.length;
    const totalUnits = products.reduce((sum, p) => sum + Number(p.quantity || 0), 0);
    const catalogValue = products.reduce(
      (sum, p) => sum + Number(p.price || 0) * Number(p.quantity || 0),
      0
    );
    const lowStock = products.filter((p) => Number(p.quantity || 0) <= 5).length;
    return { totalVendors, totalProducts, totalUnits, catalogValue, lowStock };
  }, [vendors, products]);

  const productCountByVendor = useMemo(() => {
    const counts = new Map();
    products.forEach((p) => {
      const vid = Number(p.vendorId);
      counts.set(vid, (counts.get(vid) || 0) + 1);
    });
    return counts;
  }, [products]);

  return (
    <DashboardLayout
      title="Admin Console"
      subtitle="Monitor registered vendors, catalog inventory, and marketplace health."
      navItems={ADMIN_NAV_ITEMS}
      actions={
        <Link to="/admin/vendors">
          <Button size="sm" variant="primary">
            <Store className="h-4 w-4" />
            Manage Vendors
          </Button>
        </Link>
      }
    >
      {/* Marketplace Stats derived from real APIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 mb-8">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => <StatCardSkeleton key={i} />)
        ) : (
          <>
            <StatCard
              label="Registered Vendors"
              value={metrics.totalVendors}
              helper="From GET /vendors"
              icon={Store}
              tone="electric"
            />
            <StatCard
              label="Catalog Products"
              value={metrics.totalProducts}
              helper={`${metrics.lowStock} low or out of stock`}
              icon={Package}
              tone="navy"
            />
            <StatCard
              label="Total Inventory Units"
              value={metrics.totalUnits}
              helper="Across all active listings"
              icon={Boxes}
              tone="amber"
            />
            <StatCard
              label="Catalog Valuation"
              value={formatCurrency(metrics.catalogValue)}
              helper="Price × available quantity"
              icon={IndianRupee}
              tone="emerald"
            />
          </>
        )}
      </div>

      {error ? (
        <ErrorState title="Could not load admin overview" message={error} onRetry={fetchOverview} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Vendors Snapshot */}
          <div className="lg:col-span-6">
            <Card padding="p-0" className="overflow-hidden">
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
                <div>
                  <h2 className="text-base font-bold text-navy-900">Vendor Directory</h2>
                  <p className="text-xs text-slate-500">Registered store profiles</p>
                </div>
                <Link
                  to="/admin/vendors"
                  className="text-xs font-semibold text-electric-600 hover:text-electric-700 inline-flex items-center gap-1"
                >
                  View all
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {loading ? (
                <table className="w-full">
                  <tbody className="divide-y divide-slate-100">
                    <TableRowSkeleton cols={3} />
                    <TableRowSkeleton cols={3} />
                    <TableRowSkeleton cols={3} />
                  </tbody>
                </table>
              ) : vendors.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    icon={Store}
                    title="No vendors registered"
                    description="Vendors will appear here after completing step-2 store onboarding."
                  />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500 border-b border-slate-100">
                      <tr>
                        <th className="px-6 py-3">Store</th>
                        <th className="px-6 py-3">Email</th>
                        <th className="px-6 py-3 text-right">Products</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {vendors.slice(0, 6).map((vendor) => (
                        <tr key={vendor.id} className="hover:bg-slate-50/70">
                          <td className="px-6 py-3.5">
                            <p className="font-bold text-navy-900">{vendor.name}</p>
                            <p className="text-xs text-slate-400">Vendor #{vendor.id}</p>
                          </td>
                          <td className="px-6 py-3.5 text-slate-600">{vendor.email}</td>
                          <td className="px-6 py-3.5 text-right font-bold text-navy-900 tabular-nums">
                            {productCountByVendor.get(Number(vendor.id)) || 0}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </div>

          {/* Public Catalog Overview */}
          <div className="lg:col-span-6">
            <Card padding="p-0" className="overflow-hidden">
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
                <div>
                  <h2 className="text-base font-bold text-navy-900">Catalog Snapshot</h2>
                  <p className="text-xs text-slate-500">Latest marketplace listings</p>
                </div>
                <Link
                  to="/products"
                  className="text-xs font-semibold text-electric-600 hover:text-electric-700 inline-flex items-center gap-1"
                >
                  Open catalog
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {loading ? (
                <table className="w-full">
                  <tbody className="divide-y divide-slate-100">
                    <TableRowSkeleton cols={4} />
                    <TableRowSkeleton cols={4} />
                    <TableRowSkeleton cols={4} />
                  </tbody>
                </table>
              ) : products.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    icon={Package}
                    title="No catalog products"
                    description="No vendors have published products yet."
                  />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500 border-b border-slate-100">
                      <tr>
                        <th className="px-6 py-3">Product</th>
                        <th className="px-6 py-3">Vendor</th>
                        <th className="px-6 py-3">Price</th>
                        <th className="px-6 py-3">Stock</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {[...products]
                        .sort((a, b) => Number(b.id) - Number(a.id))
                        .slice(0, 6)
                        .map((item) => {
                          const stock = getStockStatus(item.quantity);
                          return (
                            <tr key={item.id} className="hover:bg-slate-50/70">
                              <td className="px-6 py-3.5 font-semibold text-navy-900">
                                {item.name}
                              </td>
                              <td className="px-6 py-3.5 text-slate-500 tabular-nums">
                                #{item.vendorId}
                              </td>
                              <td className="px-6 py-3.5 font-semibold text-navy-800 tabular-nums">
                                {formatCurrency(item.price)}
                              </td>
                              <td className="px-6 py-3.5">
                                <Badge variant={stock.variant}>{item.quantity}</Badge>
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

          {/* Transparent Backend Scope Notice */}
          <div className="lg:col-span-12">
            <Card padding="p-5" className="bg-slate-50/80 border-slate-200">
              <div className="flex items-start gap-3">
                <Info className="h-5 w-5 text-electric-600 shrink-0 mt-0.5" />
                <div className="text-xs sm:text-sm text-slate-600 space-y-1">
                  <p className="font-bold text-navy-800">
                    Global Order Analytics Unavailable in Current Backend API
                  </p>
                  <p>
                    The Order Service exposes buyer-scoped endpoints (<code>GET /orders</code>{' '}
                    requires <code>USER</code> authority). Platform-wide order volume and revenue
                    metrics are not exposed by the backend and are intentionally omitted here.
                  </p>
                </div>
              </div>
            </Card>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
