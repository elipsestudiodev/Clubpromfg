/**
 * MySQL / MariaDB driver (Sequelize). Tables are created automatically on first connect.
 * List-like fields (images, features, cartModels, colors…) are stored as JSON text so the
 * schema works on both MySQL 5.7+/8 and MariaDB 10.x without JSON-type differences.
 */
const bcrypt = require('bcryptjs');
const { Sequelize, DataTypes, Op } = require('sequelize');
const env = require('../config/env');
const { statsFromOrders, countValues } = require('./shared');

const name = 'mysql';
const isId = (v) => (typeof v === 'string' || typeof v === 'number') && /^\d{1,12}$/.test(String(v));
const likeEsc = (s) => String(s).replace(/[\\%_]/g, (c) => `\\${c}`);
const ids = (arr) => (arr || []).filter(isId).map(Number);

let sequelize;
const M = {};

/** TEXT column holding JSON; reads back as a JS value. */
const json = (field, fallback) => ({
  type: DataTypes.TEXT('long'),
  allowNull: true,
  get() {
    const v = this.getDataValue(field);
    if (v == null || v === '') return fallback();
    try { return JSON.parse(v); } catch { return fallback(); }
  },
  set(v) {
    this.setDataValue(field, JSON.stringify(v ?? fallback()));
  },
});
const arr = () => [];
const obj = () => ({});

function define() {
  const t = (tableName, extra = {}) => ({ tableName: `cartcover_${tableName}`, charset: 'utf8mb4', collate: 'utf8mb4_unicode_ci', ...extra });
  const pk = { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true };
  const str = (len, def = '') => ({ type: DataTypes.STRING(len), allowNull: false, defaultValue: def });

  M.User = sequelize.define('User', {
    id: pk,
    name: str(120),
    email: { type: DataTypes.STRING(200), allowNull: false, unique: true },
    password: { type: DataTypes.STRING(100), allowNull: false },
    role: str(20, 'admin'),
    loginAttempts: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    lockUntil: { type: DataTypes.DATE, allowNull: true },
    passwordChangedAt: { type: DataTypes.DATE, allowNull: true },
  }, t('users'));

  M.Category = sequelize.define('Category', {
    id: pk,
    name: str(100),
    slug: { type: DataTypes.STRING(120), allowNull: false, unique: true },
    parentId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    description: { type: DataTypes.TEXT, allowNull: true },
    image: str(500),
    order: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  }, t('categories'));
  M.Category.belongsTo(M.Category, { as: 'parentCategory', foreignKey: 'parentId', onDelete: 'SET NULL' });

  M.Product = sequelize.define('Product', {
    id: pk,
    name: str(200),
    slug: { type: DataTypes.STRING(220), allowNull: false, unique: true },
    sku: { type: DataTypes.STRING(100), allowNull: true },
    fishbowlPartNumber: { type: DataTypes.STRING(100), allowNull: true },
    shortDescription: { type: DataTypes.TEXT, allowNull: true },
    description: { type: DataTypes.TEXT('long'), allowNull: true },
    features: json('features', arr),
    price: { type: DataTypes.DOUBLE, allowNull: true },
    regularPrice: { type: DataTypes.DOUBLE, allowNull: true },
    customPrice: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    images: json('images', arr),
    cartModels: json('cartModels', arr),
    colors: json('colors', arr),
    colorOptions: json('colorOptions', arr),
    attributes: json('attributes', arr),
    salesSheet: str(500),
    stock: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 100 },
    popularity: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    seoTitle: str(200),
    seoDescription: str(400),
  }, t('products', { indexes: [{ fields: ['isActive', 'popularity'] }] }));

  M.Product.belongsToMany(M.Category, { through: 'cartcover_product_categories', as: 'categories', foreignKey: 'productId', otherKey: 'categoryId' });
  M.Category.belongsToMany(M.Product, { through: 'cartcover_product_categories', as: 'products', foreignKey: 'categoryId', otherKey: 'productId' });

  M.Faq = sequelize.define('Faq', { id: pk, group: str(80, 'General'), question: str(500), answer: { type: DataTypes.TEXT, allowNull: false }, order: { type: DataTypes.INTEGER, defaultValue: 0 } }, t('faqs'));
  M.Video = sequelize.define('Video', { id: pk, title: str(200), url: str(500), order: { type: DataTypes.INTEGER, defaultValue: 0 } }, t('videos'));
  M.Page = sequelize.define('Page', {
    id: pk,
    slug: { type: DataTypes.STRING(80), allowNull: false, unique: true },
    title: str(200),
    content: { type: DataTypes.TEXT('long'), allowNull: true },
    image: { type: DataTypes.STRING(500), allowNull: true }, // null → default image; '' → no image
    seoDescription: str(400),
  }, t('pages'));

  M.Order = sequelize.define('Order', {
    id: pk,
    orderNumber: { type: DataTypes.STRING(40), allowNull: false, unique: true },
    customer: json('customer', obj),
    shippingAddress: json('shippingAddress', obj),
    items: json('items', arr),
    subtotal: { type: DataTypes.DOUBLE, allowNull: false, defaultValue: 0 },
    shipping: { type: DataTypes.DOUBLE, allowNull: false, defaultValue: 0 },
    total: { type: DataTypes.DOUBLE, allowNull: false, defaultValue: 0 },
    notes: { type: DataTypes.TEXT, allowNull: true },
    website: { type: DataTypes.STRING(50), allowNull: false, defaultValue: 'cartcover' },
    status: str(20, 'pending'),
    paymentStatus: str(20, 'unpaid'),
    trackingNumber: str(100),
    fishbowlSalesOrderNumber: { type: DataTypes.STRING(100), allowNull: true },
    quickbooksInvoiceId: { type: DataTypes.STRING(100), allowNull: true },
    quickbooksCustomerId: { type: DataTypes.STRING(100), allowNull: true },
  }, t('orders', { indexes: [{ fields: ['status'] }, { fields: ['createdAt'] }] }));

  M.Message = sequelize.define('Message', {
    id: pk,
    name: str(120),
    email: str(200),
    message: { type: DataTypes.TEXT, allowNull: false },
    read: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    ip: str(64),
  }, t('messages'));

  M.Setting = sequelize.define('Setting', {
    id: pk,
    key: { type: DataTypes.STRING(80), allowNull: false, unique: true },
    value: json('value', obj),
  }, t('settings'));
  M.Upload = sequelize.define('Upload', {
    id: pk,
    data: { type: DataTypes.BLOB('long'), allowNull: false },
    contentType: str(40),
    size: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  }, t('uploads'));
}

async function connect() {
  if (!env.mysqlUrl) throw new Error('MYSQL_URL is required when DB_CLIENT=mysql');
  sequelize = new Sequelize(env.mysqlUrl, {
    dialect: 'mysql',
    logging: false,
    define: { freezeTableName: true },
    dialectOptions: { charset: 'utf8mb4', ...(env.mysqlSsl ? { ssl: { rejectUnauthorized: true } } : {}) },
    pool: { max: 10, min: 0, idle: 10000 },
  });
  define();
  await sequelize.authenticate();
  await sequelize.sync(); // creates missing tables; never drops data
  // sync() doesn't add columns to existing tables: add ones introduced later.
  const qi = sequelize.getQueryInterface();
  const pageCols = await qi.describeTable('cartcover_pages');
  if (!pageCols.image) await qi.addColumn('cartcover_pages', 'image', { type: DataTypes.STRING(500), allowNull: true });
  const userCols = await qi.describeTable('cartcover_users');
  if (!userCols.passwordChangedAt) await qi.addColumn('cartcover_users', 'passwordChangedAt', { type: DataTypes.DATE, allowNull: true });
  const productCols = await qi.describeTable('cartcover_products');
  if (!productCols.sku) await qi.addColumn('cartcover_products', 'sku', { type: DataTypes.STRING(100), allowNull: true });
  if (!productCols.fishbowlPartNumber) await qi.addColumn('cartcover_products', 'fishbowlPartNumber', { type: DataTypes.STRING(100), allowNull: true });
  if (!productCols.customPrice) await qi.addColumn('cartcover_products', 'customPrice', { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false });
  const orderCols = await qi.describeTable('cartcover_orders');
  if (!orderCols.fishbowlSalesOrderNumber) await qi.addColumn('cartcover_orders', 'fishbowlSalesOrderNumber', { type: DataTypes.STRING(100), allowNull: true });
  if (!orderCols.quickbooksInvoiceId) await qi.addColumn('cartcover_orders', 'quickbooksInvoiceId', { type: DataTypes.STRING(100), allowNull: true });
  if (!orderCols.quickbooksCustomerId) await qi.addColumn('cartcover_orders', 'quickbooksCustomerId', { type: DataTypes.STRING(100), allowNull: true });
  console.log('[db] connected: MySQL/MariaDB');
}

/* ---------- output mappers: same shape as the MongoDB driver ---------- */
function out(row) {
  if (!row) return null;
  const o = row.get({ plain: true });
  o._id = String(o.id);
  delete o.id;
  return o;
}
function outCategory(row) {
  const o = out(row);
  if (!o) return null;
  o.parent = o.parentId ? String(o.parentId) : null;
  delete o.parentId;
  return o;
}
function outProduct(row) {
  const o = out(row);
  if (!o) return null;
  if (Array.isArray(o.categories)) o.categories = o.categories.map((c) => ({ _id: String(c.id), name: c.name, slug: c.slug }));
  return o;
}
const includeCats = () => [{ model: M.Category, as: 'categories', attributes: ['id', 'name', 'slug'], through: { attributes: [] } }];

function simple(getModel, order, mapper = out) {
  return {
    list: async () => (await getModel().findAll({ order })).map(mapper),
    get: async (id) => (isId(id) ? mapper(await getModel().findByPk(Number(id))) : null),
    create: async (d) => mapper(await getModel().create(d)),
    insertMany: (rows) => getModel().bulkCreate(rows),
    async update(id, d) {
      if (!isId(id)) return null;
      const row = await getModel().findByPk(Number(id));
      if (!row) return null;
      await row.update(d);
      return mapper(row);
    },
    remove: async (id) => (isId(id) ? (await getModel().destroy({ where: { id: Number(id) } })) > 0 : false),
  };
}

const SORTS = {
  default: [['popularity', 'DESC'], ['createdAt', 'DESC']],
  popularity: [['popularity', 'DESC']],
  latest: [['createdAt', 'DESC']],
  'price-asc': [['price', 'ASC']],
  'price-desc': [['price', 'DESC']],
};
const inCategories = (categoryIds) =>
  sequelize.literal(`(SELECT productId FROM cartcover_product_categories WHERE categoryId IN (${ids(categoryIds).join(',') || 0}))`);

async function saveProduct(row, d) {
  const { categories, _id, id, ...rest } = d;
  void _id; void id;
  await row.update(rest);
  if (categories) await row.setCategories(ids(categories));
}
const reloadProduct = async (id) => outProduct(await M.Product.findByPk(id, { include: includeCats() }));

const products = {
  ...simple(() => M.Product, SORTS.default, outProduct),
  async create(d) {
    const row = M.Product.build({});
    await saveProduct(row, d);
    return reloadProduct(row.id);
  },
  async update(id, d) {
    if (!isId(id)) return null;
    const row = await M.Product.findByPk(Number(id));
    if (!row) return null;
    await saveProduct(row, d);
    return reloadProduct(row.id);
  },
  async insertMany(list) {
    for (const d of list) await products.create(d);
  },
  async search({ q, categoryIds, cartModel, color, sort = 'default', skip = 0, limit = 24 }) {
    const where = { isActive: true };
    if (q) where.name = { [Op.like]: `%${likeEsc(q)}%` };
    // list columns hold JSON text, e.g. ["Club Car","Yamaha"] → match the quoted token exactly
    if (cartModel) where.cartModels = { [Op.like]: `%${likeEsc(JSON.stringify(cartModel))}%` };
    if (color) where.colors = { [Op.like]: `%${likeEsc(JSON.stringify(color))}%` };
    if (categoryIds) where.id = { [Op.in]: inCategories(categoryIds) };
    const { rows, count } = await M.Product.findAndCountAll({ where, order: SORTS[sort], offset: skip, limit, attributes: { exclude: ['description'] } });
    return { items: rows.map(outProduct), total: count };
  },
  async facets() {
    const rows = (await M.Product.findAll({ where: { isActive: true }, attributes: ['id', 'cartModels', 'colors'] })).map((r) => r.get({ plain: true }));
    return { cartModels: countValues(rows, 'cartModels'), colors: countValues(rows, 'colors') };
  },
  bySlug: async (slug) => outProduct(await M.Product.findOne({ where: { slug, isActive: true }, include: includeCats() })),
  related: async (id, categoryIds, limit) =>
    (await M.Product.findAll({
      where: { isActive: true, [Op.and]: [{ id: { [Op.ne]: Number(id) } }, { id: { [Op.in]: inCategories(categoryIds) } }] },
      limit,
      attributes: ['id', 'name', 'slug', 'price', 'regularPrice', 'images'],
    })).map(outProduct),
  byIds: async (list) => (await M.Product.findAll({ where: { id: ids(list), isActive: true } })).map(outProduct),
  adminList: async () => (await M.Product.findAll({ order: SORTS.default, include: includeCats() })).map(outProduct),
  async bulk(list, action) {
    const where = { id: ids(list) };
    if (action === 'delete') return M.Product.destroy({ where });
    const [n] = await M.Product.update({ isActive: action === 'activate' }, { where });
    return n;
  },
  existingSlugs: async (slugs) => new Set((await M.Product.findAll({ where: { slug: slugs }, attributes: ['slug'] })).map((p) => p.slug)),
  async importApply(creates, updates) {
    await sequelize.transaction(async () => {
      for (const d of creates) await products.create(d);
      for (const { slug, patch } of updates) {
        const row = await M.Product.findOne({ where: { slug } });
        if (row) await saveProduct(row, patch);
      }
    });
  },
  sitemap: async () => (await M.Product.findAll({ where: { isActive: true }, attributes: ['slug', 'updatedAt'] })).map((r) => r.get({ plain: true })),
  async counts() {
    const [total, active, quoteOnly] = await Promise.all([M.Product.count(), M.Product.count({ where: { isActive: true } }), M.Product.count({ where: { price: null } })]);
    return { total, active, quoteOnly };
  },
  lowStock: async (limit) =>
    (await M.Product.findAll({ where: { stock: { [Op.lte]: 5 } }, order: [['stock', 'ASC']], limit, attributes: ['id', 'name', 'slug', 'stock', 'images'] })).map(outProduct),
};

const mapCategoryInput = (d) => {
  const { parent, _id, ...rest } = d;
  void _id;
  return parent === undefined ? rest : { ...rest, parentId: parent ? Number(parent) : null };
};
const catBase = simple(() => M.Category, [['order', 'ASC'], ['name', 'ASC']], outCategory);
const categories = {
  ...catBase,
  create: (d) => catBase.create(mapCategoryInput(d)),
  update: (id, d) => catBase.update(id, mapCategoryInput(d)),
  insertMany: (rows) => M.Category.bulkCreate(rows.map(mapCategoryInput)),
  bySlug: async (slug) => outCategory(await M.Category.findOne({ where: { slug } })),
  childIds: async (id) => (await M.Category.findAll({ where: { parentId: Number(id) }, attributes: ['id'] })).map((c) => String(c.id)),
  sitemap: async () => (await M.Category.findAll({ attributes: ['slug', 'updatedAt'] })).map((r) => r.get({ plain: true })),
};

const pages = { ...simple(() => M.Page, [['createdAt', 'DESC']]), bySlug: async (slug) => out(await M.Page.findOne({ where: { slug } })) };

const users = {
  findByEmail: async (email) => out(await M.User.findOne({ where: { email: email.toLowerCase() } })),
  async findById(id) {
    if (!isId(id)) return null;
    const u = out(await M.User.findByPk(Number(id)));
    if (u) delete u.password;
    return u;
  },
  create: async (d) => out(await M.User.create({ ...d, email: d.email.toLowerCase(), password: await bcrypt.hash(d.password, 12) })),
  update: (id, patch) => M.User.update(patch, { where: { id: Number(id) } }),
  count: () => M.User.count(),
};

const orderBase = simple(() => M.Order, [['createdAt', 'DESC']]);
const orders = {
  ...orderBase,
  list: async (status) => (await M.Order.findAll({ where: status ? { status } : {}, order: [['createdAt', 'DESC']], limit: 500 })).map(out),
  async update(id, patch) {
    if (!isId(id)) return null;
    const row = await M.Order.findByPk(Number(id));
    if (!row) return null;
    row.set(patch);
    if (patch.shipping !== undefined) row.total = row.subtotal + row.shipping;
    await row.save();
    return out(row);
  },
  async stats(since) {
    const all = (await M.Order.findAll({ order: [['createdAt', 'DESC']], limit: 20000 })).map(out);
    return statsFromOrders(all, since);
  },
};

const messages = {
  create: async (d) => out(await M.Message.create(d)),
  list: async () => (await M.Message.findAll({ order: [['createdAt', 'DESC']], limit: 500 })).map(out),
  async setRead(id, read) {
    if (!isId(id)) return null;
    const row = await M.Message.findByPk(Number(id));
    if (!row) return null;
    await row.update({ read });
    return out(row);
  },
  remove: async (id) => (isId(id) ? (await M.Message.destroy({ where: { id: Number(id) } })) > 0 : false),
  countUnread: () => M.Message.count({ where: { read: false } }),
};

const settings = {
  get: async (key) => (await M.Setting.findOne({ where: { key } }))?.value ?? null,
  async set(key, value) {
    const row = await M.Setting.findOne({ where: { key } });
    if (row) await row.update({ value });
    else await M.Setting.create({ key, value });
    return value;
  },
};

const uploads = {
  create: async (d) => String((await M.Upload.create(d)).id),
  async get(id) {
    if (!isId(id)) return null;
    const f = await M.Upload.findByPk(Number(id));
    return f ? { contentType: f.contentType, data: f.data } : null;
  },
  remove: async (id) => (isId(id) ? (await M.Upload.destroy({ where: { id: Number(id) } })) > 0 : false),
  /** Is this image URL still used by a product, category, page, site setting or an order's item snapshot? */
  async isReferenced(url) {
    // list columns hold JSON text, so match the quoted value exactly
    const quoted = { [Op.like]: `%${likeEsc(JSON.stringify(url))}%` };
    const counts = await Promise.all([
      M.Product.count({ where: { [Op.or]: [{ images: quoted }, { salesSheet: url }] } }),
      M.Category.count({ where: { image: url } }),
      M.Order.count({ where: { items: quoted } }),
      M.Page.count({ where: { image: url } }),
      M.Setting.count({ where: { value: quoted } }),
    ]);
    return counts.some((n) => n > 0);
  },
};

module.exports = {
  name,
  isId,
  connect,
  users,
  products,
  categories,
  faqs: simple(() => M.Faq, [['group', 'ASC'], ['order', 'ASC']]),
  videos: simple(() => M.Video, [['order', 'ASC']]),
  pages,
  orders,
  messages,
  uploads,
  settings,
};
