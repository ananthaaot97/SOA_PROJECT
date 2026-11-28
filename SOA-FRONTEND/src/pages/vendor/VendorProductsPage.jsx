import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  AlertTriangle,
  Boxes,
  Edit3,
  Loader2,
  Package,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { productApi } from '../../api/productApi';
import { useAuth } from '../../context/AuthContext';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { VENDOR_NAV_ITEMS } from './VendorDashboard';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Modal } from '../../components/common/Modal';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/ErrorState';
import { ProductVisual } from '../../components/common/ProductVisual';
import { TableRowSkeleton } from '../../components/common/Skeleton';
import { extractErrorMessage, formatCurrency, getStockStatus } from '../../utils/formatters';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export function VendorProductsPage() {
  useDocumentTitle('Manage Products');
  const { vendorProfile, vendorLoading } = useAuth();

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('newest');

  // Stock modal state
  const [stockTarget, setStockTarget] = useState(null);
  const [stockMode, setStockMode] = useState('set'); // 'set' via PUT /products/{id} | 'reduce' via PUT /products/{id}/stock
  const [stockValue, setStockValue] = useState('');
  const [stockError, setStockError] = useState('');
  const [savingStock, setSavingStock] = useState(false);

  // Delete confirmation state
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchMyProducts = useCallback(async () => {
    if (!vendorProfile?.id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const all = await productApi.getAllProducts();
      const mine = all.filter((p) => Number(p.vendorId) === Number(vendorProfile.id));
      setProducts(mine);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load your products.'));
    } finally {
      setLoading(false);
    }
  }, [vendorProfile?.id]);

  useEffect(() => {
    fetchMyProducts();
  }, [fetchMyProducts]);

  const openStockModal = (product) => {
    setStockTarget(product);
    setStockMode('set');
    setStockValue(String(product.quantity ?? 0));
    setStockError('');
  };

  const handleStockSave = async (e) => {
    e.preventDefault();
    if (!stockTarget) return;
    setStockError('');

    const numeric = Number(stockValue);
    if (!Number.isInteger(numeric)) {
      setStockError('Quantity must be a whole number.');
      return;
    }

    if (stockMode === 'reduce') {
      if (numeric <= 0) {
        setStockError('Reduction amount must be at least 1.');
        return;
      }
      if (numeric > Number(stockTarget.quantity)) {
        setStockError(`Cannot reduce by more than current stock (${stockTarget.quantity}).`);
        return;
      }
    } else if (numeric < 0) {
      setStockError('Stock quantity cannot be negative.');
      return;
    }

    setSavingStock(true);
    try {
      const updated =
        stockMode === 'reduce'
          ? await productApi.reduceProductStock(stockTarget.id, numeric)
          : await productApi.updateProduct(stockTarget.id, {
              name: stockTarget.name,
              price: stockTarget.price,
              quantity: numeric,
            });

      setProducts((prev) =>
        prev.map((item) => (Number(item.id) === Number(stockTarget.id) ? updated : item))
      );
      toast.success(`Stock updated to ${updated.quantity} units`);
      setStockTarget(null);
    } catch (err) {
      const msg = extractErrorMessage(err, 'Could not update stock.');
      setStockError(msg);
      toast.error(msg);
    } finally {
      setSavingStock(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await productApi.deleteProduct(deleteTarget.id);
      setProducts((prev) => prev.filter((item) => Number(item.id) !== Number(deleteTarget.id)));
      toast.success(`Deleted "${deleteTarget.name}"`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not delete product.'));
    } finally {
      setDeleting(false);
    }
  };

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? products.filter(
          (p) => p.name?.toLowerCase().includes(q) || String(p.id).includes(q)
        )
      : products;

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case 'price_asc':
          return Number(a.price) - Number(b.price);
        case 'price_desc':
          return Number(b.price) - Number(a.price);
        case 'stock_asc':
          return Number(a.quantity) - Number(b.quantity);
        case 'name_asc':
          return (a.name || '').localeCompare(b.name || '');
        case 'newest':
        default:
          return Number(b.id) - Number(a.id);
      }
    });
  }, [products, search, sortBy]);

  if (vendorLoading) {
    return (
      <DashboardLayout title="My Products" navItems={VENDOR_NAV_ITEMS}>
        <div className="py-16 flex justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-electric-600" />
        </div>
      </DashboardLayout>
    );
  }

  if (!vendorProfile) {
    return <Navigate to="/vendor/onboarding" replace />;
  }

  return (
    <DashboardLayout
      title="My Products"
      subtitle={`Manage catalog items and stock levels for ${vendorProfile.name}.`}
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
      <Card padding="p-0" className="overflow-hidden">
        <div className="p-4 sm:px-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search your products..."
              aria-label="Search vendor products"
              className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm focus:bg-white focus:border-electric-600 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-3">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort vendor products"
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-navy-700 focus:border-electric-600 focus:outline-none"
            >
              <option value="newest">Newest First</option>
              <option value="stock_asc">Lowest Stock First</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="name_asc">Name: A to Z</option>
            </select>
          </div>
        </div>

        {error ? (
          <div className="p-6">
            <ErrorState message={error} onRetry={fetchMyProducts} />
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
        ) : filteredProducts.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Package}
              title={search ? 'No matching products' : 'No products listed yet'}
              description={
                search
                  ? 'Try adjusting your search query.'
                  : 'Create your first product listing to start selling on MarketGrid.'
              }
              action={
                search ? (
                  <Button variant="outline" size="sm" onClick={() => setSearch('')}>
                    Clear Search
                  </Button>
                ) : (
                  <Link to="/vendor/products/new">
                    <Button variant="primary" size="sm">
                      <Plus className="h-4 w-4" />
                      Add Product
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
                  <th className="px-6 py-3.5">Product</th>
                  <th className="px-6 py-3.5">Price</th>
                  <th className="px-6 py-3.5">Quantity</th>
                  <th className="px-6 py-3.5">Inventory Status</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProducts.map((product) => {
                  const stock = getStockStatus(product.quantity);
                  return (
                    <tr key={product.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <ProductVisual
                            name={product.name}
                            productId={product.id}
                            imageUrl={product.imageUrl}
                            size="sm"
                          />
                          <div>
                            <p className="font-bold text-navy-900">{product.name}</p>
                            <p className="text-xs text-slate-400">Catalog #{product.id}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 font-semibold text-navy-800 tabular-nums">
                        {formatCurrency(product.price)}
                      </td>
                      <td className="px-6 py-4 font-extrabold text-navy-900 tabular-nums">
                        <span className="inline-flex items-center gap-1.5">
                          {product.quantity}
                          {stock.isLow && (
                            <AlertTriangle
                              className="h-3.5 w-3.5 text-amber-500"
                              title="Low stock alert"
                            />
                          )}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <Badge variant={stock.variant}>{stock.label}</Badge>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openStockModal(product)}
                          >
                            <Boxes className="h-3.5 w-3.5" />
                            Stock
                          </Button>
                          <Link to={`/vendor/products/${product.id}/edit`}>
                            <Button size="sm" variant="outline" aria-label={`Edit ${product.name}`}>
                              <Edit3 className="h-3.5 w-3.5" />
                              Edit
                            </Button>
                          </Link>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setDeleteTarget(product)}
                            aria-label={`Delete ${product.name}`}
                            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Stock Adjustment Modal */}
      <Modal
        isOpen={Boolean(stockTarget)}
        onClose={() => !savingStock && setStockTarget(null)}
        title="Manage Product Stock"
        subtitle={
          stockTarget
            ? `${stockTarget.name} · Current stock: ${stockTarget.quantity} units`
            : ''
        }
      >
        <form onSubmit={handleStockSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setStockMode('set');
                setStockValue(String(stockTarget?.quantity ?? 0));
                setStockError('');
              }}
              className={`rounded-lg py-2 text-xs font-bold transition-colors ${
                stockMode === 'set'
                  ? 'bg-white text-navy-900 shadow-sm'
                  : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              Set Exact Quantity
            </button>
            <button
              type="button"
              onClick={() => {
                setStockMode('reduce');
                setStockValue('1');
                setStockError('');
              }}
              className={`rounded-lg py-2 text-xs font-bold transition-colors ${
                stockMode === 'reduce'
                  ? 'bg-white text-navy-900 shadow-sm'
                  : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              Reduce Stock By
            </button>
          </div>

          <Input
            label={stockMode === 'reduce' ? 'Units to deduct' : 'New stock quantity'}
            type="number"
            min={stockMode === 'reduce' ? 1 : 0}
            max={stockMode === 'reduce' ? stockTarget?.quantity : undefined}
            step={1}
            required
            value={stockValue}
            onChange={(e) => setStockValue(e.target.value)}
            error={stockError}
            helperText={
              stockMode === 'reduce'
                ? `Calls PUT /products/${stockTarget?.id}/stock to subtract from ${stockTarget?.quantity} units.`
                : `Calls PUT /products/${stockTarget?.id} to set exact inventory count.`
            }
          />

          <div className="flex justify-end gap-3 pt-2">
            <Button
              variant="outline"
              onClick={() => setStockTarget(null)}
              disabled={savingStock}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={savingStock}>
              Update Stock
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        loading={deleting}
        title="Delete Product"
        message={`Are you sure you want to permanently remove "${deleteTarget?.name}" from MarketGrid?`}
        confirmLabel="Delete Product"
      />
    </DashboardLayout>
  );
}
