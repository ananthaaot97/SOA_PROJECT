import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import { productApi } from '../api/productApi';
import { MainLayout } from '../components/layout/MainLayout';
import { ProductCard } from '../components/products/ProductCard';
import { ProductCardSkeleton } from '../components/common/Skeleton';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorState } from '../components/common/ErrorState';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { extractErrorMessage } from '../utils/formatters';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

export function ProductsPage() {
  useDocumentTitle('Marketplace Catalog');
  const [searchParams, setSearchParams] = useSearchParams();

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [searchQuery, setSearchQuery] = useState(() => searchParams.get('q') || '');
  const [availability, setAvailability] = useState(
    () => searchParams.get('availability') || 'all'
  );
  const [sortBy, setSortBy] = useState(() => searchParams.get('sort') || 'newest');
  const [maxPrice, setMaxPrice] = useState(() => searchParams.get('maxPrice') || '');

  useEffect(() => {
    setSearchQuery(searchParams.get('q') || '');
    setAvailability(searchParams.get('availability') || 'all');
    setSortBy(searchParams.get('sort') || 'newest');
    setMaxPrice(searchParams.get('maxPrice') || '');
  }, [searchParams]);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await productApi.getAllProducts();
      setProducts(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load marketplace products.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const updateUrlParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === 'all' || (key === 'sort' && value === 'newest')) {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    setSearchParams(next, { replace: true });
  };

  const resetFilters = () => {
    setSearchQuery('');
    setAvailability('all');
    setSortBy('newest');
    setMaxPrice('');
    setSearchParams({}, { replace: true });
  };

  const filteredProducts = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    const numericMaxPrice = maxPrice !== '' ? Number(maxPrice) : null;

    const list = products.filter((item) => {
      if (normalizedQuery && !item.name?.toLowerCase().includes(normalizedQuery)) {
        return false;
      }

      const qty = Number(item.quantity ?? 0);
      if (availability === 'in_stock' && qty <= 0) return false;
      if (availability === 'low_stock' && (qty <= 0 || qty > 5)) return false;
      if (availability === 'out_of_stock' && qty > 0) return false;

      if (numericMaxPrice !== null && !Number.isNaN(numericMaxPrice) && numericMaxPrice > 0) {
        if (Number(item.price) > numericMaxPrice) return false;
      }

      return true;
    });

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case 'price_asc':
          return Number(a.price) - Number(b.price);
        case 'price_desc':
          return Number(b.price) - Number(a.price);
        case 'name_asc':
          return (a.name || '').localeCompare(b.name || '');
        case 'stock_desc':
          return Number(b.quantity) - Number(a.quantity);
        case 'newest':
        default:
          return Number(b.id) - Number(a.id);
      }
    });
  }, [products, searchQuery, availability, sortBy, maxPrice]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    availability !== 'all' ||
    Boolean(maxPrice) ||
    sortBy !== 'newest';

  return (
    <MainLayout>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <h1 className="text-3xl font-extrabold text-navy-900">Marketplace Catalog</h1>
              {!loading && !error && (
                <Badge variant="primary" className="tabular-nums">
                  {filteredProducts.length} {filteredProducts.length === 1 ? 'item' : 'items'}
                </Badge>
              )}
            </div>
            <p className="text-sm text-slate-600">
              Browse live listings from MarketGrid vendors. Search and filter directly on real-time
              inventory.
            </p>
          </div>
        </div>

        {/* Filter Toolbar */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card mb-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5 items-center">
            <div className="lg:col-span-5 relative">
              <Search
                className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  updateUrlParam('q', e.target.value);
                }}
                placeholder="Search products by name..."
                aria-label="Search products by name"
                className="w-full h-10 rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm text-navy-800 placeholder:text-slate-400 focus:bg-white focus:border-electric-600 focus:outline-none"
              />
            </div>

            <div className="lg:col-span-3">
              <label htmlFor="availability-filter" className="sr-only">
                Availability
              </label>
              <select
                id="availability-filter"
                value={availability}
                onChange={(e) => {
                  setAvailability(e.target.value);
                  updateUrlParam('availability', e.target.value);
                }}
                className="w-full h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-navy-700 focus:border-electric-600 focus:outline-none"
              >
                <option value="all">All Availability</option>
                <option value="in_stock">In Stock Only</option>
                <option value="low_stock">Low Stock (1-5)</option>
                <option value="out_of_stock">Out of Stock</option>
              </select>
            </div>

            <div className="lg:col-span-2">
              <label htmlFor="max-price-filter" className="sr-only">
                Maximum price
              </label>
              <input
                id="max-price-filter"
                type="number"
                min="0"
                step="1"
                value={maxPrice}
                onChange={(e) => {
                  setMaxPrice(e.target.value);
                  updateUrlParam('maxPrice', e.target.value);
                }}
                placeholder="Max price (₹)"
                className="w-full h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-navy-800 placeholder:text-slate-400 focus:border-electric-600 focus:outline-none"
              />
            </div>

            <div className="lg:col-span-2">
              <label htmlFor="sort-products" className="sr-only">
                Sort products
              </label>
              <div className="relative flex items-center">
                <SlidersHorizontal className="h-4 w-4 text-slate-400 absolute left-3 pointer-events-none" />
                <select
                  id="sort-products"
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value);
                    updateUrlParam('sort', e.target.value);
                  }}
                  className="w-full h-10 rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm font-medium text-navy-700 focus:border-electric-600 focus:outline-none"
                >
                  <option value="newest">Newest First</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                  <option value="name_asc">Name: A to Z</option>
                  <option value="stock_desc">Highest Stock</option>
                </select>
              </div>
            </div>
          </div>

          {hasActiveFilters && (
            <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>
                Showing <strong className="text-navy-800">{filteredProducts.length}</strong> of{' '}
                {products.length} products
              </span>
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 font-semibold text-electric-600 hover:text-electric-700"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset filters
              </button>
            </div>
          )}
        </div>

        {/* Catalog Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {Array.from({ length: 8 }).map((_, idx) => (
              <ProductCardSkeleton key={idx} />
            ))}
          </div>
        ) : error ? (
          <ErrorState title="Could not load products" message={error} onRetry={fetchProducts} />
        ) : filteredProducts.length === 0 ? (
          <EmptyState
            title={hasActiveFilters ? 'No matching products found' : 'No products in catalog yet'}
            description={
              hasActiveFilters
                ? 'Try clearing your search term or adjusting your price and stock filters.'
                : 'Vendors have not published any products yet. Check back soon.'
            }
            action={
              hasActiveFilters ? (
                <Button variant="outline" onClick={resetFilters}>
                  <RotateCcw className="h-4 w-4" />
                  Clear All Filters
                </Button>
              ) : null
            }
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {filteredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </MainLayout>
  );
}
