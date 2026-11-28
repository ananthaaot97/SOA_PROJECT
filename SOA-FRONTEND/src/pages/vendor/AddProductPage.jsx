import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft, IndianRupee, Loader2, PackagePlus, Tag, Boxes } from 'lucide-react';
import toast from 'react-hot-toast';
import { productApi } from '../../api/productApi';
import { useAuth } from '../../context/AuthContext';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { VENDOR_NAV_ITEMS } from './VendorDashboard';
import { Card } from '../../components/common/Card';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { ProductImagePicker } from '../../components/products/ProductImagePicker';
import { extractErrorMessage } from '../../utils/formatters';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export function AddProductPage() {
  useDocumentTitle('Add Product');
  const { vendorProfile, vendorLoading } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [quantity, setQuantity] = useState('10');
  const [imageUrl, setImageUrl] = useState('');
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (vendorLoading) {
    return (
      <DashboardLayout title="Add Product" navItems={VENDOR_NAV_ITEMS}>
        <div className="py-16 flex justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-electric-600" />
        </div>
      </DashboardLayout>
    );
  }

  if (!vendorProfile) {
    return <Navigate to="/vendor/onboarding" replace />;
  }

  const validate = () => {
    const next = {};
    if (!name.trim() || name.trim().length < 2) {
      next.name = 'Product name must be at least 2 characters.';
    }
    const parsedPrice = Number(price);
    if (price === '' || Number.isNaN(parsedPrice) || parsedPrice <= 0) {
      next.price = 'Price must be greater than 0.';
    }
    const parsedQty = Number(quantity);
    if (quantity === '' || !Number.isInteger(parsedQty) || parsedQty < 0) {
      next.quantity = 'Stock quantity must be a whole number (0 or more).';
    }
    if (imageUrl.trim() && !/^(https?:\/\/|data:image\/)/i.test(imageUrl.trim())) {
      next.imageUrl = 'Picture URL must start with http://, https://, or be an uploaded image.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    if (!validate()) return;

    setSubmitting(true);
    try {
      const created = await productApi.createProduct({
        name,
        price: Number(price),
        quantity: Number(quantity),
        imageUrl,
      });
      toast.success(`Published "${created.name}" to catalog!`);
      navigate('/vendor/products');
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to create product.');
      setServerError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout
      title="Add New Product"
      subtitle={`Publish a catalog listing under ${vendorProfile.name} (Vendor #${vendorProfile.id}).`}
      navItems={VENDOR_NAV_ITEMS}
      actions={
        <Link to="/vendor/products">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4" />
            Back to Products
          </Button>
        </Link>
      }
    >
      <div className="max-w-2xl">
        <Card padding="p-6 sm:p-8">
          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            {serverError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
              >
                {serverError}
              </div>
            )}

            <Input
              label="Product Name"
              name="name"
              required
              icon={Tag}
              placeholder="e.g. Mechanical Keyboard Pro"
              value={name}
              onChange={(e) => setName(e.target.value)}
              error={errors.name}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Price (INR)"
                name="price"
                type="number"
                min="0.01"
                step="0.01"
                required
                icon={IndianRupee}
                placeholder="999.00"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                error={errors.price}
              />

              <Input
                label="Initial Stock Quantity"
                name="quantity"
                type="number"
                min="0"
                step="1"
                required
                icon={Boxes}
                placeholder="10"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                error={errors.quantity}
              />
            </div>

            <ProductImagePicker
              value={imageUrl}
              onChange={setImageUrl}
              productName={name}
              error={errors.imageUrl}
            />

            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 text-xs text-slate-600">
              Your Vendor ID (<strong>#{vendorProfile.id}</strong>) is automatically assigned by the
              Product Service using your authenticated JWT.
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <Link to="/vendor/products">
                <Button variant="outline" disabled={submitting}>
                  Cancel
                </Button>
              </Link>
              <Button type="submit" variant="primary" loading={submitting}>
                <PackagePlus className="h-4 w-4" />
                Publish Product
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </DashboardLayout>
  );
}
