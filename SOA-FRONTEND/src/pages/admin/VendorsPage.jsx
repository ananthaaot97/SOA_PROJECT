import { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, Loader2, Package, Search, Store, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { vendorApi } from '../../api/vendorApi';
import { productApi } from '../../api/productApi';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { ADMIN_NAV_ITEMS } from './AdminDashboard';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common/Modal';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/ErrorState';
import { TableRowSkeleton } from '../../components/common/Skeleton';
import { extractErrorMessage, formatCurrency, getStockStatus } from '../../utils/formatters';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export function VendorsPage() {
  useDocumentTitle('Manage Vendors');
  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  // Inspect vendor products modal via GET /products/vendor/{vendorId}
  const [inspectVendor, setInspectVendor] = useState(null);
  const [vendorProducts, setVendorProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [productsError, setProductsError] = useState('');

  // Delete vendor dialog
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchVendors = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await vendorApi.getAllVendors();
      setVendors([...list].sort((a, b) => Number(a.id) - Number(b.id)));
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load vendors list.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchVendors();
  }, [fetchVendors]);

  const handleOpenVendorProducts = async (vendor) => {
    setInspectVendor(vendor);
    setVendorProducts([]);
    setProductsError('');
    setLoadingProducts(true);

    try {
      const items = await productApi.getProductsByVendorId(vendor.id);
      setVendorProducts(items);
    } catch (err) {
      setProductsError(extractErrorMessage(err, 'Could not fetch products for this vendor.'));
    } finally {
      setLoadingProducts(false);
    }
  };

  const handleDeleteVendor = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await vendorApi.deleteVendor(deleteTarget.id);
      setVendors((prev) => prev.filter((v) => Number(v.id) !== Number(deleteTarget.id)));
      toast.success(`Removed vendor "${deleteTarget.name}"`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to delete vendor.'));
    } finally {
      setDeleting(false);
    }
  };

  const filteredVendors = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return vendors;
    return vendors.filter(
      (v) =>
        v.name?.toLowerCase().includes(q) ||
        v.email?.toLowerCase().includes(q) ||
        String(v.id).includes(q)
    );
  }, [vendors, search]);

  return (
    <DashboardLayout
      title="Vendors & Stores"
      subtitle="Inspect vendor accounts, audit store products, or remove vendor profiles."
      navItems={ADMIN_NAV_ITEMS}
    >
      <Card padding="p-0" className="overflow-hidden">
        <div className="p-4 sm:px-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search vendors by name, email, or ID..."
              aria-label="Search vendors"
              className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm focus:bg-white focus:border-electric-600 focus:outline-none"
            />
          </div>
          {!loading && !error && (
            <Badge variant="primary" className="tabular-nums self-start sm:self-auto">
              {filteredVendors.length} {filteredVendors.length === 1 ? 'vendor' : 'vendors'}
            </Badge>
          )}
        </div>

        {error ? (
          <div className="p-6">
            <ErrorState message={error} onRetry={fetchVendors} />
          </div>
        ) : loading ? (
          <div className="overflow-x-auto">
            <table className="w-full">
              <tbody className="divide-y divide-slate-100">
                <TableRowSkeleton cols={4} />
                <TableRowSkeleton cols={4} />
                <TableRowSkeleton cols={4} />
              </tbody>
            </table>
          </div>
        ) : filteredVendors.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Store}
              title={search ? 'No matching vendors' : 'No vendors registered'}
              description={
                search
                  ? 'No vendor matched your search filter.'
                  : 'No vendor store profiles exist in the database yet.'
              }
              action={
                search ? (
                  <Button variant="outline" size="sm" onClick={() => setSearch('')}>
                    Clear Search
                  </Button>
                ) : null
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500 border-b border-slate-100">
                <tr>
                  <th className="px-6 py-3.5">Vendor ID</th>
                  <th className="px-6 py-3.5">Store Name</th>
                  <th className="px-6 py-3.5">Account Email</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredVendors.map((vendor) => (
                  <tr key={vendor.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-6 py-4 font-bold text-navy-900 tabular-nums">
                      #{vendor.id}
                    </td>
                    <td className="px-6 py-4 font-semibold text-navy-900">{vendor.name}</td>
                    <td className="px-6 py-4 text-slate-600">{vendor.email}</td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleOpenVendorProducts(vendor)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View Products
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setDeleteTarget(vendor)}
                          aria-label={`Delete vendor ${vendor.name}`}
                          className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Vendor Products Modal (GET /products/vendor/{vendorId}) */}
      <Modal
        isOpen={Boolean(inspectVendor)}
        onClose={() => setInspectVendor(null)}
        title={inspectVendor ? `${inspectVendor.name} — Products` : 'Vendor Products'}
        subtitle={
          inspectVendor
            ? `Vendor #${inspectVendor.id} · ${inspectVendor.email}`
            : ''
        }
        maxWidth="max-w-2xl"
      >
        {loadingProducts ? (
          <div className="py-12 flex flex-col items-center gap-3">
            <Loader2 className="h-6 w-6 animate-spin text-electric-600" />
            <p className="text-xs text-slate-500">Loading products for this vendor...</p>
          </div>
        ) : productsError ? (
          <ErrorState
            message={productsError}
            onRetry={() => handleOpenVendorProducts(inspectVendor)}
          />
        ) : vendorProducts.length === 0 ? (
          <EmptyState
            icon={Package}
            title="No products listed"
            description="This vendor has not published any products to the marketplace yet."
          />
        ) : (
          <div className="max-h-96 overflow-y-auto -mx-2 px-2">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500 border-b border-slate-100">
                <tr>
                  <th className="px-4 py-2.5">ID</th>
                  <th className="px-4 py-2.5">Product</th>
                  <th className="px-4 py-2.5">Price</th>
                  <th className="px-4 py-2.5">Stock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {vendorProducts.map((item) => {
                  const stock = getStockStatus(item.quantity);
                  return (
                    <tr key={item.id}>
                      <td className="px-4 py-3 text-slate-500 tabular-nums">#{item.id}</td>
                      <td className="px-4 py-3 font-semibold text-navy-900">{item.name}</td>
                      <td className="px-4 py-3 font-semibold text-navy-800 tabular-nums">
                        {formatCurrency(item.price)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={stock.variant}>
                          {item.quantity} ({stock.label})
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Modal>

      {/* Delete Vendor Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteVendor}
        loading={deleting}
        title="Delete Vendor Profile"
        message={`Remove "${deleteTarget?.name}" (Vendor #${deleteTarget?.id})? This action deletes the vendor profile record from the Vendor Service.`}
        confirmLabel="Delete Vendor"
      />
    </DashboardLayout>
  );
}
