const express = require('express');
const multer = require('multer');
const slugify = require('slugify');
const { z } = require('zod');
const db = require('../db');
const { isEditablePage, withPageDefaults } = require('../config/pages');
const { SETTINGS } = require('../config/settings');
const { asyncHandler, validate, HttpError, requireAdmin } = require('../middleware');

const router = express.Router();
router.use(requireAdmin);

const oid = z.string().refine(db.isId, 'Invalid id');
const mkSlug = (s) => slugify(s, { lower: true, strict: true });

/** Generic CRUD builder over a repository { list, get, create, update, remove }. */
function crud(repo, schema, { hook = (d) => d } = {}) {
  const r = express.Router();
  r.get('/', asyncHandler(async (_req, res) => res.json(await repo.list())));
  r.get(
    '/:id',
    asyncHandler(async (req, res) => {
      const doc = await repo.get(req.params.id);
      if (!doc) throw new HttpError(404, 'Not found');
      res.json(doc);
    })
  );
  r.post('/', validate(schema), asyncHandler(async (req, res) => res.status(201).json(await repo.create(hook(req.body)))));
  r.put(
    '/:id',
    validate(schema),
    asyncHandler(async (req, res) => {
      const doc = await repo.update(req.params.id, hook(req.body));
      if (!doc) throw new HttpError(404, 'Not found');
      res.json(doc);
    })
  );
  r.delete(
    '/:id',
    asyncHandler(async (req, res) => {
      if (!(await repo.remove(req.params.id))) throw new HttpError(404, 'Not found');
      res.json({ ok: true });
    })
  );
  return r;
}

const imageUrl = z.string().trim().max(500).refine((v) => v.startsWith('/') || /^https:\/\//i.test(v), 'Must be an https URL or /path');

const productSchema = z.object({
  name: z.string().trim().min(1).max(200),
  slug: z.string().trim().max(200).optional(),
  sku: z.string().trim().max(100).optional().default(''),
  fishbowlPartNumber: z.string().trim().max(100).optional().default(''),
  shortDescription: z.string().trim().max(500).optional().default(''),
  description: z.string().max(20000).optional().default(''),
  features: z.array(z.string().trim().max(300)).max(30).optional().default([]),
  price: z.number().min(0).nullable().optional().default(null),
  regularPrice: z.number().min(0).nullable().optional().default(null),
  customPrice: z.boolean().default(false),
  images: z.array(imageUrl).max(15).optional().default([]),
  categories: z.array(oid).optional().default([]),
  cartModels: z.array(z.enum(['Club Car', 'E-Z-GO', 'Yamaha', 'Universal'])).optional().default([]),
  colors: z.array(z.string().trim().max(40)).max(15).optional().default([]),
  colorOptions: z.array(z.string().trim().max(40)).max(15).optional().default([]),
  salesSheet: z.string().trim().max(500).optional().default(''),
  stock: z.number().int().min(0).default(100),
  popularity: z.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
  seoTitle: z.string().trim().max(120).optional().default(''),
  seoDescription: z.string().trim().max(300).optional().default(''),
});
// ---- Bulk actions on many products at once
router.post(
  '/products/bulk',
  validate(z.object({ ids: z.array(oid).min(1).max(2000), action: z.enum(['activate', 'deactivate', 'delete']) })),
  asyncHandler(async (req, res) => {
    const { ids, action } = req.body;
    res.json({ ok: true, affected: await db.products.bulk(ids, action) });
  })
);

// ---- Bulk import (CSV/JSON parsed on the client, re-validated here). Upsert by slug.
// Category references may be slugs or names. On update only the columns present in the row are changed.
const importRow = productSchema.extend({ categories: z.array(z.string().trim().min(1).max(100)).max(20).optional().default([]) });
router.post(
  '/products/import',
  validate(z.object({ mode: z.enum(['upsert', 'create']).default('upsert'), items: z.array(z.record(z.string(), z.unknown())).min(1).max(2000) })),
  asyncHandler(async (req, res) => {
    const { mode, items } = req.body;
    const cats = await db.categories.list();
    const catId = new Map();
    for (const c of cats) {
      catId.set(c.slug.toLowerCase(), c._id);
      catId.set(c.name.toLowerCase(), c._id);
    }
    const result = { created: 0, updated: 0, skipped: 0, errors: [], warnings: [] };
    const rows = [];
    items.forEach((raw, i) => {
      const parsed = importRow.safeParse(raw);
      if (!parsed.success) {
        const iss = parsed.error.issues[0];
        result.errors.push({ row: i + 1, message: `${iss.path.join('.') || 'row'}: ${iss.message}` });
        return;
      }
      const d = parsed.data;
      const slug = mkSlug(d.slug || d.name);
      if (!slug) return result.errors.push({ row: i + 1, message: 'Could not derive a slug from name' });
      const unknown = d.categories.filter((c) => !catId.has(c.toLowerCase()));
      if (unknown.length) result.warnings.push({ row: i + 1, message: `Unknown categories ignored: ${unknown.join(', ')}` });
      const full = { ...d, slug, categories: d.categories.map((c) => catId.get(c.toLowerCase())).filter(Boolean) };
      // keys the row actually supplied (so an update never wipes columns the file left out)
      const partial = { slug };
      for (const k of Object.keys(raw)) if (k in full) partial[k] = full[k];
      rows.push({ row: i + 1, slug, full, partial });
    });

    const seen = new Set();
    const unique = rows.filter((r) => {
      if (seen.has(r.slug)) {
        result.errors.push({ row: r.row, message: `Duplicate slug "${r.slug}" in file` });
        return false;
      }
      seen.add(r.slug);
      return true;
    });
    const existing = await db.products.existingSlugs(unique.map((r) => r.slug));
    const creates = [];
    const updates = [];
    for (const r of unique) {
      if (!existing.has(r.slug)) creates.push(r.full);
      else if (mode === 'create') result.skipped++;
      else updates.push({ slug: r.slug, patch: r.partial });
    }
    await db.products.importApply(creates, updates);
    result.created = creates.length;
    result.updated = updates.length;
    res.json(result);
  })
);

router.use('/products', crud({ ...db.products, list: db.products.adminList }, productSchema, {
  hook: (d) => ({ ...d, slug: mkSlug(d.slug || d.name) }),
}));

const categorySchema = z.object({
  name: z.string().trim().min(1).max(100),
  slug: z.string().trim().max(100).optional(),
  parent: oid.nullable().optional().default(null),
  description: z.string().max(1000).optional().default(''),
  image: z.string().max(500).optional().default(''),
  order: z.number().int().default(0),
});
router.use('/categories', crud(db.categories, categorySchema, { hook: (d) => ({ ...d, slug: mkSlug(d.slug || d.name) }) }));

router.use('/faqs', crud(db.faqs, z.object({
  group: z.string().trim().max(80).default('General'),
  question: z.string().trim().min(1).max(500),
  answer: z.string().trim().min(1).max(5000),
  order: z.number().int().default(0),
})));

// ---- Editable content blocks (home page...). Each key has its own schema in config/settings.js.
const settingKey = (req) => {
  if (!Object.hasOwn(SETTINGS, req.params.key)) throw new HttpError(404, 'Not found');
  return req.params.key;
};
router.get('/settings/:key', asyncHandler(async (req, res) => res.json({ value: await db.settings.get(settingKey(req)) })));
router.put('/settings/:key', asyncHandler(async (req, res) => {
  const key = settingKey(req);
  const parsed = SETTINGS[key].safeParse(req.body);
  if (!parsed.success) throw new HttpError(400, 'Validation failed', parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })));
  res.json({ value: await db.settings.set(key, parsed.data) });
}));

router.use('/videos', crud(db.videos, z.object({
  title: z.string().trim().min(1).max(200),
  url: z.string().trim().max(500).refine((v) => v === '' || /^\/uploads\/[a-z0-9]+\.(mp4|webm)$/i.test(v) || /^https:\/\/\S+\.(mp4|webm)(\?\S*)?$/i.test(v) || /^https:\/\/(www\.)?(youtube\.com|youtube-nocookie\.com|player\.vimeo\.com)\//i.test(v), 'Upload a video or use an https .mp4/.webm file or a YouTube/Vimeo embed URL').default(''),
  order: z.number().int().default(0),
})));

const pageSchema = z.object({
  title: z.string().trim().min(1).max(200),
  content: z.string().max(50000).default(''),
  image: z.string().trim().max(500).refine((v) => v === '' || v.startsWith('/') || /^https:\/\//i.test(v), 'Must be an https URL or an uploaded image').default(''),
  seoDescription: z.string().trim().max(300).default(''),
}).strict();

router.get('/pages', asyncHandler(async (_req, res) => {
  res.json((await db.pages.list()).filter(isEditablePage).map(withPageDefaults));
}));
router.get('/pages/:id', asyncHandler(async (req, res) => {
  const page = await db.pages.get(req.params.id);
  if (!isEditablePage(page)) throw new HttpError(404, 'Page not found');
  res.json(withPageDefaults(page));
}));
router.put('/pages/:id', validate(pageSchema), asyncHandler(async (req, res) => {
  const page = await db.pages.get(req.params.id);
  if (!isEditablePage(page)) throw new HttpError(404, 'Page not found');
  res.json(withPageDefaults(await db.pages.update(req.params.id, req.body)));
}));
router.post('/pages', (_req, res) => {
  res.set('Allow', 'GET').status(405).json({ error: 'Only Our Mission and Our Policies can be edited. Adding pages is disabled.' });
});
router.delete('/pages/:id', (_req, res) => {
  res.set('Allow', 'GET, PUT').status(405).json({ error: 'These website pages cannot be deleted.' });
});

// ---- Orders
router.get(
  '/orders',
  asyncHandler(async (req, res) => {
    const status = z.enum(['pending', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded']).optional().parse(req.query.status);
    res.json(await db.orders.list(status));
  })
);
router.get('/orders/:id', asyncHandler(async (req, res) => {
  const o = await db.orders.get(req.params.id);
  if (!o) throw new HttpError(404, 'Not found');
  res.json(o);
}));
router.patch(
  '/orders/:id',
  validate(z.object({
    status: z.enum(['pending', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded']).optional(),
    paymentStatus: z.enum(['unpaid', 'paid', 'refunded']).optional(),
    trackingNumber: z.string().trim().max(100).optional(),
    shipping: z.number().min(0).optional(),
  })),
  asyncHandler(async (req, res) => {
    const o = await db.orders.update(req.params.id, req.body);
    if (!o) throw new HttpError(404, 'Not found');

    if (req.body.status === 'processing' || req.body.paymentStatus === 'paid') {
      const { syncCartCoverOrder } = require('../services/orderIntegrations');
      syncCartCoverOrder(o).catch((error) => {
        console.error('[Cart Cover] Order integration sync failed:', error.message);
      });
    }
    res.json(o);
  })
);
router.delete('/orders/:id', asyncHandler(async (req, res) => {
  if (!(await db.orders.remove(req.params.id))) throw new HttpError(404, 'Not found');
  res.json({ ok: true });
}));

// ---- Messages
router.get('/messages', asyncHandler(async (_req, res) => res.json(await db.messages.list())));
router.patch('/messages/:id', validate(z.object({ read: z.boolean() })), asyncHandler(async (req, res) => {
  const m = await db.messages.setRead(req.params.id, req.body.read);
  if (!m) throw new HttpError(404, 'Not found');
  res.json(m);
}));
router.delete('/messages/:id', asyncHandler(async (req, res) => {
  if (!(await db.messages.remove(req.params.id))) throw new HttpError(404, 'Not found');
  res.json({ ok: true });
}));

// ---- Dashboard
router.get(
  '/stats',
  asyncHandler(async (_req, res) => {
    const since = new Date();
    since.setHours(0, 0, 0, 0);
    since.setDate(since.getDate() - 13);
    const [counts, unreadMessages, o, lowStock] = await Promise.all([
      db.products.counts(),
      db.messages.countUnread(),
      db.orders.stats(since),
      db.products.lowStock(5),
    ]);
    res.json({
      products: counts.total,
      activeProducts: counts.active,
      quoteOnly: counts.quoteOnly,
      orders: o.count,
      unreadMessages,
      pendingOrders: o.pending,
      revenue: o.revenue,
      avgOrder: o.liveCount ? o.revenue / o.liveCount : 0,
      recentOrders: o.recent,
      daily: o.daily,
      byStatus: o.byStatus,
      lowStock,
      topProducts: o.top,
    });
  })
);

// ---- Image upload. Stored in the database (not on disk) so files survive restarts on hosts with an
// ephemeral filesystem such as Render's free plan. Type is verified by magic bytes, never by the
// client-supplied name or MIME type.
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } });
const SIGNATURES = [
  { type: 'image/jpeg', test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { type: 'image/png', test: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { type: 'image/webp', test: (b) => b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP' },
];
router.post(
  '/upload',
  upload.single('file'),
  asyncHandler(async (req, res) => {
    if (!req.file) throw new HttpError(400, 'No file uploaded');
    const sig = SIGNATURES.find((s) => s.test(req.file.buffer));
    if (!sig) throw new HttpError(400, 'Only JPEG, PNG or WebP images are allowed');
    const id = await db.uploads.create({ data: req.file.buffer, contentType: sig.type, size: req.file.size });
    res.status(201).json({ url: `/uploads/${id}` });
  })
);

const videoUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024, files: 1 } }).single('file');
router.post('/upload-video', (req, res, next) => {
  videoUpload(req, res, (error) => {
    if (error) return next(new HttpError(400, error.code === 'LIMIT_FILE_SIZE' ? 'Video must be 10 MB or smaller.' : 'Upload one MP4 or WebM video.'));
    next();
  });
}, asyncHandler(async (req, res) => {
  if (!req.file) throw new HttpError(400, 'No video uploaded');
  const data = req.file.buffer;
  const mp4 = data.length >= 12 && data.toString('ascii', 4, 8) === 'ftyp' && /^(isom|iso[2-9]|mp4[12]|avc1|M4V |MSNV|dash)$/.test(data.toString('ascii', 8, 12));
  const webm = data.length >= 8 && data.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])) && data.subarray(4, 4096).includes(Buffer.from('webm'));
  if (!mp4 && !webm) throw new HttpError(400, 'Only MP4 or WebM videos are allowed.');
  const ext = mp4 ? 'mp4' : 'webm';
  const id = await db.uploads.create({ data, contentType: `video/${ext}`, size: req.file.size });
  res.status(201).json({ url: `/uploads/${id}.${ext}` });
}));

module.exports = router;
