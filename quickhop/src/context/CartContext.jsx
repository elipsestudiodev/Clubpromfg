import { createContext, useContext, useEffect, useState } from "react";
import { BASE_API } from "../utils/api";
import {
  getBasePrice,
  getEffectiveUnitPrice,
  normalizeAllowedQty,
} from "../utils/moq";

const CartContext = createContext();

export const CartProvider = ({ children }) => {
  const [cartItems, setCartItems] = useState(() => {
    const saved = localStorage.getItem("cart");
    return saved ? JSON.parse(saved) : [];
  });

  // Persist cart
  useEffect(() => {
    localStorage.setItem("cart", JSON.stringify(cartItems));
  }, [cartItems]);

  // Auto-enrich cart items missing SKU or MOQ metadata from backend API
  useEffect(() => {
    cartItems.forEach(async (item) => {
      if ((!item.sku || item.moqEnabled === undefined || item.moqPricingMode === undefined || item.mtoEnabled === undefined) && item.id) {
        try {
          const res = await fetch(`${BASE_API}/product/${item.id}`);
          if (res.ok) {
            const data = await res.json();
            if (data?.id) {
              setCartItems((prev) =>
                prev.map((i) => {
                  if (i.id !== item.id) return i;
                  const enriched = {
                    ...i,
                    sku: i.sku || data.sku,
                    basePrice: getBasePrice({
                      ...i,
                      regularPrice: data.regularPrice,
                      salePrice: data.salePrice,
                    }),
                    moqEnabled: Boolean(data.moqEnabled),
                    moqQuantity: data.moqQuantity || 6,
                    moqDiscountPercent: Number(data.moqDiscountPercent ?? 10),
                    moqPricingMode: data.moqPricingMode || "DISCOUNT",
                    stock: Number(data.stock ?? i.stock ?? 0),
                    color: data.color || i.color || null,
                    mtoEnabled: Boolean(data.mtoEnabled || data.mtoAlways),
                    mtoAlways: Boolean(data.mtoAlways),
                    mtoThreshold: Number(data.mtoThreshold ?? 0),
                    mtoLeadTimeWeeks: Number(data.mtoLeadTimeWeeks ?? 4),
                    mtoMoqQuantity: Number(data.mtoMoqQuantity ?? 6),
                    mtoPrice: data.mtoPrice !== null && data.mtoPrice !== undefined ? Number(data.mtoPrice) : null,
                  };
                  const validQty = normalizeAllowedQty(i.quantity, enriched, "up");
                  return {
                    ...enriched,
                    quantity: validQty,
                    price: getEffectiveUnitPrice(enriched, validQty),
                  };
                })
              );
            }
          }
        } catch (e) {
          console.error("Failed to auto-fetch product info for cart item", item.id, e);
        }
      }
    });
  }, [cartItems]);

  const addToCart = (product) => {
    setCartItems((prev) => {
      const basePrice = getBasePrice(product);
      const itemMeta = {
        ...product,
        basePrice,
        moqEnabled: Boolean(product.moqEnabled),
        moqQuantity: product.moqQuantity || 6,
        moqDiscountPercent: Number(product.moqDiscountPercent ?? 10),
        moqPricingMode: product.moqPricingMode || "DISCOUNT",
        stock: Number(product.stock ?? 0),
        color: product.color || null,
        mtoEnabled: Boolean(product.mtoEnabled || product.mtoAlways),
        mtoAlways: Boolean(product.mtoAlways),
        mtoThreshold: Number(product.mtoThreshold ?? 0),
        mtoLeadTimeWeeks: Number(product.mtoLeadTimeWeeks ?? 4),
        mtoMoqQuantity: Number(product.mtoMoqQuantity ?? 6),
        mtoPrice: product.mtoPrice !== null && product.mtoPrice !== undefined ? Number(product.mtoPrice) : null,
      };

      const existing = prev.find((item) => item.id === product.id);

      if (existing) {
        const mergedMeta = {
          ...existing,
          ...itemMeta,
          basePrice: basePrice || getBasePrice(existing),
        };
        const nextQty = normalizeAllowedQty(
          existing.quantity + (product.quantity || 1),
          mergedMeta,
          "up"
        );
        return prev.map((item) =>
          item.id === product.id
            ? {
                ...mergedMeta,
                quantity: nextQty,
                price: getEffectiveUnitPrice(mergedMeta, nextQty),
              }
            : item
        );
      }

      const validQty = normalizeAllowedQty(product.quantity || 1, itemMeta, "up");
      return [
        ...prev,
        {
          ...itemMeta,
          quantity: validQty,
          price: getEffectiveUnitPrice(itemMeta, validQty),
        },
      ];
    });
  };

  const updateQuantity = (id, targetQty, direction = "up") => {
    setCartItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const validQty = normalizeAllowedQty(targetQty, item, direction);
        return {
          ...item,
          quantity: validQty,
          price: getEffectiveUnitPrice(item, validQty),
        };
      })
    );
  };

  const removeFromCart = (id) => {
    setCartItems((prev) => prev.filter((item) => item.id !== id));
  };

  const clearCart = () => setCartItems([]);

  return (
    <CartContext.Provider
      value={{ cartItems, addToCart, updateQuantity, removeFromCart, clearCart }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => useContext(CartContext);
