import React, { createContext, useContext, useEffect, useState } from "react";
import { BASE_URL } from "../utils/api";
import {
  getBasePrice,
  getEffectiveUnitPrice,
  normalizeAllowedQty,
} from "../utils/moq";

const CartContext = createContext();

export const CartProvider = ({ children }) => {
  // Load cart from localStorage on first render
  const [carts, setCarts] = useState(() => {
    const savedCart = localStorage.getItem("cart");
    return savedCart ? JSON.parse(savedCart) : [];
  });

  // Store captured 3D Configurator build snapshots (Left & Right angle views)
  const [buildSnapshots, setBuildSnapshotsState] = useState(() => {
    try {
      const saved = localStorage.getItem("greengrass_build_snapshots");
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const setBuildSnapshots = (snapshots) => {
    const clean = Array.isArray(snapshots)
      ? snapshots.filter((s) => s && typeof s.dataUrl === "string" && s.dataUrl.length > 0).slice(0, 4)
      : [];
    setBuildSnapshotsState(clean);
    try {
      if (clean.length > 0) {
        localStorage.setItem("greengrass_build_snapshots", JSON.stringify(clean));
      } else {
        localStorage.removeItem("greengrass_build_snapshots");
      }
    } catch {
      // Ignore quota exceeded — keep in memory for current checkout session
    }
  };

  // Save to localStorage whenever cart changes; auto-clear stale build snapshots when cart is empty
  useEffect(() => {
    localStorage.setItem("cart", JSON.stringify(carts));
    if (carts.length === 0 && buildSnapshots.length > 0) {
      setBuildSnapshots([]);
    }
  }, [carts, buildSnapshots.length]);

  // Auto-enrich older cart items missing MOQ metadata from backend
  useEffect(() => {
    carts.forEach(async (item) => {
      if ((item.moqEnabled === undefined || item.moqPricingMode === undefined || item.logoEligible === undefined || item.mtoEnabled === undefined) && item.id) {
        try {
          const res = await fetch(`${BASE_URL}/product/${item.id}`);
          if (res.ok) {
            const data = await res.json();
            if (data?.id) {
              setCarts((prev) =>
                prev.map((i) => {
                  if (i.id !== item.id) return i;
                  const enriched = {
                    ...i,
                    basePrice: getBasePrice({
                      ...i,
                      regularPrice: data.regularPrice,
                      salePrice: data.salePrice,
                    }),
                    moqEnabled: Boolean(data.moqEnabled),
                    moqQuantity: data.moqQuantity || 6,
                    moqDiscountPercent: Number(data.moqDiscountPercent ?? 10),
                    moqPricingMode: data.moqPricingMode || "DISCOUNT",
                    logoEligible: Boolean(data.logoEligible),
                    maxLogos: Math.max(1, Number(data.maxLogos || 1)),
                    stock: Number(data.stock ?? i.stock ?? 0),
                    color: data.color || i.color || null,
                    mtoEnabled: Boolean(data.mtoEnabled || data.mtoAlways),
                    mtoAlways: Boolean(data.mtoAlways),
                    mtoThreshold: Number(data.mtoThreshold ?? 0),
                    mtoLeadTimeWeeks: Number(data.mtoLeadTimeWeeks ?? 4),
                    mtoMoqQuantity: Number(data.mtoMoqQuantity ?? 6),
                    mtoPrice: data.mtoPrice !== null && data.mtoPrice !== undefined ? Number(data.mtoPrice) : null,
                  };
                  const validQty = normalizeAllowedQty(i.qty || 1, enriched, "up");
                  return {
                    ...enriched,
                    qty: validQty,
                    price: getEffectiveUnitPrice(enriched, validQty),
                  };
                })
              );
            }
          }
        } catch (err) {
          console.warn("Failed to enrich MOQ data for cart item", item.id, err);
        }
      }
    });
  }, [carts]);

  // Add products to cart
  const addItem = (newItems) => {
    const list = Array.isArray(newItems) ? newItems : [newItems];
    setCarts((prev) => {
      const updated = [...prev];

      list.forEach((item) => {
        const basePrice = getBasePrice(item);
        const itemMeta = {
          ...item,
          basePrice,
          moqEnabled: Boolean(item.moqEnabled),
          moqQuantity: item.moqQuantity || 6,
          moqDiscountPercent: Number(item.moqDiscountPercent ?? 10),
          moqPricingMode: item.moqPricingMode || "DISCOUNT",
          logoEligible: Boolean(item.logoEligible),
          maxLogos: Math.max(1, Number(item.maxLogos || 1)),
          stock: Number(item.stock ?? 0),
          color: item.color || null,
          mtoEnabled: Boolean(item.mtoEnabled || item.mtoAlways),
          mtoAlways: Boolean(item.mtoAlways),
          mtoThreshold: Number(item.mtoThreshold ?? 0),
          mtoLeadTimeWeeks: Number(item.mtoLeadTimeWeeks ?? 4),
          mtoMoqQuantity: Number(item.mtoMoqQuantity ?? 6),
          mtoPrice: item.mtoPrice !== null && item.mtoPrice !== undefined ? Number(item.mtoPrice) : null,
          selectedLogos: Array.isArray(item.selectedLogos) ? item.selectedLogos : [],
        };
        const index = updated.findIndex((i) => i.id === item.id);
        if (index > -1) {
          const merged = {
            ...updated[index],
            ...itemMeta,
            basePrice: basePrice || getBasePrice(updated[index]),
          };
          const nextQty = normalizeAllowedQty(
            (updated[index].qty || 1) + (item.qty || 1),
            merged,
            "up"
          );
          updated[index] = {
            ...merged,
            qty: nextQty,
            price: getEffectiveUnitPrice(merged, nextQty),
          };
        } else {
          const validQty = normalizeAllowedQty(item.qty || 1, itemMeta, "up");
          updated.push({
            ...itemMeta,
            qty: validQty,
            price: getEffectiveUnitPrice(itemMeta, validQty),
          });
        }
      });

      return updated;
    });
  };

  // Update quantity (enforcing MOQ per color/SKU and updating 10% wholesale price)
  const updateQty = (id, qty, direction = "up") => {
    if (qty < 1) return;
    setCarts((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const validQty = normalizeAllowedQty(qty, item, direction);
        return {
          ...item,
          qty: validQty,
          price: getEffectiveUnitPrice(item, validQty),
        };
      })
    );
  };

  // Update attached custom logos for a cart item (Green Grass Logo Library)
  const updateItemLogos = (id, selectedLogos) => {
    setCarts((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              selectedLogos: Array.isArray(selectedLogos) ? selectedLogos : [],
            }
          : item
      )
    );
  };

  // Remove product
  const removeItem = (id) => {
    setCarts((prev) => {
      const next = prev.filter((item) => item.id !== id);
      if (next.length === 0) {
        setBuildSnapshots([]);
      }
      return next;
    });
  };

  // Clear all cart
  const clearCart = () => {
    setCarts([]);
    setBuildSnapshots([]);
  };

  return (
    <CartContext.Provider
      value={{
        carts,
        addItem,
        updateQty,
        updateItemLogos,
        removeItem,
        clearCart,
        buildSnapshots,
        setBuildSnapshots,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => useContext(CartContext);
