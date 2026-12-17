/**
 * Wholesale MOQ (Minimum Order Quantity), Bulk Pricing & Made-to-Order (MTO) utility for GreenGrass.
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

export function getMtoConfig(item) {
  const mtoAlways = Boolean(item?.mtoAlways);
  const mtoEnabled = mtoAlways || Boolean(item?.mtoEnabled);
  const rawThreshold = parseInt(item?.mtoThreshold, 10);
  const mtoThreshold = Number.isFinite(rawThreshold) ? Math.max(0, rawThreshold) : 0;
  const mtoLeadTimeWeeks = Math.max(1, parseInt(item?.mtoLeadTimeWeeks, 10) || 4);
  const mtoMoqQuantity = Math.max(2, parseInt(item?.mtoMoqQuantity, 10) || 6);
  const rawMtoPrice =
    item?.mtoPrice !== null && item?.mtoPrice !== undefined && item?.mtoPrice !== ""
      ? Number(item.mtoPrice)
      : NaN;
  const mtoPrice = Number.isFinite(rawMtoPrice) && rawMtoPrice > 0 ? rawMtoPrice : null;

  return {
    mtoEnabled,
    mtoAlways,
    mtoThreshold,
    mtoLeadTimeWeeks,
    mtoMoqQuantity,
    mtoPrice,
  };
}

export function isStrictMtoProduct(item) {
  const { mtoEnabled, mtoAlways, mtoThreshold } = getMtoConfig(item);
  if (!mtoEnabled) return false;
  if (mtoAlways) return true;
  const stock = Number(item?.stock ?? 0);
  return stock <= mtoThreshold;
}

export function evaluateMtoStatus(item, qty) {
  const n = Math.max(1, parseInt(qty, 10) || 1);
  const cfg = getMtoConfig(item);
  const availableStock = Math.max(0, parseInt(item?.stock, 10) || 0);

  if (!cfg.mtoEnabled) {
    return {
      isMto: false,
      strictMto: false,
      reason: null,
      leadTimeWeeks: cfg.mtoLeadTimeWeeks,
      mtoMoqQuantity: cfg.mtoMoqQuantity,
      availableStock,
    };
  }
  if (cfg.mtoAlways) {
    return {
      isMto: true,
      strictMto: true,
      reason: "ALWAYS_MTO",
      leadTimeWeeks: cfg.mtoLeadTimeWeeks,
      mtoMoqQuantity: cfg.mtoMoqQuantity,
      availableStock,
    };
  }
  if (availableStock <= cfg.mtoThreshold) {
    return {
      isMto: true,
      strictMto: true,
      reason: "BELOW_THRESHOLD",
      leadTimeWeeks: cfg.mtoLeadTimeWeeks,
      mtoMoqQuantity: cfg.mtoMoqQuantity,
      availableStock,
    };
  }
  if (n > availableStock) {
    return {
      isMto: true,
      strictMto: false,
      reason: "EXCEEDS_STOCK",
      leadTimeWeeks: cfg.mtoLeadTimeWeeks,
      mtoMoqQuantity: cfg.mtoMoqQuantity,
      availableStock,
    };
  }
  return {
    isMto: false,
    strictMto: false,
    reason: null,
    leadTimeWeeks: cfg.mtoLeadTimeWeeks,
    mtoMoqQuantity: cfg.mtoMoqQuantity,
    availableStock,
  };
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
  const mtoCfg = getMtoConfig(item);
  const mtoStatus = evaluateMtoStatus(item, n);
  if (mtoStatus.isMto && mtoCfg.mtoPrice !== null) {
    return Math.round(mtoCfg.mtoPrice * 100) / 100;
  }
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
  if (isStrictMtoProduct(item)) {
    const { mtoMoqQuantity } = getMtoConfig(item);
    return q < mtoMoqQuantity ? mtoMoqQuantity : q + 1;
  }
  const { enabled, moqQty } = getMoqConfig(item);
  if (!enabled) return q + 1;
  if (q < moqQty) return moqQty;
  return q + 1;
}

export function getPrevAllowedQty(currentQty, item) {
  const q = Math.max(1, parseInt(currentQty, 10) || 1);
  if (isStrictMtoProduct(item)) {
    const { mtoMoqQuantity } = getMtoConfig(item);
    return Math.max(mtoMoqQuantity, q - 1);
  }
  const { enabled, moqQty } = getMoqConfig(item);
  if (!enabled) return Math.max(1, q - 1);
  if (q <= 1) return 1;
  if (q <= moqQty) return 1;
  return q - 1;
}

export function normalizeAllowedQty(qty, item, direction = "up") {
  const q = Math.max(1, parseInt(qty, 10) || 1);
  if (isStrictMtoProduct(item)) {
    const { mtoMoqQuantity } = getMtoConfig(item);
    return Math.max(mtoMoqQuantity, q);
  }
  const { enabled, moqQty } = getMoqConfig(item);
  if (!enabled) return q;
  if (q === 1 || q >= moqQty) return q;
  return direction === "down" ? 1 : moqQty;
}
