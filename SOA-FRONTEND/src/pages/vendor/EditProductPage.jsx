import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Boxes, IndianRupee, Loader2, Save, Tag } from 'lucide-react';
import toast from 'react-hot-toast';
import { productApi } from '../../api/productApi';
import { useAuth } from '../../context/AuthContext';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { VENDOR_NAV_ITEMS } from './VendorDashboard';
import { Card } from '../../components/common/Card';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { ErrorState } from '../../components/common/ErrorState';
import { ProductImagePicker } from '../../components/products/ProductImagePicker';
import { extractErrorMessage } from '../../utils/formatters';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export function EditProductPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { vendorProfile, vendorLoading } = useAuth();

  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [quantity, setQuantity] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useDocumentTitle(name ? `Edit ${name}` : 'Edit Product');

  const fetchProduct = useCallback(async () => {
    if (!vendorProfile?.id) return;
    setLoading(true);
    setLoadError('');
    try {
      const product = await productApi.getProductById(id);
      if (Number(product.vendorId) !== Number(vendorProfile.id)) {
        setLoadError('You can only edit products belonging to your own vendor store.');
        return;
      }
      setName(product.name || '');
      setPrice(String(product.price ?? ''));
      setQuantity(String(product.quantity ?? ''));
      setImageUrl(product.imageUrl || '');
    } catch (err) {
      setLoadError(extractErrorMessage(err, 'Failed to load product details.'));
    } finally {
      setLoading(false);
    }
  }, [id, vendorProfile?.id]);

  useEffect(() => {
    if (vendorProfile?.id) {
      fetchProduct();
    }
  }, [vendorProfile?.id, fetchProduct]);

  if (vendorLoading) {
    return (
      <DashboardLayout title="Edit Product" navItems={VENDOR_NAV_ITEMS}>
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
    if (!validate()) return;

    setSubmitting(true);
    try {
      const updated = await productApi.updateProduct(id, {
        name,
        price: Number(price),
        quantity: Number(quantity),
        imageUrl,
      });
      toast.success(`Updated "${updated.name}"`);
      navigate('/vendor/products');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to update product.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout
      title={`Edit Product #${id}`}
      subtitle={`Update pricing, title, or stock count for ${vendorProfile.name}.`}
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
        {loading ? (
          <Card padding="p-8" className="flex items-center justify-center py-14">
            <Loader2 className="h-6 w-6 animate-spin text-electric-600" />
          </Card>
        ) : loadError ? (
          <ErrorState title="Cannot edit product" message={loadError} onRetry={fetchProduct} />
        ) : (
          <Card padding="p-6 sm:p-8">
            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              <Input
                label="Product Name"
                name="name"
                required
                icon={Tag}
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
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  error={errors.price}
                />

                <Input
                  label="Stock Quantity"
                  name="quantity"
                  type="number"
                  min="0"
                  step="1"
                  required
                  icon={Boxes}
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  error={errors.quantity}
                />
              </div>

              <ProductImagePicker
                value={imageUrl}
                onChange={setImageUrl}
                productName={name}
                productId={id}
                error={errors.imageUrl}
              />

              <div className="flex items-center justify-end gap-3 pt-2">
                <Link to="/vendor/products">
                  <Button variant="outline" disabled={submitting}>
                    Cancel
                  </Button>
                </Link>
                <Button type="submit" variant="primary" loading={submitting}>
                  <Save className="h-4 w-4" />
                  Save Changes
                </Button>
              </div>
            </form>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
}
