import type { AccessoryOption } from '../data/customizerConfig';
import type { CartEnclosureConfig } from '../data';

export const CLUBPRO_API_BASE = 'https://api.clubpromfg.com';

/**
 * Temporary auto-login credentials requested for dynamic API integration.
 * Flip `ENFORCE_AUTH_GATE` to `true` later when unauthenticated access should be blocked.
 */
export const DEFAULT_CUSTOMER_LOGIN = {
  email: 'yamanaamir2004@gmail.com',
  password: '123123123',
} as const;

export const ENFORCE_AUTH_GATE = false;

const AUTH_STORAGE_KEY = 'clubpro_customer_auth_v1';

export interface ApiCustomerUser {
  id: number;
  fullName: string;
  email: string;
}

export interface CustomerAuthSession {
  token: string;
  user: ApiCustomerUser;
}

export interface ApiBrandModelSummary {
  id: number;
  name: string;
  brandId: number;
  slug: string | null;
}

export interface ApiBrandBySlugResponse {
  id: number;
  name: string;
  path: string | null;
  logo: string | null;
  slug: string | null;
  models: ApiBrandModelSummary[];
}

export interface ApiProductType {
  id: number;
  name: string;
}

export interface ApiModelProduct {
  id: number;
  name: string;
  sku: string;
  stock: number | string | null;
  salePrice: string | number | null;
  regularPrice: string | number | null;
  moqEnabled?: boolean;
  moqQuantity?: number;
  moqDiscountPercent?: string | number | null;
  moqPricingMode?: string | null;
  logoEligible?: boolean;
  maxLogos?: number;
  color: string | null;
  imageOne?: string | null;
  imageUrl?: string | null;
  images?: string[];
  brandId?: number;
  modelId?: number;
  typeId?: number;
  description: string | null;
  slug: string | null;
  brand?: {
    id: number;
    name: string;
    slug?: string | null;
  } | null;
  model?: {
    id: number;
    name: string;
    slug?: string | null;
  } | null;
  productType?: ApiProductType | null;
}

/**
 * Payload schema for `POST https://api.clubpromfg.com/api/products/search`
 * supporting all Postman v2.1 collection variants:
 * - `{ brand, model, product, productType, color, page, limit, includeRelated }`
 * - `{ brandName, modelName }`
 * - `{ productName }`
 * - `{}` (all latest products)
 */
export interface ProductSearchPayload {
  brand?: string;
  brandName?: string;
  model?: string;
  modelName?: string;
  product?: string;
  productName?: string;
  productType?: string;
  color?: string;
  sku?: string;
  page?: number;
  limit?: number;
  includeRelated?: boolean;
}

export interface ProductSearchResponse {
  success: boolean;
  count: number;
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  filtersApplied?: {
    brand: string | null;
    model: string | null;
    productName: string | null;
    productType: string | null;
    color: string | null;
    sku: string | null;
  };
  products: ApiModelProduct[];
  relatedProducts?: ApiModelProduct[];
}

export interface ApiModelDetailResponse {
  id: number;
  name: string;
  brandId: number;
  slug: string | null;
  brand?: {
    id: number;
    name: string;
    logo: string | null;
    slug: string | null;
  };
  products: ApiModelProduct[];
}

export interface ExtractedVariantMeta {
  apiProductId: number;
  sku: string;
  colorName: string;
  price: number;
  regularPrice: number;
  salePrice: number;
  stock: number;
  moqEnabled: boolean;
  moqQuantity: number;
  moqDiscountPercent: number;
  moqPricingMode: string | null;
}

let memoryAuthSession: CustomerAuthSession | null = null;
let inflightLoginPromise: Promise<CustomerAuthSession | null> | null = null;
const brandPromiseCache = new Map<string, Promise<ApiBrandBySlugResponse>>();
const modelProductsPromiseCache = new Map<number, Promise<ApiModelProduct[]>>();
const productSearchPromiseCache = new Map<string, Promise<ProductSearchResponse>>();

function isJwtFresh(token: string): boolean {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return true;
    const payloadJson = atob(parts[1].replace(/-/g, '+').replace(/_/g, '/'));
    const payload = JSON.parse(payloadJson) as { exp?: number };
    if (typeof payload.exp !== 'number') return true;
    const nowSec = Math.floor(Date.now() / 1000);
    return payload.exp > nowSec + 60;
  } catch {
    return false;
  }
}

export function getStoredAuthSession(): CustomerAuthSession | null {
  if (memoryAuthSession && isJwtFresh(memoryAuthSession.token)) {
    return memoryAuthSession;
  }
  return null;
}

function saveAuthSession(session: CustomerAuthSession | null): void {
  memoryAuthSession = session;
  if (typeof window === 'undefined') return;
  try {
    if (session) {
      sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
    } else {
      sessionStorage.removeItem(AUTH_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

/**
 * Calls `POST /api/customers/login` when the configurator opens and caches the JWT in memory.
 */
export async function loginCustomer(
  email: string = DEFAULT_CUSTOMER_LOGIN.email,
  password: string = DEFAULT_CUSTOMER_LOGIN.password,
  forceRefresh = false
): Promise<CustomerAuthSession | null> {
  if (!forceRefresh) {
    const existing = getStoredAuthSession();
    if (existing) return existing;
    if (inflightLoginPromise) return inflightLoginPromise;
  }

  inflightLoginPromise = (async () => {
    try {
      const response = await fetch(`${CLUBPRO_API_BASE}/api/customers/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ email, password }),
      });

      if (!response.ok) {
        console.warn(`[ClubPro API] Customer login failed with HTTP ${response.status}`);
        saveAuthSession(null);
        return null;
      }

      const data = (await response.json()) as {
        token?: string;
        accessToken?: string;
        user?: ApiCustomerUser;
      };

      const token = data.token || data.accessToken;
      if (!token) {
        saveAuthSession(null);
        return null;
      }

      const session: CustomerAuthSession = {
        token,
        user: data.user || {
          id: 0,
          fullName: email.split('@')[0] || 'Customer',
          email,
        },
      };

      saveAuthSession(session);
      return session;
    } catch (err) {
      console.warn('[ClubPro API] Customer login network error:', err);
      return null;
    } finally {
      inflightLoginPromise = null;
    }
  })();

  return inflightLoginPromise;
}

async function apiGetJson<T>(path: string, retryOn401 = true): Promise<T> {
  const session = await loginCustomer();
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (session?.token) {
    headers.Authorization = `Bearer ${session.token}`;
  }

  const res = await fetch(`${CLUBPRO_API_BASE}${path}`, {
    method: 'GET',
    headers,
  });

  if (res.status === 401 && retryOn401) {
    const refreshed = await loginCustomer(
      DEFAULT_CUSTOMER_LOGIN.email,
      DEFAULT_CUSTOMER_LOGIN.password,
      true
    );
    const retryHeaders: Record<string, string> = { Accept: 'application/json' };
    if (refreshed?.token) {
      retryHeaders.Authorization = `Bearer ${refreshed.token}`;
    }
    const retryRes = await fetch(`${CLUBPRO_API_BASE}${path}`, {
      method: 'GET',
      headers: retryHeaders,
    });
    if (!retryRes.ok) {
      throw new Error(`GET ${path} failed with HTTP ${retryRes.status}`);
    }
    return (await retryRes.json()) as T;
  }

  if (!res.ok) {
    throw new Error(`GET ${path} failed with HTTP ${res.status}`);
  }

  return (await res.json()) as T;
}

export async function fetchBrandBySlug(slug: string): Promise<ApiBrandBySlugResponse> {
  const key = slug.trim();
  const cached = brandPromiseCache.get(key);
  if (cached) return cached;

  const promise = apiGetJson<ApiBrandBySlugResponse>(
    `/api/brands/slug/${encodeURIComponent(key)}`
  ).catch((err) => {
    brandPromiseCache.delete(key);
    throw err;
  });

  brandPromiseCache.set(key, promise);
  return promise;
}

export async function fetchRawModelProducts(modelId: number): Promise<ApiModelProduct[]> {
  const cached = modelProductsPromiseCache.get(modelId);
  if (cached) return cached;

  const promise = apiGetJson<ApiModelDetailResponse>(`/api/models/${modelId}`)
    .then((detail) => (Array.isArray(detail.products) ? detail.products : []))
    .catch((err) => {
      modelProductsPromiseCache.delete(modelId);
      throw err;
    });

  modelProductsPromiseCache.set(modelId, promise);
  return promise;
}

export async function fetchRawProductsForModelIds(modelIds: number[]): Promise<ApiModelProduct[]> {
  const uniqueIds = Array.from(new Set(modelIds.filter((id) => Number.isFinite(id) && id > 0)));
  if (uniqueIds.length === 0) return [];
  const lists = await Promise.all(uniqueIds.map((id) => fetchRawModelProducts(id)));
  return lists.flat();
}

async function apiPostJson<T>(
  path: string,
  payload: Record<string, unknown>,
  retryOn401 = true
): Promise<T> {
  const session = await loginCustomer();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  if (session?.token) {
    headers.Authorization = `Bearer ${session.token}`;
  }

  const bodyJson = JSON.stringify(payload);
  const res = await fetch(`${CLUBPRO_API_BASE}${path}`, {
    method: 'POST',
    headers,
    body: bodyJson,
  });

  if (res.status === 401 && retryOn401) {
    const refreshed = await loginCustomer(
      DEFAULT_CUSTOMER_LOGIN.email,
      DEFAULT_CUSTOMER_LOGIN.password,
      true
    );
    const retryHeaders: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };
    if (refreshed?.token) {
      retryHeaders.Authorization = `Bearer ${refreshed.token}`;
    }
    const retryRes = await fetch(`${CLUBPRO_API_BASE}${path}`, {
      method: 'POST',
      headers: retryHeaders,
      body: bodyJson,
    });
    if (!retryRes.ok) {
      throw new Error(`POST ${path} failed with HTTP ${retryRes.status}`);
    }
    return (await retryRes.json()) as T;
  }

  if (!res.ok) {
    throw new Error(`POST ${path} failed with HTTP ${res.status}`);
  }

  return (await res.json()) as T;
}

/**
 * Searches products via `POST https://api.clubpromfg.com/api/products/search`.
 */
export async function searchProducts(
  payload: ProductSearchPayload = {}
): Promise<ProductSearchResponse> {
  const cacheKey = JSON.stringify(payload);
  const cached = productSearchPromiseCache.get(cacheKey);
  if (cached) return cached;

  const promise = apiPostJson<ProductSearchResponse>(
    '/api/products/search',
    payload as Record<string, unknown>
  ).catch((err) => {
    productSearchPromiseCache.delete(cacheKey);
    throw err;
  });

  productSearchPromiseCache.set(cacheKey, promise);
  return promise;
}

/**
 * Builds the `POST /api/products/search` payload for each 3D configurator cart model.
 */
export function buildProductSearchPayloadForCartModel(
  cartModelId: string,
  apiBrandSlug?: string
): ProductSearchPayload {
  const normalizedId = cartModelId.trim().toLowerCase();

  switch (normalizedId) {
    case 'club-car':
    case 'clubcar':
    case 'precedent':
      return {
        brand: apiBrandSlug || 'ClubCar',
        model: 'Precedent',
        page: 1,
        limit: 50,
      };
    case 'carryall':
      return {
        brand: apiBrandSlug || 'ClubCar',
        model: 'Carryall',
        page: 1,
        limit: 50,
      };
    case 'ezgo':
      return {
        brand: apiBrandSlug || 'E-Z-GO',
        model: 'RXV',
        page: 1,
        limit: 50,
      };
    case 'liberty':
      return {
        brand: apiBrandSlug || 'E-Z-GO',
        model: 'Liberty',
        page: 1,
        limit: 50,
      };
    case 'yamaha':
      return {
        brand: apiBrandSlug || 'Yamaha',
        model: 'Drive2',
        page: 1,
        limit: 50,
        includeRelated: true,
      };
    case 'umax':
      return {
        brand: apiBrandSlug || 'Yamaha',
        model: 'Umax',
        page: 1,
        limit: 50,
      };
    default:
      return {
        brand: apiBrandSlug || undefined,
        model: cartModelId,
        page: 1,
        limit: 50,
      };
  }
}

/**
 * Fetches products for a configurator cart model using `POST /api/products/search`,
 * keeping exact `products` matches ahead of optional `relatedProducts`.
 */
export async function fetchProductsForCartModel(
  cartModelId: string,
  apiBrandSlug?: string
): Promise<ApiModelProduct[]> {
  const payload = buildProductSearchPayloadForCartModel(cartModelId, apiBrandSlug);
  const response = await searchProducts(payload);
  const primaryList = Array.isArray(response.products) ? response.products : [];
  const relatedList =
    payload.includeRelated && Array.isArray(response.relatedProducts)
      ? response.relatedProducts
      : [];

  if (relatedList.length === 0) return primaryList;

  const seenIds = new Set<number>();
  const combined: ApiModelProduct[] = [];
  for (const item of [...primaryList, ...relatedList]) {
    if (!seenIds.has(item.id)) {
      seenIds.add(item.id);
      combined.push(item);
    }
  }
  return combined;
}

export function resolveApiProductUnitPrice(product: ApiModelProduct): {
  unitPrice: number;
  regularPrice: number;
  salePrice: number;
} {
  const sale = Number(product.salePrice);
  const reg = Number(product.regularPrice);
  const cleanReg = Number.isFinite(reg) && reg > 0 ? reg : 0;
  const cleanSale = Number.isFinite(sale) && sale > 0 ? sale : 0;
  const unitPrice = cleanSale > 0 ? cleanSale : cleanReg;
  return {
    unitPrice,
    regularPrice: cleanReg || unitPrice,
    salePrice: cleanSale,
  };
}

function inferRowColorName(product: ApiModelProduct): string {
  if (product.color && product.color.trim()) {
    return product.color.trim();
  }
  const skuUpper = (product.sku || '').trim().toUpperCase();
  if (/(?:^|[-_])(BLK|BK)(?:$|[-_])/.test(skuUpper) || /^BC20B\b/.test(skuUpper)) return 'Black';
  if (/(?:^|[-_])BG(?:$|[-_])/.test(skuUpper)) return 'Beige';
  if (/(?:^|[-_])T(?:$|[-_])/.test(skuUpper) || /^BC20T\b/.test(skuUpper)) return 'Tan';
  if (/(?:^|[-_])(FG|GRN|G)(?:$|[-_])/.test(skuUpper) || /^BC20G\b/.test(skuUpper)) {
    return 'Forest Green';
  }
  const nameLower = (product.name || '').toLowerCase();
  if (nameLower.includes('beige')) return 'Beige';
  if (nameLower.includes('black')) return 'Black';
  if (nameLower.includes('tan')) return 'Tan';
  return '';
}

function normalizeMatchText(s: string): string {
  return s
    .toLowerCase()
    .replace(/[×]/g, 'x')
    .replace(/e-z-go|ez-go/g, 'ezgo')
    .replace(/drive\s*2/g, 'drive2')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Matches a local 3D configurator Enclosure (`ClubCar_Precedent_Rail_Enclosure`, etc.)
 * against raw `/api/models/:id` product rows to extract live productId, SKU, price, stock, and MOQ.
 */
function findMatchingApiRowsForEnclosure(
  enc: CartEnclosureConfig,
  apiProducts: ApiModelProduct[]
): ApiModelProduct[] {
  const encId = (enc.id || '').toLowerCase();
  const encName = normalizeMatchText(enc.name);

  const enclosureTypeRows = apiProducts.filter((p) => {
    const tName = (p.productType?.name || '').trim().toLowerCase();
    return (
      tName === 'enclosure' ||
      tName === 'enclosures' ||
      p.productType?.id === 2 ||
      p.typeId === 2
    );
  });

  return enclosureTypeRows.filter((row) => {
    const rName = normalizeMatchText(row.name);

    // Exact normalized name match
    if (rName === encName) return true;

    // Specific 3D configurator enclosure ID match rules
    if (encId === 'clubcar_precedent_rail_enclosure') {
      return rName.includes('precedent') && rName.includes('rail');
    }
    if (encId === 'clubcar_precedent_3sided_enclosure') {
      return rName.includes('3 sided') && rName.includes('precedent');
    }
    if (
      encId === 'clubcar_3x4_precedent_enclosure' ||
      encId === 'clubcar_precedent_3x4_enclosure' ||
      (encId.includes('precedent') && encId.includes('3x4'))
    ) {
      return (rName.includes('3 x 4') || rName.includes('3x4')) && rName.includes('precedent');
    }
    if (encId === 'carryall_502_hoodie_enclosure') {
      return rName.includes('carryall') && rName.includes('502');
    }
    if (encId === 'carryall_hoodie_enclosure') {
      return rName.includes('carryall') && !rName.includes('502') && rName.includes('hoodie');
    }
    if (encId === 'ezgo_rxv_3sided_enclosure' || encId === '3_sided_enclosure_rxv') {
      return rName.includes('3 sided') && rName.includes('rxv');
    }
    if (encId === 'liberty_fin_enclosure') {
      return rName.includes('liberty') && rName.includes('fin');
    }
    if (encId === 'yamaha_rail_enclosure') {
      return rName.includes('yamaha') && rName.includes('rail');
    }
    if (encId === 'yamaha_3side_drive2') {
      return rName.includes('3 sided') && rName.includes('yamaha') && rName.includes('drive2');
    }
    if (encId === 'yamaha_3x4_drive_drive2') {
      return (
        (rName.includes('3 x 4') || rName.includes('3x4')) &&
        rName.includes('yamaha') &&
        rName.includes('drive') &&
        !rName.includes('g22')
      );
    }
    if (encId === 'yamaha_3x4_g22_gps_advanced') {
      return rName.includes('g22') || rName.includes('gps') || rName.includes('advanced');
    }
    if (encId === 'umax_hoodie') {
      return rName.includes('umax') && rName.includes('hoodie');
    }

    return false;
  });
}

/**
 * Hydrates local configurator Enclosures with live API `productId`, `sku`, `price`, `stock`, and `moqQuantity`.
 * - Keeps all original local images, titles, descriptions, and Unreal Engine IDs unchanged.
 * - Excludes any enclosure that exists in the API with `0` in-stock variants (`stock <= 0`).
 * - Leaves enclosures without any backend DB record yet (e.g. Liberty Fin, Yamaha Rail) untouched.
 */
export function hydrateEnclosuresWithApiMetadata(
  baseEnclosures: CartEnclosureConfig[],
  apiProducts: ApiModelProduct[]
): CartEnclosureConfig[] {
  if (!apiProducts || apiProducts.length === 0) {
    return baseEnclosures;
  }

  const hydrated: CartEnclosureConfig[] = [];

  for (const enc of baseEnclosures) {
    const matchedRows = findMatchingApiRowsForEnclosure(enc, apiProducts);

    // Not yet listed in this model's API response -> preserve original configurator card as-is
    if (matchedRows.length === 0) {
      hydrated.push(enc);
      continue;
    }

    // Filter to in-stock SKU rows (`stock > 0`)
    const inStockRows = matchedRows.filter((r) => {
      const s = Number(r.stock);
      return Number.isFinite(s) && s > 0;
    });

    // Exists in API, and ALL color variants are out of stock (`stock <= 0`) -> hide per requirement
    if (inStockRows.length === 0) {
      continue;
    }

    const apiVariants: ExtractedVariantMeta[] = inStockRows.map((row) => {
      const { unitPrice, regularPrice, salePrice } = resolveApiProductUnitPrice(row);
      return {
        apiProductId: row.id,
        sku: row.sku,
        colorName: inferRowColorName(row),
        price: unitPrice,
        regularPrice,
        salePrice,
        stock: Number(row.stock) || 0,
        moqEnabled: Boolean(row.moqEnabled),
        moqQuantity: Number(row.moqQuantity) || 0,
        moqDiscountPercent: Number(row.moqDiscountPercent) || 0,
        moqPricingMode: row.moqPricingMode || null,
      };
    });

    const totalStock = apiVariants.reduce((sum, v) => sum + v.stock, 0);
    const primary = apiVariants[0];

    hydrated.push({
      ...enc,
      apiProductId: primary.apiProductId,
      sku: primary.sku,
      stock: totalStock,
      moqEnabled: primary.moqEnabled,
      moqQuantity: primary.moqQuantity,
      price: primary.price > 0 ? primary.price : enc.price,
      msrp: primary.regularPrice > 0 ? primary.regularPrice : enc.msrp,
      apiVariants,
    });
  }

  return hydrated;
}

/**
 * Matches a local configurator Accessory (`customizerOptions.json`) against raw API products
 * to extract `apiProductId`, `sku`, `price`, `stock`, and `moqQuantity` without adding
 * unrelated backend test products or altering original UI functionality.
 */
function findMatchingApiRowsForAccessory(
  acc: AccessoryOption,
  apiProducts: ApiModelProduct[]
): ApiModelProduct[] {
  const id = acc.id.toLowerCase();
  const targetName = normalizeMatchText(acc.name);

  return apiProducts.filter((row) => {
    const rName = normalizeMatchText(row.name);
    if (rName === targetName) return true;

    if (id === 'clubcar-cabana-bag-cover') {
      return rName.includes('cabana bag cover') && rName.includes('precedent');
    }
    if (id === 'yamaha-cabana-bag-cover') {
      return rName.includes('cabana bag cover') && rName.includes('yamaha');
    }
    if (id === 'divot-station-yamaha') {
      return rName.includes('divot station') && rName.includes('yamaha');
    }
    if (id === 'ranger-protector-yamaha') {
      return rName.includes('ranger protector') && rName.includes('yamaha');
    }
    if (id === 'ranger-protector') {
      return rName === 'ranger protector';
    }
    if (id === 'golf-car-cooler') {
      return rName.includes('golf car cooler');
    }
    if (id === 'iron-maid-club-cleaner') {
      return rName.includes('iron maid');
    }
    if (id === 'quiksand-dual-bottle-kit') {
      return rName.includes('quiksand') && rName.includes('dual');
    }
    if (id === 'quiksand-bottle') {
      return rName.includes('quiksand') && !rName.includes('dual');
    }
    if (id === 'sand-and-speed-bottle') {
      return rName.includes('sand and speed');
    }
    if (id === 'jam-cleats') {
      return rName.includes('jam cleats');
    }

    return false;
  });
}

export function hydrateAccessoriesWithApiMetadata(
  baseAccessories: AccessoryOption[],
  apiProducts: ApiModelProduct[]
): AccessoryOption[] {
  if (!apiProducts || apiProducts.length === 0) {
    return baseAccessories;
  }

  const hydrated: AccessoryOption[] = [];

  for (const acc of baseAccessories) {
    const matchedRows = findMatchingApiRowsForAccessory(acc, apiProducts);

    if (matchedRows.length === 0) {
      hydrated.push(acc);
      continue;
    }

    const inStockRows = matchedRows.filter((r) => {
      const s = Number(r.stock);
      return Number.isFinite(s) && s > 0;
    });

    // Exists in API with 0 stock -> hide out-of-stock item
    if (inStockRows.length === 0) {
      continue;
    }

    const primary = inStockRows[0];
    const { unitPrice, regularPrice } = resolveApiProductUnitPrice(primary);
    const totalStock = inStockRows.reduce((sum, r) => sum + (Number(r.stock) || 0), 0);

    hydrated.push({
      ...acc,
      apiProductId: primary.id,
      sku: primary.sku,
      stock: totalStock,
      moqEnabled: Boolean(primary.moqEnabled),
      moqQuantity: Number(primary.moqQuantity) || 0,
      price: unitPrice > 0 ? unitPrice : acc.price,
      msrp: regularPrice > 0 ? regularPrice : acc.msrp,
    });
  }

  return hydrated;
}
