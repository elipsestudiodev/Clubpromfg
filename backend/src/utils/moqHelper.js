/**
 * Wholesale MOQ (Minimum Order Quantity) & Bulk Discount Helper
 *
 * Client Business Rule:
 * - When `moqEnabled` is true on a Product (each color is its own Product/SKU):
 *   • Qty 1: Allowed at regular/sale price ($X)
 *   • Qty 2 .. (moqQuantity - 1) (default 2, 3, 4, 5): NOT available
 *   • Qty >= moqQuantity (default 6+): Allowed with `moqDiscountPercent` (default 10%) discount
 * - Strictly enforced per product/color (colors cannot be combined to meet MOQ).
 */

function getMoqConfig(product) {
  const enabled = Boolean(product?.moqEnabled);
  const moqQty = Math.max(2, parseInt(product?.moqQuantity, 10) || 6);
  const rawDiscount = Number(product?.moqDiscountPercent ?? 10);
  const discountPercent = Number.isFinite(rawDiscount)
    ? Math.min(90, Math.max(0, rawDiscount))
    : 10;

  return { enabled, moqQty, discountPercent };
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
  const { enabled, moqQty, discountPercent } = getMoqConfig(product);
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
  return {
    valid: false,
    message: `"${product?.name || "Product"}"${colorTag} requires quantity 1 (regular price) or at least ${moqQty} pieces (${discountPercent}% wholesale discount). Quantities ${blockedRange} are not available. MOQ applies per color and cannot be combined.`,
  };
}

function getBaseUnitPrice(product) {
  const sale = product?.salePrice !== null && product?.salePrice !== undefined ? Number(product.salePrice) : NaN;
  const reg = Number(product?.regularPrice ?? product?.price ?? 0);
  if (Number.isFinite(sale) && sale > 0) return sale;
  return Number.isFinite(reg) ? reg : 0;
}

function getEffectiveUnitPrice(product, qty) {
  const n = Math.max(1, parseInt(qty, 10) || 1);
  const basePrice = getBaseUnitPrice(product);
  const { enabled, moqQty, discountPercent } = getMoqConfig(product);

  if (enabled && n >= moqQty && discountPercent > 0) {
    const discounted = basePrice * (1 - discountPercent / 100);
    return Math.round(discounted * 100) / 100;
  }
  return Math.round(basePrice * 100) / 100;
}

module.exports = {
  getMoqConfig,
  isValidMoqQuantity,
  validateMoqQuantity,
  getBaseUnitPrice,
  getEffectiveUnitPrice,
};
