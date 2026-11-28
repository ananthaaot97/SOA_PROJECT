import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Minus,
  PackageCheck,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Store,
  Zap,
} from 'lucide-react';
import { productApi } from '../api/productApi';
import { MainLayout } from '../components/layout/MainLayout';
import { ProductVisual } from '../components/common/ProductVisual';
import { ProductCard } from '../components/products/ProductCard';
import { DetailSkeleton } from '../components/common/Skeleton';
import { ErrorState } from '../components/common/ErrorState';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { extractErrorMessage, formatCurrency, getStockStatus } from '../utils/formatters';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

export function ProductDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { isAuthenticated, role } = useAuth();

  const [product, setProduct] = useState(null);
  const [allProducts, setAllProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [quantity, setQuantity] = useState(1);

  useDocumentTitle(product?.name || 'Product Details');

  const fetchDetails = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [detail, catalog] = await Promise.all([
        productApi.getProductById(id),
        productApi.getAllProducts().catch(() => []),
      ]);
      setProduct(detail);
      setAllProducts(catalog);
      setQuantity(Number(detail?.quantity) > 0 ? 1 : 0);
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not load product details.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchDetails();
  }, [fetchDetails]);

  const relatedProducts = useMemo(() => {
    if (!product || allProducts.length === 0) return [];
    const others = allProducts.filter((item) => Number(item.id) !== Number(product.id));
    const sameVendor = others.filter((item) => Number(item.vendorId) === Number(product.vendorId));
    const rest = others.filter((item) => Number(item.vendorId) !== Number(product.vendorId));
    return [...sameVendor, ...rest].slice(0, 4);
  }, [allProducts, product]);

  const stock = getStockStatus(product?.quantity);
  const maxQty = Math.max(0, Number(product?.quantity ?? 0));
  const canBuy = !isAuthenticated || role === 'USER';

  const handleQtyChange = (nextVal) => {
    if (maxQty <= 0) return;
    const clamped = Math.max(1, Math.min(maxQty, Number(nextVal) || 1));
    setQuantity(clamped);
  };

  const handleAddToCart = () => {
    if (!product || !stock.isAvailable) return;
    addToCart(product, quantity);
  };

  const handleBuyNow = () => {
    if (!product || !stock.isAvailable) return;
    const added = addToCart(product, quantity);
    if (added) {
      navigate('/cart');
    }
  };

  return (
    <MainLayout>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <div className="mb-6">
          <Link
            to="/products"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-navy-900 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Marketplace
          </Link>
        </div>

        {loading ? (
          <DetailSkeleton />
        ) : error ? (
          <ErrorState title="Product unavailable" message={error} onRetry={fetchDetails} />
        ) : product ? (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
              {/* Visual Showcase */}
              <div className="lg:col-span-6">
                <ProductVisual name={product.name} productId={product.id} imageUrl={product.imageUrl} size="lg" />
              </div>

              {/* Purchase & Metadata Panel */}
              <div className="lg:col-span-6 space-y-6">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5 mb-3">
                    <Badge variant={stock.variant}>{stock.label}</Badge>
                    <Badge variant="neutral">
                      <Store className="h-3 w-3" />
                      Vendor ID #{product.vendorId ?? 'N/A'}
                    </Badge>
                    <Badge variant="neutral">Product #{product.id}</Badge>
                  </div>

                  <h1 className="text-3xl sm:text-4xl font-extrabold text-navy-900 tracking-tight">
                    {product.name}
                  </h1>

                  <div className="mt-4 flex items-baseline gap-3">
                    <span className="text-3xl font-extrabold text-navy-900 tabular-nums">
                      {formatCurrency(product.price)}
                    </span>
                    <span className="text-sm font-medium text-slate-500">per unit</span>
                  </div>
                </div>

                {/* Live Catalog Attributes */}
                <Card padding="p-4" className="bg-slate-50/70">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                    Verified Listing Information
                  </h2>
                  <dl className="grid grid-cols-2 gap-3 text-sm">
                    <div className="rounded-xl bg-white border border-slate-200/80 p-3">
                      <dt className="text-xs text-slate-500">Available Stock</dt>
                      <dd className="mt-0.5 font-bold text-navy-900 tabular-nums">
                        {maxQty} {maxQty === 1 ? 'unit' : 'units'}
                      </dd>
                    </div>
                    <div className="rounded-xl bg-white border border-slate-200/80 p-3">
                      <dt className="text-xs text-slate-500">Fulfilled By</dt>
                      <dd className="mt-0.5 font-bold text-navy-900">
                        Vendor #{product.vendorId ?? 'N/A'}
                      </dd>
                    </div>
                  </dl>
                </Card>

                {/* Quantity & Actions */}
                {canBuy ? (
                  <div className="space-y-4 pt-2">
                    <div className="flex items-center gap-4">
                      <span className="text-sm font-semibold text-navy-700">Quantity</span>
                      <div className="inline-flex items-center rounded-xl border border-slate-300 bg-white p-1">
                        <button
                          type="button"
                          onClick={() => handleQtyChange(quantity - 1)}
                          disabled={!stock.isAvailable || quantity <= 1}
                          aria-label="Decrease quantity"
                          className="h-8 w-8 flex items-center justify-center rounded-lg text-navy-700 hover:bg-slate-100 disabled:opacity-40"
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <input
                          type="number"
                          min={1}
                          max={Math.max(1, maxQty)}
                          value={stock.isAvailable ? quantity : 0}
                          disabled={!stock.isAvailable}
                          onChange={(e) => handleQtyChange(e.target.value)}
                          aria-label="Quantity"
                          className="w-14 text-center text-sm font-bold text-navy-900 tabular-nums focus:outline-none bg-transparent"
                        />
                        <button
                          type="button"
                          onClick={() => handleQtyChange(quantity + 1)}
                          disabled={!stock.isAvailable || quantity >= maxQty}
                          aria-label="Increase quantity"
                          className="h-8 w-8 flex items-center justify-center rounded-lg text-navy-700 hover:bg-slate-100 disabled:opacity-40"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                      {stock.isAvailable && (
                        <span className="text-sm text-slate-500 tabular-nums">
                          Subtotal:{' '}
                          <strong className="text-navy-900">
                            {formatCurrency(Number(product.price) * quantity)}
                          </strong>
                        </span>
                      )}
                    </div>

                    <div className="flex flex-col sm:flex-row gap-3">
                      <Button
                        size="lg"
                        variant="outline"
                        disabled={!stock.isAvailable}
                        onClick={handleAddToCart}
                        className="flex-1"
                      >
                        <ShoppingCart className="h-4 w-4" />
                        {stock.isAvailable ? 'Add to Cart' : 'Out of Stock'}
                      </Button>
                      <Button
                        size="lg"
                        variant="primary"
                        disabled={!stock.isAvailable}
                        onClick={handleBuyNow}
                        className="flex-1"
                      >
                        <Zap className="h-4 w-4" />
                        Buy Now
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-900">
                    You are currently signed in with a <strong>{role}</strong> account. Only Buyer (
                    <strong>USER</strong>) accounts can add items to cart and place orders.
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200/80 text-xs text-slate-600">
                  <div className="flex items-center gap-2">
                    <PackageCheck className="h-4 w-4 text-electric-600 shrink-0" />
                    <span>Real-time stock check at checkout</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-electric-600 shrink-0" />
                    <span>Protected via MarketGrid Gateway</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-electric-600 shrink-0" />
                    <span>Instant order confirmation (PLACED)</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Related Products */}
            {relatedProducts.length > 0 && (
              <section className="mt-16 pt-10 border-t border-slate-200">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h2 className="text-2xl font-extrabold text-navy-900">Related Products</h2>
                    <p className="text-sm text-slate-500 mt-0.5">
                      More listings available across the MarketGrid catalog
                    </p>
                  </div>
                  <Link
                    to="/products"
                    className="text-sm font-semibold text-electric-600 hover:text-electric-700"
                  >
                    Explore all &rarr;
                  </Link>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {relatedProducts.map((item) => (
                    <ProductCard key={item.id} product={item} />
                  ))}
                </div>
              </section>
            )}
          </>
        ) : null}
      </div>
    </MainLayout>
  );
}
