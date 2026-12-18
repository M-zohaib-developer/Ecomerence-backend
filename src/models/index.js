/**
 * Model definitions & associations
 * Schema mirrors the frontend src/lib/types.ts
 */
const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

/* ════════════════════════════════════════════════
   USERS  (admin + customers)
   ════════════════════════════════════════════════ */
const User = sequelize.define('User', {
  id:            { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  name:          { type: DataTypes.STRING(120), allowNull: false },
  email:         { type: DataTypes.STRING(255), allowNull: false, unique: true, validate: { isEmail: true } },
  password:      { type: DataTypes.STRING(255), allowNull: false },
  role:          { type: DataTypes.ENUM('admin', 'customer'), defaultValue: 'customer' },
  phone:         { type: DataTypes.STRING(40), allowNull: true },
  avatar:        { type: DataTypes.STRING(500), allowNull: true },
}, { tableName: 'users' });

/* ════════════════════════════════════════════════
   CATEGORIES
   ════════════════════════════════════════════════ */
const Category = sequelize.define('Category', {
  id:          { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  name:        { type: DataTypes.STRING(100), allowNull: false, unique: true },
  slug:        { type: DataTypes.STRING(120), allowNull: false, unique: true },
  description: { type: DataTypes.TEXT, allowNull: true },
  image:       { type: DataTypes.STRING(500), allowNull: true },
  sortOrder:   { type: DataTypes.INTEGER, defaultValue: 0 },
}, { tableName: 'categories' });

/* ════════════════════════════════════════════════
   COLLECTIONS
   ════════════════════════════════════════════════ */
const Collection = sequelize.define('Collection', {
  id:          { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  name:        { type: DataTypes.STRING(100), allowNull: false, unique: true },
  slug:        { type: DataTypes.STRING(120), allowNull: false, unique: true },
  note:        { type: DataTypes.TEXT, allowNull: true },
  image:       { type: DataTypes.STRING(500), allowNull: true },
  sortOrder:   { type: DataTypes.INTEGER, defaultValue: 0 },
}, { tableName: 'collections' });

/* ════════════════════════════════════════════════
   PRODUCTS
   ════════════════════════════════════════════════ */
const Product = sequelize.define('Product', {
  id:                { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  slug:              { type: DataTypes.STRING(160), allowNull: false, unique: true },
  name:              { type: DataTypes.STRING(160), allowNull: false },
  categoryId:        { type: DataTypes.UUID, allowNull: false, references: { model: 'categories', key: 'id' } },
  collectionId:      { type: DataTypes.UUID, allowNull: true, references: { model: 'collections', key: 'id' } },
  price:             { type: DataTypes.DECIMAL(10, 2), allowNull: false },
  compareAtPrice:    { type: DataTypes.DECIMAL(10, 2), allowNull: true },
  shortDescription:  { type: DataTypes.STRING(300), allowNull: true },
  description:       { type: DataTypes.TEXT, allowNull: true },
  material:          { type: DataTypes.STRING(200), allowNull: true },
  dimensions:        { type: DataTypes.STRING(200), allowNull: true },
  finish:            { type: DataTypes.STRING(200), allowNull: true },
  care:              { type: DataTypes.TEXT, allowNull: true },
  badge:             { type: DataTypes.STRING(50), allowNull: true },
  /* ── Phase A additions ── */
  sku:               { type: DataTypes.STRING(100), allowNull: true },
  metaTitle:         { type: DataTypes.STRING(200), allowNull: true },
  metaDescription:   { type: DataTypes.STRING(400), allowNull: true },
  /* ── end Phase A ── */
  rating:            { type: DataTypes.DECIMAL(2, 1), defaultValue: 5.0 },
  reviewCount:       { type: DataTypes.INTEGER, defaultValue: 0 },
  featured:          { type: DataTypes.BOOLEAN, defaultValue: false },
  stock:             { type: DataTypes.INTEGER, defaultValue: 0 },
  sortOrder:         { type: DataTypes.INTEGER, defaultValue: 0 },
  status:            { type: DataTypes.ENUM('active', 'draft', 'archived'), defaultValue: 'active' },
}, {
  tableName: 'products',
  indexes: [
    { fields: ['categoryId'] },
    { fields: ['collectionId'] },
    { fields: ['slug'] },
  ],
});

/* ════════════════════════════════════════════════
   PRODUCT IMAGES  (admin-uploadable)
   ════════════════════════════════════════════════ */
const ProductImage = sequelize.define('ProductImage', {
  id:        { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  productId: { type: DataTypes.UUID, allowNull: false, references: { model: 'products', key: 'id', onDelete: 'CASCADE' } },
  url:       { type: DataTypes.STRING(500), allowNull: false },
  alt:       { type: DataTypes.STRING(200), allowNull: true },
  isPrimary: { type: DataTypes.BOOLEAN, defaultValue: false },
  sortOrder: { type: DataTypes.INTEGER, defaultValue: 0 },
}, { tableName: 'product_images' });

/* ════════════════════════════════════════════════
   REVIEWS
   ════════════════════════════════════════════════ */
const Review = sequelize.define('Review', {
  id:        { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  productId: { type: DataTypes.UUID, allowNull: false, references: { model: 'products', key: 'id', onDelete: 'CASCADE' } },
  userId:    { type: DataTypes.UUID, allowNull: true, references: { model: 'users', key: 'id' } },
  author:    { type: DataTypes.STRING(120), allowNull: false },
  rating:    { type: DataTypes.INTEGER, allowNull: false, validate: { min: 1, max: 5 } },
  title:     { type: DataTypes.STRING(200), allowNull: true },
  body:      { type: DataTypes.TEXT, allowNull: false },
  approved:  { type: DataTypes.BOOLEAN, defaultValue: true },
}, { tableName: 'reviews' });

/* ════════════════════════════════════════════════
   CUSTOMER CARTS  (device-id based, like frontend)
   ════════════════════════════════════════════════ */
const Cart = sequelize.define('Cart', {
  id:        { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  deviceId:  { type: DataTypes.STRING(64), allowNull: true, unique: true },
  userId:    { type: DataTypes.UUID, allowNull: true, references: { model: 'users', key: 'id', onDelete: 'SET NULL' } },
}, { tableName: 'carts' });

const CartItem = sequelize.define('CartItem', {
  id:        { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  cartId:    { type: DataTypes.UUID, allowNull: false, references: { model: 'carts', key: 'id', onDelete: 'CASCADE' } },
  productId: { type: DataTypes.UUID, allowNull: false, references: { model: 'products', key: 'id', onDelete: 'CASCADE' } },
  quantity:  { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
  variant:   { type: DataTypes.STRING(120), allowNull: true },
}, { tableName: 'cart_items' });

/* ════════════════════════════════════════════════
   WISHLIST
   ════════════════════════════════════════════════ */
const WishlistItem = sequelize.define('WishlistItem', {
  id:        { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  deviceId:  { type: DataTypes.STRING(64), allowNull: true },
  userId:    { type: DataTypes.UUID, allowNull: true, references: { model: 'users', key: 'id', onDelete: 'CASCADE' } },
  productId: { type: DataTypes.UUID, allowNull: false, references: { model: 'products', key: 'id', onDelete: 'CASCADE' } },
}, {
  tableName: 'wishlist_items',
  indexes: [{ unique: true, fields: ['deviceId', 'productId'] }],
});

/* �═══════════════════════════════════════════════
   ORDERS
   ════════════════════════════════════════════════ */
const Order = sequelize.define('Order', {
  id:         { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  userId:     { type: DataTypes.UUID, allowNull: true, references: { model: 'users', key: 'id', onDelete: 'SET NULL' } },
  email:      { type: DataTypes.STRING(255), allowNull: false, validate: { isEmail: true } },
  fullName:   { type: DataTypes.STRING(160), allowNull: false },
  address:    { type: DataTypes.STRING(300), allowNull: false },
  apartment:  { type: DataTypes.STRING(200), allowNull: true },             // Phase C
  city:       { type: DataTypes.STRING(120), allowNull: false },
  postalCode: { type: DataTypes.STRING(20),  allowNull: false },
  country:    { type: DataTypes.STRING(80),  allowNull: false, defaultValue: 'Germany' },
  phone:      { type: DataTypes.STRING(40),  allowNull: true },
  subtotal:   { type: DataTypes.DECIMAL(10, 2), allowNull: false },
  shipping:   { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0 },
  shippingMethod: { type: DataTypes.STRING(40), allowNull: false, defaultValue: 'standard' },  // Phase C
  total:      { type: DataTypes.DECIMAL(10, 2), allowNull: false },
  currency:   { type: DataTypes.STRING(10), allowNull: false, defaultValue: 'USD' },
  /* ── Phase C: payment + billing ── */
  paymentMethod: { type: DataTypes.STRING(30), allowNull: false, defaultValue: 'cod' },   // 'cod' | 'bank_transfer'
  paymentStatus: { type: DataTypes.ENUM('unpaid', 'paid', 'refunded'), allowNull: false, defaultValue: 'unpaid' },
  // null = same as the shipping address; otherwise { fullName, address, apartment, city, postalCode, country, phone }
  billingAddress: {
    type: DataTypes.TEXT,
    allowNull: true,
    get() {
      const raw = this.getDataValue('billingAddress');
      if (!raw) return null;
      try { return JSON.parse(raw); } catch { return null; }
    },
    set(v) { this.setDataValue('billingAddress', v ? JSON.stringify(v) : null); },
  },
  status:     { type: DataTypes.ENUM('pending', 'confirmed', 'shipped', 'delivered', 'cancelled'), defaultValue: 'pending' },
  notes:          { type: DataTypes.TEXT, allowNull: true },
  /* ── Phase A additions ── */
  trackingNumber:  { type: DataTypes.STRING(100), allowNull: true },
  trackingCarrier: { type: DataTypes.STRING(80),  allowNull: true },
  /* ── end Phase A ── */
}, {
  tableName: 'orders',
  // Phase B: "delete" archives the order (sets deletedAt) instead of erasing it.
  paranoid: true,
});

const OrderItem = sequelize.define('OrderItem', {
  id:          { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  orderId:     { type: DataTypes.UUID, allowNull: false, references: { model: 'orders', key: 'id', onDelete: 'CASCADE' } },
  productId:   { type: DataTypes.UUID, allowNull: true, references: { model: 'products', key: 'id', onDelete: 'SET NULL' } },
  productName: { type: DataTypes.STRING(160), allowNull: false },
  unitPrice:   { type: DataTypes.DECIMAL(10, 2), allowNull: false },
  quantity:    { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
  variant:     { type: DataTypes.STRING(120), allowNull: true },
}, { tableName: 'order_items' });

// Phase B: one row per status change, so the full order timeline is kept.
const ORDER_STATUSES = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'];
const OrderStatusEvent = sequelize.define('OrderStatusEvent', {
  id:        { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  orderId:   { type: DataTypes.UUID, allowNull: false, references: { model: 'orders', key: 'id', onDelete: 'CASCADE' } },
  status:    { type: DataTypes.ENUM(...ORDER_STATUSES), allowNull: false },
  changedBy: { type: DataTypes.STRING(255), allowNull: true },   // 'customer' or the admin's email
  // Millisecond precision: events made within the same second still sort in order.
  createdAt: { type: DataTypes.DATE(3), allowNull: false },
}, { tableName: 'order_status_events', updatedAt: false });

/* ════════════════════════════════════════════════
   NEWSLETTER
   ════════════════════════════════════════════════ */
const NewsletterSubscriber = sequelize.define('NewsletterSubscriber', {
  id:        { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  email:     { type: DataTypes.STRING(255), allowNull: false, unique: true, validate: { isEmail: true } },
  active:    { type: DataTypes.BOOLEAN, defaultValue: true },
}, { tableName: 'newsletter_subscribers' });

/* ════════════════════════════════════════════════
   PAGE CONTENT  (editable texts & images for every page)
   Admin can edit: hero titles, subtitles, CTAs, images,
   craft story, process steps, testimonials, FAQ, promises…
   ════════════════════════════════════════════════ */
const PageContent = sequelize.define('PageContent', {
  id:      { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  page:    { type: DataTypes.STRING(60),  allowNull: false },   // 'home', 'about', 'craftsmanship', …
  section: { type: DataTypes.STRING(80),  allowNull: false },   // 'hero', 'craftStory', 'step01', …
  key:     { type: DataTypes.STRING(80),  allowNull: false },    // 'title', 'subtitle', 'image', 'text'
  value:   { type: DataTypes.TEXT('medium'), allowNull: true }, // text or URL
  type:    { type: DataTypes.ENUM('text', 'image', 'list'), defaultValue: 'text' },
  sortOrder: { type: DataTypes.INTEGER, defaultValue: 0 },
}, {
  tableName: 'page_contents',
  indexes: [
    { unique: true, fields: ['page', 'section', 'key'] },
  ],
});

/* ════════════════════════════════════════════════
   STORE SETTINGS  (singleton — one row controls the store)
   ════════════════════════════════════════════════ */
const StoreSetting = sequelize.define('StoreSetting', {
  id:              { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  key:             { type: DataTypes.STRING(80), allowNull: false, unique: true },
  value:           { type: DataTypes.TEXT('medium'), allowNull: true },
  type:            { type: DataTypes.ENUM('text', 'image', 'json', 'boolean'), defaultValue: 'text' },
}, { tableName: 'store_settings' });

/* ════════════════════════════════════════════════
   HOMEPAGE SECTIONS  (admin-controlled section order & visibility)
   ════════════════════════════════════════════════ */
const HomepageSection = sequelize.define('HomepageSection', {
  id:          { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  sectionKey:  { type: DataTypes.STRING(80), allowNull: false, unique: true },
  title:       { type: DataTypes.STRING(160), allowNull: false },
  type:        { type: DataTypes.ENUM('hero', 'banner', 'category_products', 'featured', 'collection', 'testimonials', 'newsletter', 'promises', 'stats', 'craft_story', 'process', 'trusted_by', 'gallery', 'custom'), defaultValue: 'category_products' },
  categoryId:  { type: DataTypes.UUID, allowNull: true, references: { model: 'categories', key: 'id' } },
  collectionId:{ type: DataTypes.UUID, allowNull: true, references: { model: 'collections', key: 'id' } },
  filterBadge: { type: DataTypes.STRING(50), allowNull: true },
  filterFeatured: { type: DataTypes.BOOLEAN, allowNull: true },
  maxProducts: { type: DataTypes.INTEGER, defaultValue: 12 },
  enabled:     { type: DataTypes.BOOLEAN, defaultValue: true },
  sortOrder:   { type: DataTypes.INTEGER, defaultValue: 0 },
  config:      { type: DataTypes.TEXT('medium'), allowNull: true },
}, { tableName: 'homepage_sections' });

/* ════════════════════════════════════════════════
   CONTACT MESSAGES
   ════════════════════════════════════════════════ */
const ContactMessage = sequelize.define('ContactMessage', {
  id:      { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  name:    { type: DataTypes.STRING(120), allowNull: false },
  email:   { type: DataTypes.STRING(255), allowNull: false, validate: { isEmail: true } },
  subject: { type: DataTypes.STRING(200), allowNull: true },
  message: { type: DataTypes.TEXT, allowNull: false },
  handled: { type: DataTypes.BOOLEAN, defaultValue: false },
}, { tableName: 'contact_messages' });

/* ════════════════════════════════════════════════
   ASSOCIATIONS
   ════════════════════════════════════════════════ */

// Category / Collection → Products
Category.hasMany(Product,   { foreignKey: 'categoryId',   as: 'products' });
Product.belongsTo(Category, { foreignKey: 'categoryId',   as: 'category' });
Collection.hasMany(Product, { foreignKey: 'collectionId', as: 'collectionProducts' });
Product.belongsTo(Collection, { foreignKey: 'collectionId', as: 'collection' });

// Product → Images
Product.hasMany(ProductImage, { foreignKey: 'productId', as: 'images', onDelete: 'CASCADE' });
ProductImage.belongsTo(Product, { foreignKey: 'productId', as: 'product' });

// Product → Reviews
Product.hasMany(Review, { foreignKey: 'productId', as: 'reviews' });
Review.belongsTo(Product, { foreignKey: 'productId', as: 'product' });

// Cart / CartItem
Cart.hasMany(CartItem, { foreignKey: 'cartId', as: 'items' });
CartItem.belongsTo(Cart, { foreignKey: 'cartId', as: 'cart' });
CartItem.belongsTo(Product, { foreignKey: 'productId', as: 'product' });
Product.hasMany(CartItem, { foreignKey: 'productId', as: 'cartItems' });

// Orders
Order.hasMany(OrderItem, { foreignKey: 'orderId', as: 'items' });
OrderItem.belongsTo(Order, { foreignKey: 'orderId', as: 'order' });
OrderItem.belongsTo(Product, { foreignKey: 'productId', as: 'product' });
Order.hasMany(OrderStatusEvent, { foreignKey: 'orderId', as: 'statusEvents' });
OrderStatusEvent.belongsTo(Order, { foreignKey: 'orderId', as: 'order' });

// Wishlist
WishlistItem.belongsTo(Product, { foreignKey: 'productId', as: 'product' });

// HomepageSection → Category / Collection
HomepageSection.belongsTo(Category, { foreignKey: 'categoryId', as: 'category' });
HomepageSection.belongsTo(Collection, { foreignKey: 'collectionId', as: 'collection' });

/* Safety net: a category is never deleted while products use it.
   products.categoryId is ON DELETE CASCADE in the database, so deleting a
   category directly would also delete its products, images and reviews.
   The admin controller already refuses (or moves products first); this hook
   catches any other code path. No schema change. */
Category.addHook('beforeBulkDestroy', (options) => { options.individualHooks = true; });
Category.addHook('beforeDestroy', async (category, options) => {
  const n = await Product.count({ where: { categoryId: category.id }, transaction: options.transaction });
  if (n > 0) {
    const err = new Error(`"${category.name}" still has ${n} product${n === 1 ? '' : 's'}. Move them to another category before deleting it.`);
    err.status = 409;
    throw err;
  }
});

module.exports = {
  sequelize,
  User,
  Category,
  Collection,
  Product,
  ProductImage,
  Review,
  Cart,
  CartItem,
  WishlistItem,
  Order,
  OrderItem,
  OrderStatusEvent,
  ORDER_STATUSES,
  NewsletterSubscriber,
  PageContent,
  ContactMessage,
  StoreSetting,
  HomepageSection,
};
