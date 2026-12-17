/**
 * Wholesale MOQ (Minimum Order Quantity), Bulk Pricing & Made-to-Order (MTO) Helper
 *
 * Client Business Rules:
 * 1. Wholesale MOQ (per product/color — cannot be combined across colors):
 *    - Qty 1: Allowed at single-unit price (unless item is strictly MTO)
 *    - Qty 2..(moqQuantity - 1) (default 2–5): NOT available
 *    - Qty >= moqQuantity (default 6+): Allowed at wholesale price
 *    - Pricing modes: "DISCOUNT" (base = 1-pc, MOQ+ = -X%) or "SURCHARGE" (base = MOQ+, 1-pc = +X%)
 *
 * 2. Made to Order (MTO):
 *    - `mtoAlways`: Product is permanently MTO (strict minimum `mtoMoqQuantity`, default 6+, qty 1–5 disabled; stock never touched).
 *    - `mtoEnabled` + `stock <= mtoThreshold`: Automatically flips to MTO (strict minimum `mtoMoqQuantity`, default 6+, qty 1–5 disabled).
 *    - `mtoEnabled` + `qty > stock` (e.g. 6 in stock, customer orders 7 or 12):
 *      The in-stock inventory (6) is NOT touched; the ENTIRE requested qty (7 or 12) is submitted as MTO
 *      with `mtoLeadTimeWeeks` (default 4 weeks) lead time.
 *    - Optional `mtoPrice`: Custom unit price when fulfilled as MTO.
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

function getMtoConfig(product) {
  const mtoAlways = Boolean(product?.mtoAlways);
  const mtoEnabled = mtoAlways || Boolean(product?.mtoEnabled);
  const rawThreshold = parseInt(product?.mtoThreshold, 10);
  const mtoThreshold = Number.isFinite(rawThreshold) ? Math.max(0, rawThreshold) : 0;
  const mtoLeadTimeWeeks = Math.max(1, parseInt(product?.mtoLeadTimeWeeks, 10) || 4);
  const mtoMoqQuantity = Math.max(2, parseInt(product?.mtoMoqQuantity, 10) || 6);
  const rawMtoPrice =
    product?.mtoPrice !== null && product?.mtoPrice !== undefined && product?.mtoPrice !== ""
      ? Number(product.mtoPrice)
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

/**
 * Returns true if the product is strictly in MTO mode regardless of requested qty
 * (either permanently MTO or current stock <= mtoThreshold).
 * In strict MTO mode, quantities 1..(mtoMoqQuantity - 1) are disabled.
 */
function isStrictMtoProduct(product) {
  const { mtoEnabled, mtoAlways, mtoThreshold } = getMtoConfig(product);
  if (!mtoEnabled) return false;
  if (mtoAlways) return true;
  const stock = Number(product?.stock ?? 0);
  return stock <= mtoThreshold;
}

/**
 * Determines whether a specific requested quantity for a product will be fulfilled as MTO.
 * Key client rule: If 6 are in stock and customer orders 7 or 12, stock is NOT touched and
 * the entire order line switches to MTO (4-week lead time).
 */
function evaluateMtoStatus(product, qty) {
  const n = Math.max(1, parseInt(qty, 10) || 1);
  const cfg = getMtoConfig(product);
  const availableStock = Math.max(0, parseInt(product?.stock, 10) || 0);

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

function isValidMoqQuantity(product, qty) {
  const n = parseInt(qty, 10);
  if (!Number.isFinite(n) || n < 1) return false;
  const mto = getMtoConfig(product);
  if (isStrictMtoProduct(product)) {
    return n >= mto.mtoMoqQuantity;
  }
  const { enabled, moqQty } = getMoqConfig(product);
  if (!enabled) return true;
  return n === 1 || n >= moqQty;
}

function validateMoqQuantity(product, qty) {
  const n = parseInt(qty, 10);
  const { enabled, moqQty, discountPercent, pricingMode } = getMoqConfig(product);
  const mto = getMtoConfig(product);

  if (!Number.isFinite(n) || n < 1) {
    return {
      valid: false,
      message: `Invalid quantity for "${product?.name || "product"}".`,
    };
  }

  const colorTag = product?.color ? ` (${product.color})` : "";

  // Strict MTO (Always MTO or stock <= threshold): minimum is strictly mtoMoqQuantity (1..5 disabled)
  if (isStrictMtoProduct(product)) {
    if (n < mto.mtoMoqQuantity) {
      return {
        valid: false,
        message: `"${product?.name || "Product"}"${colorTag} is Made to Order (${mto.mtoLeadTimeWeeks}-week lead time) and requires a minimum order of ${mto.mtoMoqQuantity} pieces (quantities 1–${mto.mtoMoqQuantity - 1} are not available).`,
      };
    }
    return { valid: true };
  }

  // If qty exceeds available stock on an MTO-enabled product, enforce MTO MOQ (default 6+)
  const evalMto = evaluateMtoStatus(product, n);
  if (evalMto.isMto && n < mto.mtoMoqQuantity) {
    return {
      valid: false,
      message: `"${product?.name || "Product"}"${colorTag} switches to Made to Order (${mto.mtoLeadTimeWeeks}-week lead time) when ordering more than available stock (${evalMto.availableStock}), which requires at least ${mto.mtoMoqQuantity} pieces.`,
    };
  }

  if (!enabled) {
    return { valid: true };
  }
  if (n === 1 || n >= moqQty) {
    return { valid: true };
  }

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
  const sale =
    product?.salePrice !== null && product?.salePrice !== undefined
      ? Number(product.salePrice)
      : NaN;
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
  const mtoCfg = getMtoConfig(product);
  const mtoStatus = evaluateMtoStatus(product, n);

  if (mtoStatus.isMto && mtoCfg.mtoPrice !== null) {
    return Math.round(mtoCfg.mtoPrice * 100) / 100;
  }

  const { enabled, moqQty } = getMoqConfig(product);
  if (!enabled) return Math.round(getBaseUnitPrice(product) * 100) / 100;
  return n >= moqQty ? getWholesaleUnitPrice(product) : getSingleUnitPrice(product);
}

module.exports = {
  getMoqConfig,
  getMtoConfig,
  isStrictMtoProduct,
  evaluateMtoStatus,
  isValidMoqQuantity,
  validateMoqQuantity,
  getBaseUnitPrice,
  getSingleUnitPrice,
  getWholesaleUnitPrice,
  getEffectiveUnitPrice,
};
