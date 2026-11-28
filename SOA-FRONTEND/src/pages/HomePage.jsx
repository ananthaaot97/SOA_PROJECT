import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Boxes,
  CheckCircle2,
  Layers,
  ShieldCheck,
  Sparkles,
  Store,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { productApi } from '../api/productApi';
import { MainLayout } from '../components/layout/MainLayout';
import { ProductCard } from '../components/products/ProductCard';
import { ProductCardSkeleton } from '../components/common/Skeleton';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import { ProductVisual } from '../components/common/ProductVisual';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { formatCurrency } from '../utils/formatters';
import { useAuth } from '../context/AuthContext';
import { getRoleDashboardPath } from '../utils/jwt';

const QUICK_FILTERS = [
  {
    title: 'Ready to Ship',
    subtitle: 'Items currently in stock',
    to: '/products?availability=in_stock',
    icon: CheckCircle2,
  },
  {
    title: 'Value Under ₹100',
    subtitle: 'Budget-friendly catalog picks',
    to: '/products?maxPrice=100',
    icon: Sparkles,
  },
  {
    title: 'Limited Stock',
    subtitle: 'Grab items before they sell out',
    to: '/products?availability=low_stock',
    icon: TrendingUp,
  },
  {
    title: 'Full Catalog',
    subtitle: 'Explore every vendor listing',
    to: '/products',
    icon: Layers,
  },
];

export function HomePage() {
  useDocumentTitle('Modern Multi-Vendor Marketplace');
  const { isAuthenticated, role } = useAuth();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [apiUnavailable, setApiUnavailable] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadCatalog() {
      try {
        const list = await productApi.getAllProducts();
        if (active) {
          setProducts(list);
          setApiUnavailable(false);
        }
      } catch {
        if (active) setApiUnavailable(true);
      } finally {
        if (active) setLoading(false);
      }
    }
    loadCatalog();
    return () => {
      active = false;
    };
  }, []);

  const availableProducts = products.filter((p) => Number(p.quantity) > 0);
  const featuredProducts = (availableProducts.length > 0 ? availableProducts : products).slice(0, 4);
  const trendingProducts = [...products]
    .sort((a, b) => Number(b.id) - Number(a.id))
    .slice(0, 4);

  const heroShowcase = featuredProducts.slice(0, 3);

  return (
    <MainLayout>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-white border-b border-slate-200/80">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-electric-200 bg-electric-50 px-3.5 py-1 text-xs font-bold text-electric-700">
                <Zap className="h-3.5 w-3.5" />
                Live Multi-Vendor Commerce Platform
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-[3.25rem] font-extrabold tracking-tight text-navy-900 leading-[1.12]">
                Shop verified vendor catalogs on{' '}
                <span className="text-electric-600">MarketGrid</span>.
              </h1>

              <p className="max-w-2xl text-base sm:text-lg text-slate-600 leading-relaxed">
                Discover real-time inventory from independent sellers, compare prices across the
                grid, and place orders backed by resilient microservices and transparent stock
                tracking.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <Link to="/products">
                  <Button size="lg" variant="primary">
                    Shop Now
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                {isAuthenticated ? (
                  <Link to={getRoleDashboardPath(role)}>
                    <Button size="lg" variant="outline">
                      Open {role} Dashboard
                    </Button>
                  </Link>
                ) : (
                  <Link to="/signup?role=VENDOR">
                    <Button size="lg" variant="outline">
                      <Store className="h-4 w-4" />
                      Sell on MarketGrid
                    </Button>
                  </Link>
                )}
              </div>

              <div className="grid grid-cols-3 gap-4 pt-6 border-t border-slate-100 max-w-lg">
                <div>
                  <p className="text-2xl font-extrabold text-navy-900 tabular-nums">
                    {loading ? '—' : products.length}
                  </p>
                  <p className="text-xs font-medium text-slate-500">Catalog Listings</p>
                </div>
                <div>
                  <p className="text-2xl font-extrabold text-navy-900 tabular-nums">
                    {loading ? '—' : availableProducts.length}
                  </p>
                  <p className="text-xs font-medium text-slate-500">In-Stock Items</p>
                </div>
                <div>
                  <p className="text-2xl font-extrabold text-navy-900 tabular-nums">
                    {loading
                      ? '—'
                      : new Set(products.map((p) => p.vendorId).filter(Boolean)).size}
                  </p>
                  <p className="text-xs font-medium text-slate-500">Active Vendors</p>
                </div>
              </div>
            </div>

            {/* Hero Product Collage */}
            <div className="lg:col-span-5">
              <div className="rounded-3xl border border-slate-200 bg-slate-50/80 p-5 sm:p-6 shadow-soft">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Live Catalog Preview
                  </span>
                  <Badge variant="primary">Gateway :8080</Badge>
                </div>

                {loading ? (
                  <div className="space-y-3">
                    {[1, 2, 3].map((i) => (
                      <div
                        key={i}
                        className="h-20 rounded-2xl bg-white border border-slate-200/70 animate-pulse"
                      />
                    ))}
                  </div>
                ) : heroShowcase.length > 0 ? (
                  <div className="space-y-3">
                    {heroShowcase.map((item) => (
                      <Link
                        key={item.id}
                        to={`/products/${item.id}`}
                        className="flex items-center gap-3.5 rounded-2xl bg-white border border-slate-200/90 p-3 shadow-card hover:shadow-card-hover hover:border-electric-300 transition-all"
                      >
                        <ProductVisual name={item.name} productId={item.id} imageUrl={item.imageUrl} size="sm" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-bold text-navy-800 truncate">{item.name}</p>
                          <p className="text-xs text-slate-500">
                            Vendor #{item.vendorId} &middot; {item.quantity} left
                          </p>
                        </div>
                        <span className="text-sm font-extrabold text-electric-600 tabular-nums shrink-0">
                          {formatCurrency(item.price)}
                        </span>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center">
                    <Boxes className="h-9 w-9 text-electric-600 mx-auto mb-3" />
                    <p className="text-sm font-bold text-navy-800">
                      {apiUnavailable
                        ? 'Backend gateway offline'
                        : 'Catalog ready for vendor listings'}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {apiUnavailable
                        ? 'Start the Spring Boot services on port 8080 to see live products.'
                        : 'Sign up as a vendor to publish the first product.'}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Quick Collections / Filter Shortcuts */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {QUICK_FILTERS.map((col) => {
            const Icon = col.icon;
            return (
              <Link key={col.title} to={col.to}>
                <Card hover padding="p-5" className="h-full flex items-center gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-electric-50 text-electric-600">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-navy-800">{col.title}</h2>
                    <p className="text-xs text-slate-500 mt-0.5">{col.subtitle}</p>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Featured Products */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl font-extrabold text-navy-900">Featured Products</h2>
            <p className="text-sm text-slate-500 mt-1">
              Available items sourced directly from active MarketGrid vendors
            </p>
          </div>
          <Link
            to="/products"
            className="text-sm font-semibold text-electric-600 hover:text-electric-700 inline-flex items-center gap-1"
          >
            View all
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((i) => (
              <ProductCardSkeleton key={i} />
            ))}
          </div>
        ) : featuredProducts.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {featuredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <Card className="text-center py-12">
            <p className="text-sm font-semibold text-navy-800">
              {apiUnavailable
                ? 'Could not connect to the MarketGrid Product Service.'
                : 'No products are listed yet.'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {apiUnavailable
                ? 'Ensure Eureka, API Gateway (:8080), and Product Service (:8083) are running.'
                : 'Vendors can add products immediately after completing store onboarding.'}
            </p>
          </Card>
        )}
      </section>

      {/* Trending / Latest Listings */}
      {!loading && trendingProducts.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
          <div className="flex items-end justify-between gap-4 mb-6">
            <div>
              <h2 className="text-2xl font-extrabold text-navy-900">Recently Added</h2>
              <p className="text-sm text-slate-500 mt-1">
                Newest catalog entries across MarketGrid storefronts
              </p>
            </div>
            <Link
              to="/products?sort=newest"
              className="text-sm font-semibold text-electric-600 hover:text-electric-700 inline-flex items-center gap-1"
            >
              Browse newest
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {trendingProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}

      {/* Marketplace Benefits */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card padding="p-6">
            <div className="h-10 w-10 rounded-xl bg-electric-50 text-electric-600 flex items-center justify-center mb-4">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold text-navy-800">Verified Role-Based Access</h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Every request routes through the Spring Cloud Gateway with JWT verification for
              buyers, vendors, and administrators.
            </p>
          </Card>

          <Card padding="p-6">
            <div className="h-10 w-10 rounded-xl bg-electric-50 text-electric-600 flex items-center justify-center mb-4">
              <Boxes className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold text-navy-800">Atomic Stock Protection</h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Orders validate live product availability and automatically adjust vendor inventory
              with circuit-breaker resilience.
            </p>
          </Card>

          <Card padding="p-6">
            <div className="h-10 w-10 rounded-xl bg-electric-50 text-electric-600 flex items-center justify-center mb-4">
              <Store className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold text-navy-800">Streamlined Vendor Hub</h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Sellers onboard their store in seconds and manage catalog pricing, stock counts, and
              product listings from one workspace.
            </p>
          </Card>
        </div>
      </section>

      {/* Vendor Onboarding CTA */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-16">
        <div className="rounded-3xl bg-navy-800 text-white px-6 py-10 sm:px-12 sm:py-14 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8 shadow-soft">
          <div className="max-w-2xl space-y-3">
            <Badge variant="primary" className="!bg-electric-600 !text-white !border-electric-500">
              For Independent Sellers
            </Badge>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Launch your storefront on MarketGrid today.
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Create a vendor account, claim your store profile, and publish products straight to
              the live marketplace catalog.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link to="/signup?role=VENDOR">
              <Button size="lg" variant="primary">
                Register as Vendor
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link to="/login">
              <Button
                size="lg"
                variant="outline"
                className="!bg-transparent !text-white !border-slate-600 hover:!bg-navy-700"
              >
                Vendor Sign In
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </MainLayout>
  );
}
