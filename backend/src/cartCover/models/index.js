const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { Schema } = mongoose;

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, minlength: 10, select: false },
    role: { type: String, enum: ['admin'], default: 'admin' },
    loginAttempts: { type: Number, default: 0 },
    lockUntil: { type: Date },
    passwordChangedAt: { type: Date }, // sessions issued before this are rejected
  },
  { timestamps: true }
);
userSchema.pre('save', async function () {
  if (this.isModified('password')) this.password = await bcrypt.hash(this.password, 12);
});
userSchema.methods.matches = function (plain) {
  return bcrypt.compare(plain, this.password);
};

const categorySchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    parent: { type: Schema.Types.ObjectId, ref: 'Category', default: null },
    description: { type: String, default: '' },
    image: { type: String, default: '' },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const productSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 200 },
    slug: { type: String, required: true, unique: true, lowercase: true },
    sku: { type: String, default: '', trim: true, maxlength: 100 },
    shortDescription: { type: String, default: '', maxlength: 500 },
    description: { type: String, default: '' },
    features: [{ type: String }],
    price: { type: Number, default: null, min: 0 }, // null => "contact for price"
    regularPrice: { type: Number, default: null, min: 0 },
    customPrice: { type: Boolean, default: false }, // true => Image Sync never changes the price
    images: [{ type: String }],
    categories: [{ type: Schema.Types.ObjectId, ref: 'Category' }],
    cartModels: [{ type: String, enum: ['Club Car', 'E-Z-GO', 'Yamaha', 'Universal'] }],
    colors: [{ type: String }], // filterable colour terms
    colorOptions: [{ type: String }], // selectable colours on the product page
    attributes: [{ _id: false, name: String, value: String }],
    salesSheet: { type: String, default: '' },
    stock: { type: Number, default: 100, min: 0 },
    popularity: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    seoTitle: { type: String, default: '' },
    seoDescription: { type: String, default: '' },
  },
  { timestamps: true }
);
productSchema.index({ name: 'text', shortDescription: 'text' });

const itemSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    name: String,
    price: Number,
    color: String,
    quantity: { type: Number, min: 1 },
    image: String,
  },
  { _id: false }
);
const orderSchema = new Schema(
  {
    orderNumber: { type: String, unique: true },
    customer: {
      name: { type: String, required: true },
      email: { type: String, required: true },
      phone: { type: String, default: '' },
    },
    shippingAddress: {
      line1: { type: String, required: true },
      line2: { type: String, default: '' },
      city: { type: String, required: true },
      state: { type: String, required: true },
      zip: { type: String, required: true },
      country: { type: String, default: 'US' },
    },
    items: [itemSchema],
    subtotal: Number,
    shipping: { type: Number, default: 0 },
    total: Number,
    notes: { type: String, default: '' },
    status: {
      type: String,
      enum: ['pending', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded'],
      default: 'pending',
    },
    paymentStatus: { type: String, enum: ['unpaid', 'paid', 'refunded'], default: 'unpaid' },
    trackingNumber: { type: String, default: '' },
  },
  { timestamps: true }
);
orderSchema.pre('validate', function () {
  if (!this.orderNumber)
    this.orderNumber = 'CC-' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 5).toUpperCase();
});

const messageSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, trim: true, lowercase: true },
    message: { type: String, required: true, maxlength: 5000 },
    read: { type: Boolean, default: false },
    ip: String,
  },
  { timestamps: true }
);

const faqSchema = new Schema(
  {
    group: { type: String, default: 'General' },
    question: { type: String, required: true },
    answer: { type: String, required: true },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const videoSchema = new Schema(
  {
    title: { type: String, required: true },
    url: { type: String, default: '' }, // YouTube / Vimeo embed URL
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);

// Editable static pages (our-mission, our-policies, oem, home...). Content is plain text rendered safely.
const pageSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true },
    title: { type: String, required: true },
    content: { type: String, default: '' },
    image: { type: String }, // unset → default image; '' → no image
    seoDescription: { type: String, default: '' },
  },
  { timestamps: true }
);

// Uploaded images live in MongoDB so they persist on hosts with an ephemeral disk (max 5 MB each).
const uploadSchema = new Schema(
  {
    data: { type: Buffer, required: true },
    contentType: { type: String, enum: ['image/jpeg', 'image/png', 'image/webp'], required: true },
    size: Number,
  },
  { timestamps: true }
);

// Editable site content blocks (e.g. the home page), validated per key in config/settings.js.
const settingSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    value: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true, minimize: false }
);

module.exports = {
  Setting: mongoose.model('Setting', settingSchema),
  Upload: mongoose.model('Upload', uploadSchema),
  User: mongoose.model('User', userSchema),
  Category: mongoose.model('Category', categorySchema),
  Product: mongoose.model('Product', productSchema),
  Order: mongoose.model('Order', orderSchema),
  Message: mongoose.model('Message', messageSchema),
  Faq: mongoose.model('Faq', faqSchema),
  Video: mongoose.model('Video', videoSchema),
  Page: mongoose.model('Page', pageSchema),
};
