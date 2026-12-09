/**
 * Wholesale MOQ (Minimum Order Quantity) & Bulk Pricing utility for GreenGrass.
 * Rule (per product/color — cannot be combined across colors):
 *  - Qty 1: single-unit price (base price in DISCOUNT mode, or base + markup% in SURCHARGE mode)
 *  - Qty 2..(moqQty - 1): NOT available
 *  - Qty >= moqQty (default 6+): wholesale price (base - discount% in DISCOUNT mode, or base price in SURCHARGE mode)
 */

export function getMoqConfig(item) {
  const enabled = Boolean(item?.moqEnabled);
  const moqQty = Math.max(2, parseInt(item?.moqQuantity, 10) || 6);
  const pricingMode =
    String(item?.moqPricingMode || "DISCOUNT").toUpperCase() === "SURCHARGE"
      ? "SURCHARGE"
      : "DISCOUNT";
  const maxPct = pricingMode === "SURCHARGE" ? 500 : 90;
  const rawDisc = Number(item?.moqDiscountPercent ?? 10);
  const discountPercent = Number.isFinite(rawDisc)
    ? Math.min(maxPct, Math.max(0, rawDisc))
    : 10;
  return { enabled, moqQty, discountPercent, pricingMode };
}

export function getBasePrice(item) {
  if (item?.basePrice !== undefined && item?.basePrice !== null && Number(item.basePrice) > 0) {
    return Number(item.basePrice);
  }
  const sale = item?.salePrice !== null && item?.salePrice !== undefined ? Number(item.salePrice) : NaN;
  const reg = Number(item?.regularPrice ?? item?.price ?? 0);
  if (Number.isFinite(sale) && sale > 0) return sale;
  return Number.isFinite(reg) ? reg : 0;
}

export function getSingleUnitPrice(item) {
  const base = getBasePrice(item);
  const { enabled, discountPercent, pricingMode } = getMoqConfig(item);
  if (enabled && pricingMode === "SURCHARGE" && discountPercent > 0) {
    return Math.round(base * (1 + discountPercent / 100) * 100) / 100;
  }
  return Math.round(base * 100) / 100;
}

export function getWholesaleUnitPrice(item) {
  const base = getBasePrice(item);
  const { enabled, discountPercent, pricingMode } = getMoqConfig(item);
  if (enabled && pricingMode === "DISCOUNT" && discountPercent > 0) {
    return Math.round(base * (1 - discountPercent / 100) * 100) / 100;
  }
  return Math.round(base * 100) / 100;
}

export function getEffectiveUnitPrice(item, qty) {
  const n = Math.max(1, parseInt(qty, 10) || 1);
  const { enabled, moqQty } = getMoqConfig(item);
  if (!enabled) return Math.round(getBasePrice(item) * 100) / 100;
  return n >= moqQty ? getWholesaleUnitPrice(item) : getSingleUnitPrice(item);
}

export function isMoqDiscountActive(item, qty) {
  const n = parseInt(qty, 10) || 1;
  const { enabled, moqQty, discountPercent } = getMoqConfig(item);
  return enabled && n >= moqQty && discountPercent > 0;
}

export function isSingleUnitSurchargeActive(item, qty) {
  const n = parseInt(qty, 10) || 1;
  const { enabled, moqQty, discountPercent, pricingMode } = getMoqConfig(item);
  return enabled && n < moqQty && pricingMode === "SURCHARGE" && discountPercent > 0;
}

export function getMoqBadgeText(item, compact = false) {
  const { discountPercent, pricingMode } = getMoqConfig(item);
  if (pricingMode === "SURCHARGE") {
    return compact ? "WHOLESALE" : "WHOLESALE PRICE";
  }
  return compact ? `${discountPercent}% OFF` : `${discountPercent}% WHOLESALE OFF`;
}

export function getNextAllowedQty(currentQty, item) {
  const q = Math.max(1, parseInt(currentQty, 10) || 1);
  const { enabled, moqQty } = getMoqConfig(item);
  if (!enabled) return q + 1;
  if (q < moqQty) return moqQty;
  return q + 1;
}

export function getPrevAllowedQty(currentQty, item) {
  const q = Math.max(1, parseInt(currentQty, 10) || 1);
  const { enabled, moqQty } = getMoqConfig(item);
  if (!enabled) return Math.max(1, q - 1);
  if (q <= 1) return 1;
  if (q <= moqQty) return 1;
  return q - 1;
}

export function normalizeAllowedQty(qty, item, direction = "up") {
  const q = Math.max(1, parseInt(qty, 10) || 1);
  const { enabled, moqQty } = getMoqConfig(item);
  if (!enabled) return q;
  if (q === 1 || q >= moqQty) return q;
  return direction === "down" ? 1 : moqQty;
}
