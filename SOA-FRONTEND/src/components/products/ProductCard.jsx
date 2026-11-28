import { Link } from 'react-router-dom';
import { ShoppingCart, Store, ArrowUpRight } from 'lucide-react';
import { Card } from '../common/Card';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { ProductVisual } from '../common/ProductVisual';
import { formatCurrency, getStockStatus } from '../../utils/formatters';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';

export function ProductCard({ product }) {
  const { addToCart } = useCart();
  const { isAuthenticated, role } = useAuth();
  const stock = getStockStatus(product.quantity);
  const canBuy = !isAuthenticated || role === 'USER';

  return (
    <Card hover padding="p-4" className="flex flex-col h-full group">
      <Link to={`/products/${product.id}`} className="block mb-4 focus:outline-none">
        <div className="relative overflow-hidden rounded-xl">
          <ProductVisual
            name={product.name}
            productId={product.id}
            imageUrl={product.imageUrl}
            size="md"
            className="transition-transform duration-300 group-hover:scale-[1.02]"
          />
          <div className="absolute top-2.5 right-2.5">
            <Badge variant={stock.variant}>{stock.label}</Badge>
          </div>
        </div>
      </Link>

      <div className="flex-1 flex flex-col">
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-1.5">
          <span className="inline-flex items-center gap-1 font-medium">
            <Store className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            Vendor #{product.vendorId ?? 'N/A'}
          </span>
          <span className="tabular-nums font-medium">{product.quantity ?? 0} in stock</span>
        </div>

        <Link
          to={`/products/${product.id}`}
          className="text-base font-bold text-navy-800 hover:text-electric-600 transition-colors line-clamp-2 mb-3"
        >
          {product.name}
        </Link>

        <div className="mt-auto pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
          <div>
            <span className="block text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Price
            </span>
            <span className="text-lg font-extrabold text-navy-900 tabular-nums">
              {formatCurrency(product.price)}
            </span>
          </div>

          {canBuy ? (
            <Button
              size="sm"
              variant={stock.isAvailable ? 'primary' : 'outline'}
              disabled={!stock.isAvailable}
              onClick={() => addToCart(product, 1)}
              aria-label={`Add ${product.name} to cart`}
            >
              <ShoppingCart className="h-3.5 w-3.5" />
              {stock.isAvailable ? 'Add' : 'Sold Out'}
            </Button>
          ) : (
            <Link to={`/products/${product.id}`}>
              <Button size="sm" variant="outline">
                Details
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          )}
        </div>
      </div>
    </Card>
  );
}
