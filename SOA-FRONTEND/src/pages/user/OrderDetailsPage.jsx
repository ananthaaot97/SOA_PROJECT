import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Info } from 'lucide-react';
import { orderApi } from '../../api/orderApi';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { USER_NAV_ITEMS } from './UserDashboard';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { ErrorState } from '../../components/common/ErrorState';
import { ProductVisual } from '../../components/common/ProductVisual';
import { DetailSkeleton } from '../../components/common/Skeleton';
import { extractErrorMessage, formatCurrency } from '../../utils/formatters';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export function OrderDetailsPage() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useDocumentTitle(order ? `Order #${order.id}` : 'Order Details');

  const fetchOrder = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await orderApi.getOrderById(id);
      setOrder(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not retrieve order details.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchOrder();
  }, [fetchOrder]);

  return (
    <DashboardLayout
      title={order ? `Order #${order.id}` : 'Order Details'}
      subtitle="Verified line-item receipt from the MarketGrid Order Service."
      navItems={USER_NAV_ITEMS}
      actions={
        <Link to="/user/orders">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4" />
            All Orders
          </Button>
        </Link>
      }
    >
      {loading ? (
        <DetailSkeleton />
      ) : error ? (
        <ErrorState title="Unable to load order" message={error} onRetry={fetchOrder} />
      ) : order ? (
        <div className="max-w-3xl space-y-6">
          <Card padding="p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-slate-100">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Order Reference
                </p>
                <h2 className="mt-1 text-2xl font-extrabold text-navy-900 tabular-nums">
                  Order #{order.id}
                </h2>
              </div>
              <Badge variant="success" className="text-sm px-3 py-1">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {order.status || 'PLACED'}
              </Badge>
            </div>

            <div className="py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100">
              <div className="flex items-center gap-4">
                <ProductVisual
                  name={order.productName}
                  productId={order.productId}
                  size="sm"
                />
                <div>
                  <Link
                    to={`/products/${order.productId}`}
                    className="text-base font-bold text-navy-900 hover:text-electric-600 transition-colors"
                  >
                    {order.productName}
                  </Link>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Catalog Product #{order.productId}
                  </p>
                </div>
              </div>

              <Link to={`/products/${order.productId}`}>
                <Button variant="outline" size="sm">
                  View Product
                </Button>
              </Link>
            </div>

            <dl className="pt-6 space-y-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">Buyer User ID</dt>
                <dd className="font-semibold text-navy-800 tabular-nums">#{order.userId}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Unit Price</dt>
                <dd className="font-semibold text-navy-800 tabular-nums">
                  {formatCurrency(order.price)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Quantity Ordered</dt>
                <dd className="font-semibold text-navy-800 tabular-nums">{order.quantity}</dd>
              </div>
              <div className="flex justify-between pt-3 border-t border-slate-100 text-base">
                <dt className="font-bold text-navy-900">Total Paid</dt>
                <dd className="font-extrabold text-navy-900 tabular-nums">
                  {formatCurrency(order.totalPrice)}
                </dd>
              </div>
            </dl>
          </Card>

          <div className="rounded-xl border border-slate-200 bg-white p-4 flex items-start gap-3 text-xs text-slate-600">
            <Info className="h-4 w-4 text-electric-600 shrink-0 mt-0.5" />
            <span>
              Orders are confirmed immediately as <strong>PLACED</strong> after stock reservation.
              Order cancellation and status edits are not currently exposed by the backend API.
            </span>
          </div>
        </div>
      ) : null}
    </DashboardLayout>
  );
}
