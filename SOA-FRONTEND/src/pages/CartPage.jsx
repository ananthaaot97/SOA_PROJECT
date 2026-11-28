import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Info,
  Minus,
  Plus,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  XCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { productApi } from '../api/productApi';
import { orderApi } from '../api/orderApi';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { MainLayout } from '../components/layout/MainLayout';
import { Card } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { EmptyState } from '../components/common/EmptyState';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { ProductVisual } from '../components/common/ProductVisual';
import { extractErrorMessage, formatCurrency } from '../utils/formatters';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

export function CartPage() {
  useDocumentTitle('Shopping Cart');
  const {
    items,
    itemCount,
    subtotal,
    updateQuantity,
    removeFromCart,
    removeMultipleFromCart,
    clearCart,
    syncCartWithProducts,
  } = useCart();
  const { isAuthenticated, role } = useAuth();

  const [syncingStock, setSyncingStock] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [checkingOut, setCheckingOut] = useState(false);
  const [checkoutReport, setCheckoutReport] = useState(null);

  const refreshLiveStock = useCallback(async () => {
    if (items.length === 0) return;
    setSyncingStock(true);
    try {
      const latest = await productApi.getAllProducts();
      syncCartWithProducts(latest);
    } catch {
      // Keep cached cart stock if catalog refresh fails temporarily
    } finally {
      setSyncingStock(false);
    }
  }, [items.length, syncCartWithProducts]);

  useEffect(() => {
    refreshLiveStock();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stockIssues = items.filter(
    (item) =>
      item.missingFromCatalog ||
      Number(item.stock ?? 0) <= 0 ||
      Number(item.quantity) > Number(item.stock ?? 0)
  );
  const hasStockIssues = stockIssues.length > 0;
  const isBuyer = isAuthenticated && role === 'USER';

  const handleCheckout = async () => {
    if (checkingOut || items.length === 0 || hasStockIssues || !isBuyer) return;

    setCheckingOut(true);
    setCheckoutReport(null);

    // Verify latest stock right before submitting individual POST /orders requests
    try {
      const latest = await productApi.getAllProducts();
      syncCartWithProducts(latest);
      const latestMap = new Map(latest.map((p) => [Number(p.id), p]));
      const staleIssue = items.find((item) => {
        const fresh = latestMap.get(Number(item.productId));
        return !fresh || Number(fresh.quantity) < Number(item.quantity);
      });
      if (staleIssue) {
        setCheckingOut(false);
        setConfirmOpen(false);
        toast.error(
          `Stock changed for "${staleIssue.name}". Please review quantities before ordering.`
        );
        return;
      }
    } catch {
      // Proceed to let Order Service validate stock authoritatively
    }

    const succeeded = [];
    const failed = [];

    for (const item of items) {
      try {
        const order = await orderApi.placeOrder({
          productId: item.productId,
          quantity: item.quantity,
        });
        succeeded.push({ item, order });
      } catch (err) {
        failed.push({
          item,
          error: extractErrorMessage(err, 'Failed to place order for this item.'),
        });
      }
    }

    if (succeeded.length > 0) {
      removeMultipleFromCart(succeeded.map((entry) => entry.item.productId));
    }

    setCheckoutReport({ succeeded, failed });
    setConfirmOpen(false);
    setCheckingOut(false);

    if (failed.length === 0) {
      toast.success(
        `Placed ${succeeded.length} ${succeeded.length === 1 ? 'order' : 'orders'} successfully!`
      );
    } else if (succeeded.length > 0) {
      toast.error(
        `Partial checkout: ${succeeded.length} succeeded, ${failed.length} failed. Failed items remain in your cart.`
      );
    } else {
      toast.error('Checkout failed for all items. Please review the errors below.');
    }
  };

  return (
    <MainLayout>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-extrabold text-navy-900">Shopping Cart</h1>
            <p className="mt-1 text-sm text-slate-600">
              Review item quantities and live stock before placing your orders.
            </p>
          </div>

          {items.length > 0 && (
            <div className="flex items-center gap-2.5">
              <Button
                variant="outline"
                size="sm"
                onClick={refreshLiveStock}
                loading={syncingStock}
                disabled={checkingOut}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Verify Stock
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setClearConfirmOpen(true)}
                disabled={checkingOut}
                className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear Cart
              </Button>
            </div>
          )}
        </div>

        {/* Partial or Full Checkout Report */}
        {checkoutReport && (
          <Card className="mb-8 border-slate-300" padding="p-6">
            <div className="flex items-start gap-3.5 mb-4">
              {checkoutReport.failed.length === 0 ? (
                <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="h-6 w-6 text-amber-600 shrink-0 mt-0.5" />
              )}
              <div>
                <h2 className="text-lg font-bold text-navy-900">
                  {checkoutReport.failed.length === 0
                    ? 'Checkout Complete'
                    : checkoutReport.succeeded.length > 0
                    ? 'Partial Checkout Completed'
                    : 'Checkout Failed'}
                </h2>
                <p className="text-sm text-slate-600 mt-0.5">
                  {checkoutReport.succeeded.length} item(s) ordered successfully;{' '}
                  {checkoutReport.failed.length} item(s) could not be ordered and remain in your
                  cart.
                </p>
              </div>
            </div>

            {checkoutReport.succeeded.length > 0 && (
              <div className="mb-4 space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                  Confirmed Orders
                </h3>
                <div className="divide-y divide-emerald-100 rounded-xl border border-emerald-200 bg-emerald-50/50">
                  {checkoutReport.succeeded.map(({ item, order }) => (
                    <div
                      key={order.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
                    >
                      <div className="flex items-center gap-2.5">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                        <span className="font-semibold text-navy-900">{item.name}</span>
                        <span className="text-slate-600">
                          &times; {order.quantity} ({formatCurrency(order.totalPrice)})
                        </span>
                      </div>
                      <Link
                        to={`/user/orders/${order.id}`}
                        className="font-semibold text-electric-600 hover:text-electric-700"
                      >
                        Order #{order.id} &rarr;
                      </Link>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {checkoutReport.failed.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-rose-700">
                  Failed Items (Kept in Cart)
                </h3>
                <div className="divide-y divide-rose-100 rounded-xl border border-rose-200 bg-rose-50/60">
                  {checkoutReport.failed.map(({ item, error }) => (
                    <div
                      key={item.productId}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
                    >
                      <div className="flex items-center gap-2.5">
                        <XCircle className="h-4 w-4 text-rose-600 shrink-0" />
                        <span className="font-semibold text-navy-900">{item.name}</span>
                      </div>
                      <span className="text-xs font-medium text-rose-700">{error}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Card>
        )}

        {items.length === 0 ? (
          <EmptyState
            icon={ShoppingBag}
            title="Your shopping cart is empty"
            description="Browse the MarketGrid catalog to add products from verified vendors."
            action={
              <Link to="/products">
                <Button variant="primary">
                  Browse Products
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Cart Items */}
            <div className="lg:col-span-8 space-y-4">
              {items.map((item) => {
                const maxStock = Number(item.stock ?? 0);
                const overStock = item.missingFromCatalog || maxStock <= 0 || item.quantity > maxStock;

                return (
                  <Card key={item.productId} padding="p-4 sm:p-5">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                      <Link to={`/products/${item.productId}`} className="shrink-0">
                        <ProductVisual name={item.name} productId={item.productId} imageUrl={item.imageUrl} size="sm" />
                      </Link>

                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            to={`/products/${item.productId}`}
                            className="text-base font-bold text-navy-900 hover:text-electric-600 truncate"
                          >
                            {item.name}
                          </Link>
                          {item.missingFromCatalog ? (
                            <Badge variant="danger">Unavailable</Badge>
                          ) : maxStock <= 0 ? (
                            <Badge variant="danger">Out of Stock</Badge>
                          ) : item.quantity > maxStock ? (
                            <Badge variant="warning">Only {maxStock} left</Badge>
                          ) : (
                            <Badge variant="success">{maxStock} available</Badge>
                          )}
                        </div>

                        <p className="mt-1 text-sm text-slate-500 tabular-nums">
                          Unit price: {formatCurrency(item.price)} &middot; Vendor #
                          {item.vendorId ?? 'N/A'}
                        </p>

                        {overStock && (
                          <p className="mt-1.5 text-xs font-medium text-rose-600">
                            {maxStock <= 0
                              ? 'This item is no longer in stock. Please remove it to proceed.'
                              : `Requested ${item.quantity} exceeds available stock (${maxStock}).`}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-4 pt-3 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                        <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5">
                          <button
                            type="button"
                            disabled={checkingOut}
                            onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                            aria-label={`Decrease quantity for ${item.name}`}
                            className="h-8 w-8 flex items-center justify-center rounded-lg text-navy-700 hover:bg-white disabled:opacity-40"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-10 text-center text-sm font-bold text-navy-900 tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            disabled={checkingOut || item.quantity >= maxStock}
                            onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                            aria-label={`Increase quantity for ${item.name}`}
                            className="h-8 w-8 flex items-center justify-center rounded-lg text-navy-700 hover:bg-white disabled:opacity-40"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="text-right min-w-[90px]">
                          <p className="text-base font-extrabold text-navy-900 tabular-nums">
                            {formatCurrency(Number(item.price) * Number(item.quantity))}
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={checkingOut}
                          onClick={() => removeFromCart(item.productId)}
                          aria-label={`Remove ${item.name} from cart`}
                          className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors disabled:opacity-40"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>

            {/* Checkout Summary */}
            <div className="lg:col-span-4">
              <Card padding="p-6" className="sticky top-24 space-y-5">
                <h2 className="text-lg font-bold text-navy-900">Order Summary</h2>

                <div className="space-y-2.5 text-sm border-b border-slate-100 pb-4">
                  <div className="flex justify-between text-slate-600">
                    <span>Line items ({items.length})</span>
                    <span className="font-semibold text-navy-800 tabular-nums">
                      {itemCount} total units
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Orders to submit</span>
                    <span className="font-semibold text-navy-800 tabular-nums">
                      {items.length} separate {items.length === 1 ? 'order' : 'orders'}
                    </span>
                  </div>
                </div>

                <div className="flex items-baseline justify-between">
                  <span className="text-base font-bold text-navy-800">Total Amount</span>
                  <span className="text-2xl font-extrabold text-navy-900 tabular-nums">
                    {formatCurrency(subtotal)}
                  </span>
                </div>

                <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 flex items-start gap-2.5 text-xs text-slate-600">
                  <Info className="h-4 w-4 text-electric-600 shrink-0 mt-0.5" />
                  <span>
                    MarketGrid processes one order per product. If an item fails stock checks,
                    successful items are confirmed and failed items remain in your cart.
                  </span>
                </div>

                {!isAuthenticated ? (
                  <div className="space-y-2.5">
                    <Link to="/login" state={{ from: { pathname: '/cart' } }}>
                      <Button variant="primary" size="lg" className="w-full">
                        Sign In as Buyer to Checkout
                      </Button>
                    </Link>
                    <p className="text-center text-xs text-slate-500">
                      Your cart stays saved while you sign in.
                    </p>
                  </div>
                ) : !isBuyer ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs font-medium text-amber-900">
                    Signed in as <strong>{role}</strong>. Switch to a <strong>USER</strong>{' '}
                    (Buyer) account to place orders.
                  </div>
                ) : (
                  <Button
                    variant="primary"
                    size="lg"
                    className="w-full"
                    disabled={hasStockIssues || checkingOut}
                    loading={checkingOut}
                    onClick={() => setConfirmOpen(true)}
                  >
                    <ShieldCheck className="h-4 w-4" />
                    {hasStockIssues ? 'Resolve Stock Issues First' : 'Proceed to Checkout'}
                  </Button>
                )}
              </Card>
            </div>
          </div>
        )}
      </div>

      {/* Checkout Confirmation Modal */}
      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleCheckout}
        loading={checkingOut}
        variant="primary"
        title="Confirm Order Placement"
        message={`You are about to place ${items.length} ${
          items.length === 1 ? 'order' : 'orders'
        } totaling ${formatCurrency(subtotal)}. Inventory will be reserved immediately upon confirmation.`}
        confirmLabel={checkingOut ? 'Placing Orders...' : 'Place Orders'}
      />

      {/* Clear Cart Confirmation */}
      <ConfirmDialog
        isOpen={clearConfirmOpen}
        onClose={() => setClearConfirmOpen(false)}
        onConfirm={() => {
          clearCart();
          setClearConfirmOpen(false);
          toast.success('Cart cleared');
        }}
        title="Clear Shopping Cart"
        message="Remove all items from your shopping cart? This cannot be undone."
        confirmLabel="Clear Cart"
      />
    </MainLayout>
  );
}
