import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';

const CART_STORAGE_KEY = 'marketgrid_cart';
const CartContext = createContext(null);

function loadStoredCart() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(loadStoredCart);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors
    }
  }, [items]);

  const addToCart = useCallback((product, requestedQty = 1) => {
    if (!product || !product.id) return false;
    const availableStock = Number(product.quantity ?? product.stock ?? 0);
    if (availableStock <= 0) {
      toast.error('This product is currently out of stock.');
      return false;
    }

    const qtyToAdd = Math.max(1, Number(requestedQty) || 1);
    let addedMessage = '';
    let errorMessage = '';

    setItems((prev) => {
      const existing = prev.find((item) => Number(item.productId) === Number(product.id));
      if (existing) {
        const nextQty = existing.quantity + qtyToAdd;
        if (nextQty > availableStock) {
          errorMessage = `Only ${availableStock} unit(s) of "${product.name}" available in stock.`;
          return prev;
        }
        addedMessage = `Updated "${product.name}" quantity to ${nextQty} in cart.`;
        return prev.map((item) =>
          Number(item.productId) === Number(product.id)
            ? {
                ...item,
                name: product.name,
                price: Number(product.price),
                stock: availableStock,
                vendorId: product.vendorId,
                imageUrl: product.imageUrl || null,
                quantity: nextQty,
              }
            : item
        );
      }

      if (qtyToAdd > availableStock) {
        errorMessage = `Only ${availableStock} unit(s) of "${product.name}" available in stock.`;
        return prev;
      }

      addedMessage = `Added "${product.name}" to your cart.`;
      return [
        ...prev,
        {
          productId: Number(product.id),
          name: product.name,
          price: Number(product.price),
          stock: availableStock,
          vendorId: product.vendorId,
          imageUrl: product.imageUrl || null,
          quantity: qtyToAdd,
        },
      ];
    });

    if (errorMessage) {
      toast.error(errorMessage);
      return false;
    }
    if (addedMessage) {
      toast.success(addedMessage);
    }
    return true;
  }, []);

  const updateQuantity = useCallback((productId, nextQty) => {
    const qty = Number(nextQty);
    if (Number.isNaN(qty)) return;

    if (qty <= 0) {
      setItems((prev) => prev.filter((item) => Number(item.productId) !== Number(productId)));
      return;
    }

    setItems((prev) =>
      prev.map((item) => {
        if (Number(item.productId) !== Number(productId)) return item;
        const maxStock = Number(item.stock ?? 0);
        if (maxStock > 0 && qty > maxStock) {
          toast.error(`Maximum available stock is ${maxStock}.`);
          return { ...item, quantity: maxStock };
        }
        return { ...item, quantity: qty };
      })
    );
  }, []);

  const removeFromCart = useCallback((productId) => {
    setItems((prev) => prev.filter((item) => Number(item.productId) !== Number(productId)));
    toast.success('Removed item from cart');
  }, []);

  const removeMultipleFromCart = useCallback((productIds) => {
    const idSet = new Set(productIds.map((id) => Number(id)));
    setItems((prev) => prev.filter((item) => !idSet.has(Number(item.productId))));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const syncCartWithProducts = useCallback((latestProducts) => {
    if (!Array.isArray(latestProducts) || latestProducts.length === 0) return;
    const productMap = new Map(latestProducts.map((p) => [Number(p.id), p]));

    setItems((prev) =>
      prev.map((item) => {
        const fresh = productMap.get(Number(item.productId));
        if (!fresh) {
          return { ...item, stock: 0, missingFromCatalog: true };
        }
        return {
          ...item,
          name: fresh.name,
          price: Number(fresh.price),
          stock: Number(fresh.quantity ?? 0),
          vendorId: fresh.vendorId,
          imageUrl: fresh.imageUrl || null,
          missingFromCatalog: false,
        };
      })
    );
  }, []);

  const itemCount = useMemo(
    () => items.reduce((sum, item) => sum + Number(item.quantity || 0), 0),
    [items]
  );

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 0), 0),
    [items]
  );

  const value = useMemo(
    () => ({
      items,
      itemCount,
      uniqueCount: items.length,
      subtotal,
      addToCart,
      updateQuantity,
      removeFromCart,
      removeMultipleFromCart,
      clearCart,
      syncCartWithProducts,
    }),
    [
      items,
      itemCount,
      subtotal,
      addToCart,
      updateQuantity,
      removeFromCart,
      removeMultipleFromCart,
      clearCart,
      syncCartWithProducts,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return ctx;
}
