const express = require('express');
const { z } = require('zod');
const db = require('../db');
const { asyncHandler, validate, HttpError, requireAdmin } = require('../middleware');
const { buildMatcher } = require('../utils/catalogMatch');
const { listSources, getSource, isValidSyncKey, fetchSourceProducts, withColorGroups, downloadImage } = require('../services/catalogSync');

// Admin "Image Sync": pull product images from Club Pro (or ClubPro MFG) instead of uploading
// them one by one. Also serves our own catalog as a feed so those stores can pull the other way.

const router = express.Router();

const MAX_ITEMS_PER_REQUEST = 10;
// a colour group carries one shot per colour, so allow a few more than a single product has
const MAX_IMAGES_PER_PRODUCT = 12;
const CART_MODELS = ['Club Car', 'E-Z-GO', 'Yamaha'];
const UPLOAD_URL = /^\/uploads\/([^/?#]+)$/;

// Derive brand / color only where unambiguous, so populated fields can rule out wrong variants.
const only = (list) => (list.length === 1 ? list[0] : '');

async function listLocalProducts() {
  const rows = await db.products.adminList();
  return rows.map((p) => ({
    key: String(p._id),
    id: String(p._id),
    name: p.name || '',
    altNames: p.slug ? [p.slug] : [],
    sku: p.sku || '',
    fishbowl: '',
    brand: only((p.cartModels || []).filter((m) => CART_MODELS.includes(m))),
    model: '',
    color: only(p.colors || []),
    price: p.price ?? null,
    regularPrice: p.regularPrice ?? null,
    priceSyncable: true,
    customPrice: Boolean(p.customPrice),
    status: p.isActive ? 'active' : 'hidden',
    productType: (p.categories || []).map((c) => c.name).join(', ') || 'Product',
    images: (p.images || []).map((url) => ({ url, alt: '' })),
  }));
}

/** GET /api/catalog-sync/feed — machine-to-machine, guarded by the shared sync key. */
router.get(
  '/feed',
  asyncHandler(async (req, res) => {
    if (!isValidSyncKey(req.get('x-catalog-sync-key'))) throw new HttpError(401, 'Invalid catalog sync key');
    const origin = `${req.protocol}://${req.get('host')}`;
    const products = await listLocalProducts();
    res.json({
      products: products.map((p) => ({
        id: p.id,
        name: p.name,
        altNames: p.altNames,
        sku: p.sku,
        fishbowl: p.fishbowl,
        price: p.price,
        regularPrice: p.regularPrice,
        brand: p.brand,
        model: p.model,
        color: p.color,
        type: p.productType,
        images: p.images.map((img) => ({ url: img.url.startsWith('/') ? `${origin}${img.url}` : img.url, alt: img.alt })),
      })),
    });
  })
);

const sourceParam = z.string().trim().max(40).optional();

/** GET /api/catalog-sync/sources — the stores images can be pulled from. */
router.get('/sources', requireAdmin, (_req, res) => res.json({ sources: listSources() }));

/**
 * GET /api/catalog-sync/preview?source=clubpro|mfg — every local product with its suggested
 * match in that source store (the first configured source when none is given).
 */
router.get(
  '/preview',
  requireAdmin,
  validate(z.object({ source: sourceParam }), 'query'),
  asyncHandler(async (req, res) => {
    const source = getSource(req.validated.source);
    const [products, local] = await Promise.all([fetchSourceProducts(source), listLocalProducts()]);
    const remote = withColorGroups(products);
    const match = buildMatcher(remote.matchable, products);
    res.json({
      sources: listSources(),
      sourceId: source.id,
      source: source.url,
      sourceName: source.name,
      local: local.map((p) => {
        const m = match(p);
        return { ...p, match: m ? { remoteId: m.remote.id, reason: m.reason } : null };
      }),
      remote: remote.all,
    });
  })
);

// An old image may still be used elsewhere (another product, a category, an order snapshot),
// so only delete uploads nothing points at any more. External URLs are never touched.
async function deleteIfUnused(urls) {
  for (const url of urls) {
    const m = url.match(UPLOAD_URL);
    if (m && !(await db.uploads.isReferenced(url))) await db.uploads.remove(m[1]);
  }
}

async function removeUploads(urls) {
  for (const url of urls) {
    const m = url.match(UPLOAD_URL);
    if (m) await db.uploads.remove(m[1]).catch(() => {});
  }
}

/**
 * POST /api/catalog-sync/apply  { source: 'clubpro'|'mfg', items: [{ key: '<product id>', remoteId: '<source product id>' }] }
 * Copies the source product's images onto each local product, replacing its current images.
 * A product is only updated once every image copied cleanly.
 */
router.post(
  '/apply',
  requireAdmin,
  validate(
    z.object({
      source: sourceParam,
      items: z
        .array(
          z.object({
            key: z.string().refine(db.isId, 'Invalid product id'),
            remoteId: z.string().trim().min(1).max(100),
            syncImages: z.boolean().default(true),
            syncPrice: z.boolean().default(true),
          }).refine((item) => item.syncImages || item.syncPrice, 'Select images, prices, or both to sync.')
        )
        .min(1, 'No products selected.')
        .max(MAX_ITEMS_PER_REQUEST, `Send at most ${MAX_ITEMS_PER_REQUEST} products per request.`),
    })
  ),
  asyncHandler(async (req, res) => {
    const source = getSource(req.body.source);
    const remoteById = new Map(withColorGroups(await fetchSourceProducts(source)).all.map((r) => [r.id, r]));
    const sourceName = source.name;
    const results = [];

    for (const item of req.body.items) {
      const stored = [];
      try {
        const product = await db.products.get(item.key);
        if (!product) throw new Error('This product no longer exists.');
        const sourceProduct = remoteById.get(item.remoteId);
        if (!sourceProduct) throw new Error(`The chosen ${sourceName} product was not found (it may have been deleted).`);
        if (item.syncImages && sourceProduct.images.length === 0) throw new Error(`The chosen ${sourceName} product has no images.`);
        // "Keep my own price" on the product: never overwrite it, but still pull images.
        const syncPrice = item.syncPrice && !product.customPrice;
        if (item.syncPrice && !item.syncImages && !syncPrice) throw new Error('This product keeps its own price, so it was not changed.');
        if (syncPrice && !sourceProduct.priceSyncable) throw new Error(`A price is not available for the chosen ${sourceName} product.`);

        if (item.syncImages) {
          for (const img of sourceProduct.images.slice(0, MAX_IMAGES_PER_PRODUCT)) {
            const file = await downloadImage(img.url);
            stored.push(`/uploads/${await db.uploads.create(file)}`);
          }
        }

        const oldImages = product.images || [];
        const patch = {};
        if (item.syncImages) patch.images = stored;
        if (syncPrice) {
          patch.price = sourceProduct.price;
          patch.regularPrice = sourceProduct.regularPrice;
        }
        const updated = await db.products.update(item.key, patch);
        if (!updated) throw new Error('This product no longer exists.');
        results.push({
          key: item.key,
          ok: true,
          ...(item.syncImages ? { images: stored.map((url) => ({ url, alt: '' })) } : {}),
          ...(syncPrice ? { price: sourceProduct.price, regularPrice: sourceProduct.regularPrice, priceSynced: true } : {}),
        });
        if (item.syncImages) {
          // The product now uses the new files, so cleanup trouble must not undo them.
          await deleteIfUnused(oldImages.filter((u) => !stored.includes(u))).catch((err) =>
            console.warn(`[image-sync] cleanup failed: ${err.message}`)
          );
        }
      } catch (err) {
        await removeUploads(stored);
        results.push({ key: item.key, ok: false, error: err.message });
      }
    }

    res.json({ results });
  })
);

module.exports = router;
