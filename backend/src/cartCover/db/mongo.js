const mongoose = require('mongoose');
const env = require('../config/env');
const M = require('../models');
const { LIVE_EXCLUDED } = require('./shared');

const name = 'mongodb';
const isId = (v) => typeof v === 'string' && /^[a-f\d]{24}$/i.test(v);
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const plain = (d) => (d ? (typeof d.toObject === 'function' ? d.toObject() : d) : null);

async function connect() {
  let uri = env.mongoUri;
  if (!uri) {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    const mem = await MongoMemoryServer.create();
    uri = mem.getUri();
    console.warn('[db] No MONGODB_URI set - using in-memory MongoDB (dev only, data resets on restart)');
  }
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri);
  console.log('[db] connected: MongoDB');
}

function simple(Model, sort) {
  return {
    list: () => Model.find().sort(sort).lean(),
    get: (id) => (isId(id) ? Model.findById(id).lean() : null),
    create: async (d) => plain(await Model.create(d)),
    insertMany: (arr) => Model.insertMany(arr),
    update: (id, d) => (isId(id) ? Model.findByIdAndUpdate(id, d, { new: true, runValidators: true }).lean() : null),
    remove: async (id) => (isId(id) ? !!(await Model.findByIdAndDelete(id)) : false),
  };
}

const withCats = (q) => q.populate('categories', 'name slug');
const SORTS = {
  default: { popularity: -1, createdAt: -1 },
  popularity: { popularity: -1 },
  latest: { createdAt: -1 },
  'price-asc': { price: 1 },
  'price-desc': { price: -1 },
};

const products = {
  ...simple(M.Product, { popularity: -1, createdAt: -1 }),
  // return categories populated, same as the MySQL driver
  create: async (d) => withCats(M.Product.findById((await M.Product.create(d))._id)).lean(),
  update: (id, d) => (isId(id) ? withCats(M.Product.findByIdAndUpdate(id, d, { new: true, runValidators: true })).lean() : null),
  async search({ q, categoryIds, cartModel, color, sort = 'default', skip = 0, limit = 24 }) {
    const f = { isActive: true };
    if (q) f.name = { $regex: esc(q), $options: 'i' };
    if (cartModel) f.cartModels = cartModel;
    if (color) f.colors = { $regex: `^${esc(color)}$`, $options: 'i' };
    if (categoryIds) f.categories = { $in: categoryIds };
    const [items, total] = await Promise.all([
      M.Product.find(f).sort(SORTS[sort]).skip(skip).limit(limit).select('-description').lean(),
      M.Product.countDocuments(f),
    ]);
    return { items, total };
  },
  async facets() {
    const [models, colors] = await Promise.all([
      M.Product.aggregate([{ $match: { isActive: true } }, { $unwind: '$cartModels' }, { $group: { _id: '$cartModels', n: { $sum: 1 } } }]),
      M.Product.aggregate([{ $match: { isActive: true } }, { $unwind: '$colors' }, { $group: { _id: '$colors', n: { $sum: 1 } } }]),
    ]);
    const map = (a) => a.map((x) => ({ name: x._id, count: x.n }));
    return { cartModels: map(models), colors: map(colors) };
  },
  bySlug: (slug) => withCats(M.Product.findOne({ slug, isActive: true })).lean(),
  related: (id, categoryIds, limit) =>
    M.Product.find({ isActive: true, _id: { $ne: id }, categories: { $in: categoryIds } }).limit(limit).select('name slug price regularPrice images').lean(),
  byIds: (ids) => M.Product.find({ _id: { $in: ids.filter(isId) }, isActive: true }).lean(),
  adminList: () => withCats(M.Product.find().sort({ popularity: -1, createdAt: -1 })).lean(),
  async bulk(ids, action) {
    const valid = ids.filter(isId);
    const r = action === 'delete' ? await M.Product.deleteMany({ _id: { $in: valid } }) : await M.Product.updateMany({ _id: { $in: valid } }, { isActive: action === 'activate' });
    return r.deletedCount ?? r.modifiedCount ?? 0;
  },
  existingSlugs: async (slugs) => new Set((await M.Product.find({ slug: { $in: slugs } }).select('slug').lean()).map((p) => p.slug)),
  async importApply(creates, updates) {
    const ops = [
      ...creates.map((document) => ({ insertOne: { document } })),
      ...updates.map(({ slug, patch }) => ({ updateOne: { filter: { slug }, update: { $set: patch } } })),
    ];
    if (ops.length) await M.Product.bulkWrite(ops, { ordered: false });
  },
  sitemap: () => M.Product.find({ isActive: true }).select('slug updatedAt').lean(),
  async counts() {
    const [total, active, quoteOnly] = await Promise.all([M.Product.countDocuments(), M.Product.countDocuments({ isActive: true }), M.Product.countDocuments({ price: null })]);
    return { total, active, quoteOnly };
  },
  lowStock: (limit) => M.Product.find({ stock: { $lte: 5 } }).select('name slug stock images').sort({ stock: 1 }).limit(limit).lean(),
};

const categories = {
  ...simple(M.Category, { order: 1, name: 1 }),
  bySlug: (slug) => M.Category.findOne({ slug }).lean(),
  childIds: async (id) => (await M.Category.find({ parent: id }).select('_id').lean()).map((c) => c._id),
  sitemap: () => M.Category.find().select('slug updatedAt').lean(),
};

const pages = { ...simple(M.Page, { createdAt: -1 }), bySlug: (slug) => M.Page.findOne({ slug }).lean() };

const users = {
  findByEmail: (email) => M.User.findOne({ email: email.toLowerCase() }).select('+password').lean(),
  findById: (id) => (isId(id) ? M.User.findById(id).lean() : null),
  create: async (d) => plain(await M.User.create(d)), // model hook hashes the password
  update: (id, patch) => M.User.updateOne({ _id: id }, patch),
  count: () => M.User.countDocuments(),
};

const orders = {
  ...simple(M.Order, { createdAt: -1 }),
  list: (status) => M.Order.find(status ? { status } : {}).sort({ createdAt: -1 }).limit(500).lean(),
  async update(id, patch) {
    if (!isId(id)) return null;
    const o = await M.Order.findById(id);
    if (!o) return null;
    Object.assign(o, patch);
    if (patch.shipping !== undefined) o.total = o.subtotal + o.shipping;
    await o.save();
    return plain(o);
  },
  async stats(since) {
    const live = { status: { $nin: LIVE_EXCLUDED } };
    const [count, pending, revenue, recent, daily, byStatus, top] = await Promise.all([
      M.Order.countDocuments(),
      M.Order.countDocuments({ status: 'pending' }),
      M.Order.aggregate([{ $match: live }, { $group: { _id: null, total: { $sum: '$total' }, n: { $sum: 1 } } }]),
      M.Order.find().sort({ createdAt: -1 }).limit(6).lean(),
      M.Order.aggregate([
        { $match: { ...live, createdAt: { $gte: since } } },
        { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, revenue: { $sum: '$total' }, orders: { $sum: 1 } } },
      ]),
      M.Order.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
      M.Order.aggregate([
        { $match: live },
        { $unwind: '$items' },
        { $group: { _id: '$items.name', qty: { $sum: '$items.quantity' }, revenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } } } },
        { $sort: { revenue: -1 } },
        { $limit: 5 },
      ]),
    ]);
    return {
      count,
      pending,
      revenue: revenue[0]?.total || 0,
      liveCount: revenue[0]?.n || 0,
      recent,
      daily: daily.map((d) => ({ date: d._id, revenue: d.revenue, orders: d.orders })),
      byStatus: Object.fromEntries(byStatus.map((s) => [s._id, s.n])),
      top: top.map((t) => ({ name: t._id, qty: t.qty, revenue: t.revenue })),
    };
  },
};

const messages = {
  create: async (d) => plain(await M.Message.create(d)),
  list: () => M.Message.find().sort({ createdAt: -1 }).limit(500).lean(),
  setRead: (id, read) => (isId(id) ? M.Message.findByIdAndUpdate(id, { read }, { new: true }).lean() : null),
  remove: async (id) => (isId(id) ? !!(await M.Message.findByIdAndDelete(id)) : false),
  countUnread: () => M.Message.countDocuments({ read: false }),
};

const settings = {
  get: async (key) => (await M.Setting.findOne({ key }).lean())?.value ?? null,
  set: async (key, value) => (await M.Setting.findOneAndUpdate({ key }, { value }, { upsert: true, new: true }).lean()).value,
  all: () => M.Setting.find().lean(),
};

const uploads = {
  create: async (d) => (await M.Upload.create(d)).id,
  async get(id) {
    if (!isId(id)) return null;
    const f = await M.Upload.findById(id).lean();
    if (!f) return null;
    return { contentType: f.contentType, data: Buffer.isBuffer(f.data) ? f.data : Buffer.from(f.data.buffer) };
  },
  remove: async (id) => (isId(id) ? !!(await M.Upload.findByIdAndDelete(id)) : false),
  /** Is this image URL still used by a product, category, page, site setting or an order's item snapshot? */
  async isReferenced(url) {
    const hits = await Promise.all([
      M.Product.exists({ $or: [{ images: url }, { salesSheet: url }] }),
      M.Category.exists({ image: url }),
      M.Order.exists({ 'items.image': url }),
      M.Page.exists({ image: url }),
      settings.all().then((rows) => rows.some((r) => JSON.stringify(r.value).includes(JSON.stringify(url)))),
    ]);
    return hits.some(Boolean);
  },
};

module.exports = {
  name,
  isId,
  connect,
  users,
  products,
  categories,
  faqs: simple(M.Faq, { group: 1, order: 1 }),
  videos: simple(M.Video, { order: 1 }),
  pages,
  orders,
  messages,
  uploads,
  settings,
};
