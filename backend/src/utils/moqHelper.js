/**
 * Wholesale MOQ (Minimum Order Quantity) & Bulk Pricing Helper
 *
 * Client Business Rules:
 * - When `moqEnabled` is true on a Product (each color is its own Product/SKU):
 *   • Qty 1: Allowed at single-unit price
 *   • Qty 2 .. (moqQuantity - 1) (default 2, 3, 4, 5): NOT available
 *   • Qty >= moqQuantity (default 6+): Allowed at wholesale price
 * - Two Pricing Modes (`moqPricingMode`):
 *   1. "DISCOUNT" (default): Base price is 1-pc price; Qty MOQ+ gets `-moqDiscountPercent%` discount.
 *   2. "SURCHARGE": Base price is wholesale (MOQ+) price; Qty 1 gets `+moqDiscountPercent%` single-unit markup.
 * - Strictly enforced per product/color (colors cannot be combined to meet MOQ).
 */

function getMoqConfig(product) {
  const enabled = Boolean(product?.moqEnabled);
  const moqQty = Math.max(2, parseInt(product?.moqQuantity, 10) || 6);
  const pricingMode =
    String(product?.moqPricingMode || "DISCOUNT").toUpperCase() === "SURCHARGE"
      ? "SURCHARGE"
      : "DISCOUNT";
  const maxPct = pricingMode === "SURCHARGE" ? 500 : 90;
  const rawPct = Number(product?.moqDiscountPercent ?? 10);
  const discountPercent = Number.isFinite(rawPct)
    ? Math.min(maxPct, Math.max(0, rawPct))
    : 10;

  return { enabled, moqQty, discountPercent, pricingMode };
}

function isValidMoqQuantity(product, qty) {
  const n = parseInt(qty, 10);
  if (!Number.isFinite(n) || n < 1) return false;
  const { enabled, moqQty } = getMoqConfig(product);
  if (!enabled) return true;
  return n === 1 || n >= moqQty;
}

function validateMoqQuantity(product, qty) {
  const n = parseInt(qty, 10);
  const { enabled, moqQty, discountPercent, pricingMode } = getMoqConfig(product);
  if (!Number.isFinite(n) || n < 1) {
    return {
      valid: false,
      message: `Invalid quantity for "${product?.name || "product"}".`,
    };
  }
  if (!enabled) {
    return { valid: true };
  }
  if (n === 1 || n >= moqQty) {
    return { valid: true };
  }
  const colorTag = product?.color ? ` (${product.color})` : "";
  const blockedRange = moqQty > 2 ? `2–${moqQty - 1}` : "invalid quantities";
  const pricingDesc =
    pricingMode === "SURCHARGE"
      ? `quantity 1 (+${discountPercent}% single-unit price) or at least ${moqQty} pieces (wholesale base price)`
      : `quantity 1 (regular price) or at least ${moqQty} pieces (${discountPercent}% wholesale discount)`;
  return {
    valid: false,
    message: `"${product?.name || "Product"}"${colorTag} requires ${pricingDesc}. Quantities ${blockedRange} are not available. MOQ applies per color and cannot be combined.`,
  };
}

function getBaseUnitPrice(product) {
  const sale = product?.salePrice !== null && product?.salePrice !== undefined ? Number(product.salePrice) : NaN;
  const reg = Number(product?.regularPrice ?? product?.price ?? 0);
  if (Number.isFinite(sale) && sale > 0) return sale;
  return Number.isFinite(reg) ? reg : 0;
}

function getSingleUnitPrice(product) {
  const basePrice = getBaseUnitPrice(product);
  const { enabled, discountPercent, pricingMode } = getMoqConfig(product);
  if (enabled && pricingMode === "SURCHARGE" && discountPercent > 0) {
    return Math.round(basePrice * (1 + discountPercent / 100) * 100) / 100;
  }
  return Math.round(basePrice * 100) / 100;
}

function getWholesaleUnitPrice(product) {
  const basePrice = getBaseUnitPrice(product);
  const { enabled, discountPercent, pricingMode } = getMoqConfig(product);
  if (enabled && pricingMode === "DISCOUNT" && discountPercent > 0) {
    return Math.round(basePrice * (1 - discountPercent / 100) * 100) / 100;
  }
  return Math.round(basePrice * 100) / 100;
}

function getEffectiveUnitPrice(product, qty) {
  const n = Math.max(1, parseInt(qty, 10) || 1);
  const { enabled, moqQty } = getMoqConfig(product);
  if (!enabled) return Math.round(getBaseUnitPrice(product) * 100) / 100;
  return n >= moqQty ? getWholesaleUnitPrice(product) : getSingleUnitPrice(product);
}

module.exports = {
  getMoqConfig,
  isValidMoqQuantity,
  validateMoqQuantity,
  getBaseUnitPrice,
  getSingleUnitPrice,
  getWholesaleUnitPrice,
  getEffectiveUnitPrice,
};
