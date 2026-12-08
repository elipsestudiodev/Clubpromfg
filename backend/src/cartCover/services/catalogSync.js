const crypto = require('node:crypto');
const env = require('../config/env');
const { HttpError } = require('../middleware');
const { looseKey } = require('../utils/catalogMatch');

// Talks to the source stores (Club Pro, ClubPro MFG) for the admin "Image Sync" page: reads their
// product feed and copies image files over, so our products never hotlink files that the other
// store may later replace or delete.

const FEED_PATH = '/api/catalog-sync/feed';
// Same limit as the admin upload: images are stored in the database.
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/** An upstream failure whose message is safe (and useful) to show the admin. */
const upstreamError = (message) => Object.assign(new HttpError(502, message), { expose: true });

/** Configured sources, without their keys (safe to send to the admin page). */
const listSources = () => env.catalogSync.sources.map(({ id, name, url }) => ({ id, name, url }));

/** The source with this id (or the first one when no id is given), ready to use. */
function getSource(id) {
  const { sources } = env.catalogSync;
  if (sources.length === 0) {
    throw new HttpError(
      400,
      'Image sync is not set up. Add CATALOG_SYNC_KEY plus CATALOG_SYNC_SOURCE_URL (Club Pro) and/or MFG_API_URL (ClubPro MFG) to the backend .env (the same key must be set on that store\'s backend).'
    );
  }
  const source = id ? sources.find((s) => s.id === id) : sources[0];
  if (!source) throw new HttpError(400, `Unknown image sync source "${id}".`);
  if (!source.key) throw new HttpError(400, `Image sync key for ${source.name} is missing. Set CATALOG_SYNC_KEY in the backend .env.`);
  return source;
}

const timingSafeMatch = (supplied, expected) => {
  if (!expected || typeof supplied !== 'string') return false;
  const a = Buffer.from(supplied);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

/** Check of the x-catalog-sync-key header on our own feed: any configured key is accepted. */
function isValidSyncKey(supplied) {
  const keys = new Set([env.catalogSync.key, ...env.catalogSync.sources.map((s) => s.key)].filter(Boolean));
  return [...keys].some((k) => timingSafeMatch(supplied, k));
}

const absolute = (url, base) => {
  if (!url) return '';
  try {
    return new URL(url, base).href;
  } catch {
    return '';
  }
};

/** A source's products in the shape catalogMatch expects, with absolute image URLs. */
async function fetchSourceProducts(source) {
  let res;
  try {
    res = await fetch(`${source.url}${FEED_PATH}`, {
      headers: { 'x-catalog-sync-key': source.key, Accept: 'application/json' },
      signal: AbortSignal.timeout(30000),
    });
  } catch (err) {
    throw upstreamError(`Could not reach ${source.name} (${source.url}): ${err.message}`);
  }
  if (res.status === 401 || res.status === 403) {
    throw upstreamError(`${source.name} rejected the sync key. The key must be identical on both backends.`);
  }
  if (res.status === 429) throw upstreamError(`${source.name} is rate-limiting requests (HTTP 429). Try again in a few minutes.`);
  if (!res.ok) throw upstreamError(`${source.name} feed failed (HTTP ${res.status}).`);
  const json = await res.json().catch(() => null);
  if (!Array.isArray(json?.products)) throw upstreamError(`${source.name} returned an unexpected response.`);

  return json.products.map((p) => ({
    id: String(p.id),
    name: p.name || '',
    altNames: Array.isArray(p.altNames) ? p.altNames : [],
    sku: p.sku || '',
    fishbowl: p.fishbowl || '',
    price: p.price == null ? null : Number(p.price),
    regularPrice: p.regularPrice == null ? null : Number(p.regularPrice),
    priceSyncable:
      Object.hasOwn(p, 'price') &&
      Object.hasOwn(p, 'regularPrice') &&
      (p.price == null || (Number.isFinite(Number(p.price)) && Number(p.price) >= 0)) &&
      (p.regularPrice == null || (Number.isFinite(Number(p.regularPrice)) && Number(p.regularPrice) >= 0)),
    brand: p.brand || '',
    model: p.model || '',
    color: p.color || '',
    type: p.type || '',
    images: (p.images || [])
      .map((img) => ({ url: absolute(img.url, source.url), alt: img.alt || '' }))
      .filter((img) => /^https?:\/\//i.test(img.url)),
  }));
}

const MAX_GROUP_IMAGES = 12;
const sameOrBlank = (values) => (new Set(values.map((v) => v.toLowerCase())).size === 1 ? values[0] : '');
const samePrice = (products) =>
  products.every((p) => p.priceSyncable && p.price === products[0].price && p.regularPrice === products[0].regularPrice);

/**
 * The source stores keep one product per colour ("3 x 4 Universal Enclosure" Black, Tan, Navy…),
 * while one Cart Covers product covers every colour. Products sharing a name are combined into a
 * group whose images are one shot per colour first, then the extra shots.
 *
 * Returns { all, matchable }: `all` (groups + every single product) is what the admin can pick
 * from; `matchable` (groups + products with a unique name) is what auto-matching runs on, so a
 * name shared by several colours pairs with the whole group instead of being ambiguous.
 */
function withColorGroups(products) {
  const byName = new Map();
  for (const p of products) {
    const key = looseKey(p.name);
    if (!byName.has(key)) byName.set(key, []);
    byName.get(key).push(p);
  }
  const groups = [];
  const grouped = new Set();
  for (const [key, list] of byName) {
    if (!key || list.length < 2) continue;
    list.forEach((p) => grouped.add(p));
    const colors = [...new Set(list.map((p) => p.color).filter(Boolean))];
    const seen = new Set();
    const images = [];
    const add = (img) => {
      if (img && !seen.has(img.url) && images.length < MAX_GROUP_IMAGES) {
        seen.add(img.url);
        images.push(img);
      }
    };
    list.forEach((p) => add(p.images[0] && { ...p.images[0], alt: p.images[0].alt || p.color }));
    list.forEach((p) => p.images.slice(1).forEach(add));
    groups.push({
      id: `group:${key}`,
      name: list[0].name,
      altNames: [...new Set(list.flatMap((p) => p.altNames))],
      sku: '',
      fishbowl: '',
      brand: sameOrBlank(list.map((p) => p.brand)),
      model: sameOrBlank(list.map((p) => p.model)),
      color: '',
      colors,
      variants: list.length,
      price: samePrice(list) ? list[0].price : null,
      regularPrice: samePrice(list) ? list[0].regularPrice : null,
      priceSyncable: samePrice(list),
      type: list[0].type,
      images,
    });
  }
  return { all: [...groups, ...products], matchable: [...groups, ...products.filter((p) => !grouped.has(p))] };
}

// Content type is taken from the file's own bytes; servers often send application/octet-stream.
// Only the types our upload store accepts.
function sniffImage(buf) {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.length > 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  return null;
}

async function downloadImage(url) {
  let res;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(30000) });
  } catch (err) {
    throw new Error(`Could not download ${url}: ${err.message}`);
  }
  if (!res.ok) throw new Error(`Could not download ${url} (HTTP ${res.status})`);
  if (Number(res.headers.get('content-length')) > MAX_IMAGE_BYTES) throw new Error(`${url} is larger than 5 MB`);
  const data = Buffer.from(await res.arrayBuffer());
  if (data.length > MAX_IMAGE_BYTES) throw new Error(`${url} is larger than 5 MB`);
  const contentType = sniffImage(data);
  if (!contentType) throw new Error(`${url} is not a JPEG, PNG or WebP image`);
  return { data, contentType, size: data.length };
}

module.exports = { listSources, getSource, isValidSyncKey, fetchSourceProducts, withColorGroups, downloadImage };
