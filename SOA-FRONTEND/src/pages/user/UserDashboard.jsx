import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ClipboardList,
  IndianRupee,
  LayoutDashboard,
  Package,
  ShoppingBag,
  ShoppingCart,
  User as UserIcon,
} from 'lucide-react';
import { orderApi } from '../../api/orderApi';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { StatCard } from '../../components/dashboard/StatCard';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/ErrorState';
import { StatCardSkeleton, TableRowSkeleton } from '../../components/common/Skeleton';
import { extractErrorMessage, formatCurrency } from '../../utils/formatters';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export const USER_NAV_ITEMS = [
  { to: '/user/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/user/orders', label: 'My Orders', icon: ClipboardList },
  { to: '/cart', label: 'Shopping Cart', icon: ShoppingCart },
  { to: '/products', label: 'Browse Catalog', icon: ShoppingBag },
  { to: '/user/profile', label: 'Profile', icon: UserIcon },
];

export function UserDashboard() {
  useDocumentTitle('Buyer Dashboard');
  const { user } = useAuth();
  const { itemCount, subtotal } = useCart();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await orderApi.getMyOrders();
      setOrders([...data].sort((a, b) => Number(b.id) - Number(a.id)));
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load your order history.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const stats = useMemo(() => {
    const totalOrders = orders.length;
    const totalSpend = orders.reduce((sum, o) => sum + Number(o.totalPrice || 0), 0);
    const totalUnits = orders.reduce((sum, o) => sum + Number(o.quantity || 0), 0);
    return { totalOrders, totalSpend, totalUnits };
  }, [orders]);

  const recentOrders = orders.slice(0, 5);

  return (
    <DashboardLayout
      title={`Welcome back${user?.name ? `, ${user.name}` : ''}`}
      subtitle="Manage your cart, inspect order confirmations, and explore the marketplace."
      navItems={USER_NAV_ITEMS}
      actions={
        <Link to="/products">
          <Button size="sm" variant="primary">
            <ShoppingBag className="h-4 w-4" />
            Browse Products
          </Button>
        </Link>
      }
    >
      {/* KPI Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 mb-8">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => <StatCardSkeleton key={i} />)
        ) : (
          <>
            <StatCard
              label="Total Orders"
              value={stats.totalOrders}
              helper="Confirmed placements"
              icon={ClipboardList}
              tone="electric"
            />
            <StatCard
              label="Total Spend"
              value={formatCurrency(stats.totalSpend)}
              helper="Across placed orders"
              icon={IndianRupee}
              tone="emerald"
            />
            <StatCard
              label="Units Purchased"
              value={stats.totalUnits}
              helper="Cumulative item count"
              icon={Package}
              tone="navy"
            />
            <StatCard
              label="Active Cart"
              value={`${itemCount} item${itemCount === 1 ? '' : 's'}`}
              helper={itemCount > 0 ? `Subtotal ${formatCurrency(subtotal)}` : 'Ready to shop'}
              icon={ShoppingCart}
              tone="amber"
            />
          </>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Recent Orders */}
        <div className="lg:col-span-8">
          <Card padding="p-0" className="overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-navy-900">Recent Orders</h2>
                <p className="text-xs text-slate-500">Latest orders from your buyer account</p>
              </div>
              <Link
                to="/user/orders"
                className="text-xs font-semibold text-electric-600 hover:text-electric-700 inline-flex items-center gap-1"
              >
                All orders
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {error ? (
              <div className="p-6">
                <ErrorState message={error} onRetry={fetchOrders} />
              </div>
            ) : loading ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <tbody className="divide-y divide-slate-100">
                    <TableRowSkeleton cols={5} />
                    <TableRowSkeleton cols={5} />
                    <TableRowSkeleton cols={5} />
                  </tbody>
                </table>
              </div>
            ) : recentOrders.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={ClipboardList}
                  title="No orders placed yet"
                  description="Once you checkout items from your cart, they will appear here with real-time confirmation."
                  action={
                    <Link to="/products">
                      <Button size="sm" variant="primary">
                        Start Shopping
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
                      <th className="px-6 py-3">Order</th>
                      <th className="px-6 py-3">Product</th>
                      <th className="px-6 py-3">Qty</th>
                      <th className="px-6 py-3">Total</th>
                      <th className="px-6 py-3">Status</th>
                      <th className="px-6 py-3 text-right">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {recentOrders.map((order) => (
                      <tr key={order.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-6 py-3.5 font-bold text-navy-800 tabular-nums">
                          #{order.id}
                        </td>
                        <td className="px-6 py-3.5 font-medium text-navy-800">
                          {order.productName}
                        </td>
                        <td className="px-6 py-3.5 text-slate-600 tabular-nums">
                          {order.quantity}
                        </td>
                        <td className="px-6 py-3.5 font-bold text-navy-900 tabular-nums">
                          {formatCurrency(order.totalPrice)}
                        </td>
                        <td className="px-6 py-3.5">
                          <Badge variant="success">{order.status || 'PLACED'}</Badge>
                        </td>
                        <td className="px-6 py-3.5 text-right">
                          <Link
                            to={`/user/orders/${order.id}`}
                            className="text-xs font-semibold text-electric-600 hover:text-electric-700"
                          >
                            View &rarr;
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

        {/* Profile & Shortcuts */}
        <div className="lg:col-span-4 space-y-6">
          <Card padding="p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-800 text-white">
                <UserIcon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-navy-900 truncate">
                  {user?.name || 'Buyer Account'}
                </h2>
                <p className="text-xs text-slate-500 truncate">{user?.email}</p>
              </div>
            </div>

            <dl className="space-y-2.5 text-sm border-t border-slate-100 pt-4">
              <div className="flex justify-between">
                <dt className="text-slate-500">Account ID</dt>
                <dd className="font-semibold text-navy-800 tabular-nums">
                  {user?.id ? `#${user.id}` : 'Verified'}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Role</dt>
                <dd>
                  <Badge variant="primary">{user?.role}</Badge>
                </dd>
              </div>
            </dl>
          </Card>

          <Card padding="p-6" className="space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
              Quick Actions
            </h2>
            <Link to="/products" className="block">
              <Button variant="outline" className="w-full justify-between">
                <span className="inline-flex items-center gap-2">
                  <ShoppingBag className="h-4 w-4 text-electric-600" />
                  Browse Marketplace
                </span>
                <ArrowRight className="h-4 w-4 text-slate-400" />
              </Button>
            </Link>
            <Link to="/cart" className="block">
              <Button variant="outline" className="w-full justify-between">
                <span className="inline-flex items-center gap-2">
                  <ShoppingCart className="h-4 w-4 text-electric-600" />
                  Open Cart ({itemCount})
                </span>
                <ArrowRight className="h-4 w-4 text-slate-400" />
              </Button>
            </Link>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}
