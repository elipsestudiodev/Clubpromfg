const express = require('express');
const crypto = require('crypto');
const { z } = require('zod');
const db = require('../db');
const { PAGE_SLUGS, withPageDefaults } = require('../config/pages');
const { SETTINGS } = require('../config/settings');
const { asyncHandler, validate, HttpError, formLimiter, clientIp } = require('../middleware');
const { sendCartCoverOrderRequestEmail } = require('../../utils/sendEmail');
const { sendCartCoverOrderWebhook } = require('../../utils/clubProWebhook');

const router = express.Router();

const COLOR_ORDER = ['Beige', 'Black', 'Tan', 'Forest Green', 'Navy', 'Red'];

const listQuery = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.string().trim().max(100).optional(),
  cartModel: z.enum(['Club Car', 'E-Z-GO', 'Yamaha', 'Universal']).optional(),
  color: z.string().trim().max(40).optional(),
  sort: z.enum(['default', 'popularity', 'latest', 'price-asc', 'price-desc']).default('default'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(60).default(24),
});

router.get(
  '/products',
  validate(listQuery, 'query'),
  asyncHandler(async (req, res) => {
    const { q, category, cartModel, color, sort, page, limit } = req.validated;
    let categoryIds;
    if (category) {
      const cat = await db.categories.bySlug(category);
      if (!cat) return res.json({ items: [], total: 0, page, pages: 0, facets: { cartModels: [], colors: [] } });
      categoryIds = [cat._id, ...(await db.categories.childIds(cat._id))];
    }
    const [{ items, total }, facets] = await Promise.all([
      db.products.search({ q, categoryIds, cartModel, color, sort, skip: (page - 1) * limit, limit }),
      db.products.facets(),
    ]);
    res.json({
      items,
      total,
      page,
      pages: Math.ceil(total / limit),
      facets: {
        cartModels: facets.cartModels.sort((a, b) => a.name.localeCompare(b.name)),
        colors: facets.colors.sort((a, b) => COLOR_ORDER.indexOf(a.name) - COLOR_ORDER.indexOf(b.name)),
      },
    });
  })
);

router.get(
  '/products/:slug',
  asyncHandler(async (req, res) => {
    const product = await db.products.bySlug(req.params.slug);
    if (!product) throw new HttpError(404, 'Product not found');
    const related = await db.products.related(product._id, product.categories.map((c) => c._id), 4);
    res.json({ product, related });
  })
);

router.get('/categories', asyncHandler(async (_req, res) => res.json(await db.categories.list())));
router.get('/faqs', asyncHandler(async (_req, res) => res.json(await db.faqs.list())));
router.get('/videos', asyncHandler(async (_req, res) => res.json(await db.videos.list())));
// Editable content blocks; value null = not customised yet (the storefront uses its defaults).
router.get('/settings/:key', asyncHandler(async (req, res) => {
  if (!Object.hasOwn(SETTINGS, req.params.key)) throw new HttpError(404, 'Not found');
  res.json({ value: await db.settings.get(req.params.key) });
}));

router.get(
  '/pages/:slug',
  asyncHandler(async (req, res) => {
    if (!PAGE_SLUGS.includes(req.params.slug)) throw new HttpError(404, 'Page not found');
    const page = await db.pages.bySlug(req.params.slug);
    if (!page) throw new HttpError(404, 'Page not found');
    res.json(withPageDefaults(page));
  })
);

// Lightweight data for sitemap generation
router.get(
  '/sitemap',
  asyncHandler(async (_req, res) => {
    const [products, categories] = await Promise.all([db.products.sitemap(), db.categories.sitemap()]);
    res.json({ products, categories });
  })
);

const contactSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(200),
  message: z.string().trim().min(5).max(5000),
  verifyA: z.number().int(),
  verifyB: z.number().int(),
  verifyAnswer: z.coerce.number().int(),
  website: z.string().max(0).optional(), // honeypot
});

router.post(
  '/contact',
  formLimiter,
  validate(contactSchema),
  asyncHandler(async (req, res) => {
    const { name, email, message, verifyA, verifyB, verifyAnswer } = req.body;
    if (verifyA + verifyB !== verifyAnswer) throw new HttpError(400, 'Human verification answer is incorrect');
    await db.messages.create({ name, email: email.toLowerCase(), message, ip: clientIp(req) });
    res.status(201).json({ ok: true });
  })
);

const orderSchema = z.object({
  customer: z.object({
    name: z.string().trim().min(1).max(120),
    email: z.string().trim().email().max(200),
    phone: z.string().trim().max(40).optional().default(''),
  }),
  shippingAddress: z.object({
    line1: z.string().trim().min(1).max(200),
    line2: z.string().trim().max(200).optional().default(''),
    city: z.string().trim().min(1).max(100),
    state: z.string().trim().min(1).max(60),
    zip: z.string().trim().min(3).max(15),
    country: z.string().trim().max(2).default('US'),
  }),
  items: z
    .array(
      z.object({
        productId: z.string().refine(db.isId, 'Invalid product'),
        quantity: z.number().int().min(1).max(20),
        color: z.string().trim().max(40).optional().default(''),
      })
    )
    .min(1)
    .max(30),
  notes: z.string().trim().max(1000).optional().default(''),
});

const newOrderNumber = () => `CC-${Date.now().toString(36).toUpperCase()}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

router.post(
  '/orders',
  formLimiter,
  validate(orderSchema),
  asyncHandler(async (req, res) => {
    const { customer, shippingAddress, items, notes } = req.body;
    const products = await db.products.byIds(items.map((i) => i.productId));
    const byId = new Map(products.map((p) => [String(p._id), p]));
    // Prices and stock always come from the database, never from the client.
    const lines = items.map((i) => {
      const p = byId.get(i.productId);
      if (!p) throw new HttpError(400, 'A product in your cart is no longer available');
      if (p.price == null) throw new HttpError(400, `"${p.name}" requires a quote - please contact us`);
      if (p.stock < i.quantity) throw new HttpError(400, `Insufficient stock for "${p.name}"`);
      return { product: String(p._id), name: p.name, price: p.price, color: i.color, quantity: i.quantity, image: p.images[0] || '' };
    });
    const subtotal = lines.reduce((s, l) => s + l.price * l.quantity, 0);
    const order = await db.orders.create({
      orderNumber: newOrderNumber(),
      website: 'cartcover',
      customer,
      shippingAddress,
      items: lines,
      subtotal,
      shipping: 0, // confirmed by the store after review (UPS/FedEx)
      total: subtotal,
      notes,
    });
    await Promise.all(lines.map((line) => {
      const product = byId.get(line.product);
      return db.products.update(line.product, { stock: product.stock - line.quantity });
    }));
    try {
      await sendCartCoverOrderRequestEmail(order);
    } catch (error) {
      console.error('[Cart Cover] Order confirmation email failed:', error.message);
    }
    try {
      await sendCartCoverOrderWebhook({
        order: {
          order_number: order.orderNumber,
          order_date: order.createdAt?.toISOString?.() || new Date().toISOString(),
          currency: 'USD',
          subtotal: order.subtotal.toFixed(2),
          total_tax: '0.00',
          total_shipping: order.shipping.toFixed(2),
          total_price: order.total.toFixed(2),
        },
        shipping_address: {
          first_name: customer.name || null,
          last_name: null,
          company: null,
          address1: shippingAddress.line1 || null,
          address2: shippingAddress.line2 || null,
          city: shippingAddress.city || null,
          state: shippingAddress.state || null,
          zip: shippingAddress.zip || null,
          country: shippingAddress.country || 'US',
          email: customer.email || null,
          phone: customer.phone || null,
        },
        billing_address: {
          first_name: customer.name || null,
          last_name: null,
          company: null,
          address1: shippingAddress.line1 || null,
          address2: shippingAddress.line2 || null,
          city: shippingAddress.city || null,
          state: shippingAddress.state || null,
          zip: shippingAddress.zip || null,
          country: shippingAddress.country || 'US',
        },
        line_items: lines.map((line) => ({
          sku: byId.get(line.product)?.sku || byId.get(line.product)?.fishbowlPartNumber || '',
          quantity: line.quantity,
          price: Number(line.price).toFixed(2),
        })),
      });
    } catch (error) {
      console.error('[Cart Cover] Middleware webhook failed:', error.message);
    }
    res.status(201).json({ orderNumber: order.orderNumber, total: order.total });
  })
);

module.exports = router;
