import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardList, Search, ShoppingBag } from 'lucide-react';
import { orderApi } from '../../api/orderApi';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { USER_NAV_ITEMS } from './UserDashboard';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/ErrorState';
import { TableRowSkeleton } from '../../components/common/Skeleton';
import { extractErrorMessage, formatCurrency } from '../../utils/formatters';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export function OrdersPage() {
  useDocumentTitle('My Orders');
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await orderApi.getMyOrders();
      setOrders([...data].sort((a, b) => Number(b.id) - Number(a.id)));
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load your orders.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (o) =>
        o.productName?.toLowerCase().includes(q) ||
        String(o.id).includes(q) ||
        (o.status || '').toLowerCase().includes(q)
    );
  }, [orders, search]);

  return (
    <DashboardLayout
      title="My Orders"
      subtitle="Complete history of orders placed from your MarketGrid account."
      navItems={USER_NAV_ITEMS}
      actions={
        <Link to="/products">
          <Button size="sm" variant="primary">
            <ShoppingBag className="h-4 w-4" />
            Shop More
          </Button>
        </Link>
      }
    >
      <Card padding="p-0" className="overflow-hidden">
        <div className="p-4 sm:px-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by order # or product name..."
              aria-label="Filter orders"
              className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm focus:bg-white focus:border-electric-600 focus:outline-none"
            />
          </div>
          {!loading && !error && (
            <span className="text-xs font-semibold text-slate-500 tabular-nums">
              {filteredOrders.length} {filteredOrders.length === 1 ? 'order' : 'orders'}
            </span>
          )}
        </div>

        {error ? (
          <div className="p-6">
            <ErrorState message={error} onRetry={fetchOrders} />
          </div>
        ) : loading ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <tbody className="divide-y divide-slate-100">
                <TableRowSkeleton cols={6} />
                <TableRowSkeleton cols={6} />
                <TableRowSkeleton cols={6} />
                <TableRowSkeleton cols={6} />
              </tbody>
            </table>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={ClipboardList}
              title={search ? 'No matching orders' : 'No orders found'}
              description={
                search
                  ? 'Try another order number or product name.'
                  : 'You have not placed any orders yet. Explore the catalog to get started.'
              }
              action={
                search ? (
                  <Button variant="outline" size="sm" onClick={() => setSearch('')}>
                    Clear Search
                  </Button>
                ) : (
                  <Link to="/products">
                    <Button variant="primary" size="sm">
                      Browse Products
                    </Button>
                  </Link>
                )
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500 border-b border-slate-100">
                <tr>
                  <th className="px-6 py-3.5">Order ID</th>
                  <th className="px-6 py-3.5">Product</th>
                  <th className="px-6 py-3.5">Unit Price</th>
                  <th className="px-6 py-3.5">Quantity</th>
                  <th className="px-6 py-3.5">Total</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-6 py-4 font-bold text-navy-900 tabular-nums">#{order.id}</td>
                    <td className="px-6 py-4">
                      <p className="font-semibold text-navy-800">{order.productName}</p>
                      <p className="text-xs text-slate-400">Product #{order.productId}</p>
                    </td>
                    <td className="px-6 py-4 text-slate-600 tabular-nums">
                      {formatCurrency(order.price)}
                    </td>
                    <td className="px-6 py-4 text-slate-600 tabular-nums">{order.quantity}</td>
                    <td className="px-6 py-4 font-extrabold text-navy-900 tabular-nums">
                      {formatCurrency(order.totalPrice)}
                    </td>
                    <td className="px-6 py-4">
                      <Badge variant="success">{order.status || 'PLACED'}</Badge>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <Link to={`/user/orders/${order.id}`}>
                        <Button variant="outline" size="sm">
                          Details
                        </Button>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </DashboardLayout>
  );
}
