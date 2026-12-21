import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, ShoppingCart, CheckCircle2, AlertCircle } from "lucide-react";
import { useCart } from "../context/CartContext";
import { BASE_URL } from "../utils/api";

export const CONFIGURATOR_BASE_URL =
  "https://configurator.clubpromfg.com/product";

const ALLOWED_ORIGINS = new Set([
  "https://configurator.clubpromfg.com",
  "https://legacy.elipsestudio.com",
  "http://legacy.elipsestudio.com",
  "http://localhost:3000",
  "http://localhost:5173",
  "http://localhost:5174",
]);

/**
 * Maps any GreenGrass brand slug or brand name to its 3D Configurator slug.
 * Returns null for brands that do not use the 3D configurator.
 */
export function resolveConfiguratorSlug(slug, brandName) {
  const key = String(slug || brandName || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  if (key === "clubcar") return "club-car";
  if (key === "ezgo") return "ezgo";
  if (key === "yamaha") return "yamaha";
  return null;
}

/**
 * Resolves a single configurator build item against the ClubPro backend
 * so CartContext and NMI Checkout receive the real Product ID, SKU, Stock,
 * MOQ rules, and Logo Library eligibility.
 */
async function resolveBackendProduct(rawItem, contextBrand, contextModel) {
  const qty = Math.max(1, parseInt(rawItem?.qty ?? rawItem?.quantity ?? 1, 10) || 1);

  // 1. Direct lookup if configurator already passes a numeric backend product ID
  const directId = Number(rawItem?.productId ?? rawItem?.id);
  if (Number.isInteger(directId) && directId > 0) {
    try {
      const res = await fetch(`${BASE_URL}/product/${directId}`);
      if (res.ok) {
        const dbProd = await res.json();
        if (dbProd?.id) {
          return {
            ...dbProd,
            price:
              Number(dbProd.salePrice) > 0
                ? Number(dbProd.salePrice)
                : Number(dbProd.regularPrice ?? rawItem?.price ?? 0),
            qty,
          };
        }
      }
    } catch (err) {
      console.warn("[ConfiguratorBridge] Direct product ID lookup failed:", err);
    }
  }

  // 2. Match via POST /api/products/search using brand + model + product name / SKU / color
  try {
    const searchPayload = {
      brand: rawItem?.brand || contextBrand || undefined,
      model: rawItem?.model || contextModel || undefined,
      product: rawItem?.name || rawItem?.productName || rawItem?.title || undefined,
      sku: rawItem?.sku || undefined,
      color: rawItem?.color || undefined,
      limit: 1,
      includeRelated: false,
    };

    const res = await fetch(`${BASE_URL}/products/search`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(searchPayload),
    });

    if (res.ok) {
      const data = await res.json();
      const matched = Array.isArray(data?.products) ? data.products[0] : null;
      if (matched?.id) {
        return {
          ...matched,
          price:
            Number(matched.salePrice) > 0
              ? Number(matched.salePrice)
              : Number(matched.regularPrice ?? rawItem?.price ?? 0),
          qty,
        };
      }
    }
  } catch (err) {
    console.warn("[ConfiguratorBridge] Product search lookup failed:", err);
  }

  // 3. Fallback if item could not be matched in DB yet
  return {
    id: directId || `cfg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: rawItem?.name || rawItem?.productName || rawItem?.title || "Configured Item",
    sku: rawItem?.sku || "",
    color: rawItem?.color || null,
    price: Number(rawItem?.price ?? rawItem?.unitPrice ?? 0),
    regularPrice: Number(rawItem?.price ?? rawItem?.unitPrice ?? 0),
    imageOne: rawItem?.image || null,
    qty,
  };
}

export default function ConfiguratorIframe({ configuratorSlug, brandName }) {
  const iframeRef = useRef(null);
  const navigate = useNavigate();
  const { addItem, setBuildSnapshots } = useCart();

  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [syncingCart, setSyncingCart] = useState(false);
  const [bridgeStatus, setBridgeStatus] = useState(null); // { type: 'success' | 'error', text: string }

  const iframeSrc = `${CONFIGURATOR_BASE_URL}/${configuratorSlug}`;

  // Reset loader whenever brand slug changes
  useEffect(() => {
    setIframeLoaded(false);
    setBridgeStatus(null);
  }, [configuratorSlug]);

  // Listen for Add-to-Cart / Build Summary checkout events from the 3D Configurator iframe
  useEffect(() => {
    const handleMessage = async (event) => {
      // Allow messages from legacy.elipsestudio.com (and local dev)
      if (!ALLOWED_ORIGINS.has(event.origin)) return;

      const data = event.data;
      if (!data || typeof data !== "object") return;

      const msgType = String(data.type || "").toUpperCase();
      const isAddToCartEvent =
        msgType === "CLUBPRO_CONFIGURATOR_ADD_TO_CART" ||
        msgType === "CLUBPRO_ADD_TO_CART" ||
        msgType === "CLUBPRO_BUILD_CHECKOUT" ||
        msgType === "ADD_TO_CART";

      if (!isAddToCartEvent) return;

      const incomingItems = Array.isArray(data.items)
        ? data.items
        : data.item
        ? [data.item]
        : [];

      if (incomingItems.length === 0) {
        setBridgeStatus({
          type: "error",
          text: "No items were selected in the configurator build summary.",
        });
        event.source?.postMessage?.(
          { type: "CLUBPRO_ADD_TO_CART_ACK", success: false, error: "No items provided" },
          event.origin
        );
        return;
      }

      setSyncingCart(true);
      setBridgeStatus(null);

      try {
        const resolvedItems = await Promise.all(
          incomingItems.map((item) =>
            resolveBackendProduct(item, data.brand || brandName, data.model)
          )
        );

        addItem(resolvedItems);

        // Store live 3D Right/Left build snapshots captured by the configurator
        if (Array.isArray(data.buildSnapshots) && data.buildSnapshots.length > 0) {
          setBuildSnapshots(data.buildSnapshots);
        }

        // Notify the iframe that items were added cleanly
        event.source?.postMessage?.(
          {
            type: "CLUBPRO_ADD_TO_CART_ACK",
            success: true,
            count: resolvedItems.length,
          },
          event.origin
        );

        const shouldRedirect = data.redirectToCheckout !== false;
        setBridgeStatus({
          type: "success",
          text: shouldRedirect
            ? `${resolvedItems.length} build item(s) added to cart! Redirecting to Checkout...`
            : `${resolvedItems.length} build item(s) added to your cart.`,
        });

        if (shouldRedirect) {
          setTimeout(() => {
            navigate("/checkout");
          }, 450);
        }
      } catch (err) {
        console.error("[ConfiguratorBridge] Failed to add configured items:", err);
        setBridgeStatus({
          type: "error",
          text: "Could not add configured items to cart. Please try again.",
        });
        event.source?.postMessage?.(
          { type: "CLUBPRO_ADD_TO_CART_ACK", success: false, error: err.message },
          event.origin
        );
      } finally {
        setSyncingCart(false);
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [addItem, setBuildSnapshots, brandName, navigate]);

  return (
    <div className="container mx-auto px-4 md:px-6">
      {/* Status Banner when receiving items from Configurator */}
      {(syncingCart || bridgeStatus) && (
        <div
          className={`mb-4 px-4 py-3 rounded-xl border flex items-center justify-between gap-3 text-sm font-medium shadow-sm ${
            bridgeStatus?.type === "error"
              ? "bg-red-50 border-red-200 text-red-700"
              : "bg-emerald-50 border-emerald-200 text-emerald-800"
          }`}
        >
          <div className="flex items-center gap-2.5">
            {syncingCart ? (
              <Loader2 className="w-4 h-4 animate-spin text-amber-600" />
            ) : bridgeStatus?.type === "error" ? (
              <AlertCircle className="w-4 h-4 text-red-600" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            )}
            <span>
              {syncingCart
                ? "Syncing your configured build to cart..."
                : bridgeStatus?.text}
            </span>
          </div>
          {bridgeStatus?.type === "success" && (
            <button
              type="button"
              onClick={() => navigate("/checkout")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#f9c821] hover:bg-[#e8b71d] text-black font-bold text-xs"
            >
              <ShoppingCart className="w-3.5 h-3.5" /> Go to Checkout
            </button>
          )}
        </div>
      )}

      {/* Single Dynamic 3D Configurator Iframe */}
      <div className="relative z-0 w-full rounded-2xl overflow-hidden border border-gray-200 bg-white">
        {!iframeLoaded && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-white/90 backdrop-blur-xs">
            <Loader2 className="w-10 h-10 animate-spin text-[#f9c821] mb-3" />
            <p className="text-sm font-semibold text-gray-700">
              Loading {brandName || configuratorSlug} 3D Configurator...
            </p>
          </div>
        )}

        <iframe
          key={configuratorSlug}
          ref={iframeRef}
          src={iframeSrc}
          title={`${brandName || configuratorSlug} 3D Golf Cart Configurator`}
          onLoad={() => setIframeLoaded(true)}
          allow="fullscreen; clipboard-write"
          className="w-full min-h-[780px] h-[calc(100vh-140px)] border-0 block"
        />
      </div>
    </div>
  );
}
