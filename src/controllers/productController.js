/**
 * Products — public + admin CRUD with image upload
 */
const { Op } = require('sequelize');
const { Product, ProductImage, Category, Collection, Review } = require('../models');
const slugify = require('../utils/slugify');

/* ── helpers ── */
const withImages = (p) => ({
  ...p.toJSON(),
  images: (p.images || []).sort((a, b) => a.sortOrder - b.sortOrder).map((i) => i.url),
  category: p.category?.name || null,
  collection: p.collection?.name || null,
});

const withImagesAdmin = (p) => ({
  ...p.toJSON(),
  images: (p.images || []).sort((a, b) => a.sortOrder - b.sortOrder).map((i) => i.url),
  imageDetails: (p.images || []).sort((a, b) => a.sortOrder - b.sortOrder).map((i) => ({ id: i.id, url: i.url, isPrimary: i.isPrimary })),
  category: p.category?.name || null,
  collection: p.collection?.name || null,
});

/* ── Phase A: fields added by migration ── */
const PHASE_A_FIELDS = ['sku', 'metaTitle', 'metaDescription'];

/* ═══════════════════════════════════════════
   PUBLIC ROUTES
   ═══════════════════════════════════════════ */

// GET /api/products
const getAll = async (req, res, next) => {
  try {
    const { category, collection, featured, badge, sort, max, q } = req.query;
    const where = { status: 'active' };

    if (q) {
      where[Op.or] = [
        { name:             { [Op.like]: `%${q}%` } },
        { shortDescription: { [Op.like]: `%${q}%` } },
        { material:         { [Op.like]: `%${q}%` } },
      ];
    }
    if (badge)   where.badge    = badge;
    if (featured === 'true') where.featured = true;
    if (max)     where.price    = { [Op.lte]: parseFloat(max) };

    const include = [
      { model: ProductImage, as: 'images', attributes: ['url', 'sortOrder', 'isPrimary'] },
      { model: Category, as: 'category', attributes: ['name', 'slug'] },
      { model: Collection, as: 'collection', attributes: ['name', 'slug'] },
    ];

    // Category / collection filter via JOIN — accepts the display name or the slug
    // (header links use slugs; older links use names).
    if (category)   include[1].where = { [Op.or]: [{ name: category },   { slug: category }] };
    if (collection) include[2].where = { [Op.or]: [{ name: collection }, { slug: collection }] };

    let order = [['sortOrder', 'ASC']];
    if (sort === 'price-asc')  order = [['price', 'ASC']];
    if (sort === 'price-desc') order = [['price', 'DESC']];
    if (sort === 'rating')     order = [['rating', 'DESC']];
    if (sort === 'newest')     order = [['createdAt', 'DESC']];

    const products = await Product.findAll({
      where,
      include,
      order,
      required: false,  // LEFT JOIN so category filter doesn't break if not set
    });

    res.json(products.map(withImages));
  } catch (err) { next(err); }
};

// GET /api/products/:slug
const getBySlug = async (req, res, next) => {
  try {
    const product = await Product.findOne({
      where: { slug: req.params.slug, status: 'active' },
      include: [
        { model: ProductImage, as: 'images' },
        { model: Category, as: 'category' },
        { model: Collection, as: 'collection' },
        { model: Review, as: 'reviews', where: { approved: true }, required: false,
          order: [['createdAt', 'DESC']], limit: 50 },
      ],
    });
    if (!product) return res.status(404).json({ message: 'Product not found' });
    res.json(withImages(product));
  } catch (err) { next(err); }
};

// GET /api/products/:id/related
const getRelated = async (req, res, next) => {
  try {
    const product = await Product.findByPk(req.params.id);
    if (!product) return res.status(404).json({ message: 'Product not found' });
    const related = await Product.findAll({
      where: { categoryId: product.categoryId, id: { [Op.ne]: product.id }, status: 'active' },
      include: [
        { model: ProductImage, as: 'images' },
        { model: Category, as: 'category' },
        { model: Collection, as: 'collection' },
      ],
      limit: 4,
    });
    res.json(related.map(withImages));
  } catch (err) { next(err); }
};

/* ═══════════════════════════════════════════
   ADMIN ROUTES
   ═══════════════════════════════════════════ */

// GET /api/admin/products
const adminGetAll = async (req, res, next) => {
  try {
    const { q, status, page = 1, limit = 20 } = req.query;
    const where = {};
    if (q) where[Op.or] = [{ name: { [Op.like]: `%${q}%` } }];
    if (status) where.status = status;

    const offset = (Number(page) - 1) * Number(limit);
    const { count, rows } = await Product.findAndCountAll({
      where,
      distinct: true,   // count products, not product × image rows (fixes admin pagination)
      col: 'id',
      include: [
        { model: ProductImage, as: 'images' },
        { model: Category, as: 'category' },
        { model: Collection, as: 'collection' },
      ],
      order: [['sortOrder', 'ASC'], ['createdAt', 'DESC']],
      limit: Number(limit),
      offset,
    });
    res.json({ products: rows.map(withImagesAdmin), total: count, page: Number(page), limit: Number(limit) });
  } catch (err) { next(err); }
};

// POST /api/admin/products
const create = async (req, res, next) => {
  try {
    const {
      name, categoryId, collectionId, price, compareAtPrice,
      shortDescription, description, material, dimensions, finish, care,
      badge, featured, stock, sortOrder, status, imageUrls: extraImageUrls,
      sku, metaTitle, metaDescription,
    } = req.body;

    if (!name || !categoryId || !price)
      return res.status(400).json({ message: 'name, categoryId and price are required' });

    const slug = await uniqueSlug(slugify(name));
    const product = await Product.create({
      slug, name, categoryId, collectionId: collectionId || null,
      price, compareAtPrice: compareAtPrice || null,
      shortDescription, description, material, dimensions, finish, care,
      badge: badge || null, featured: featured === true || featured === 'true',
      stock: Number(stock || 0), sortOrder: Number(sortOrder || 0),
      status: status || 'active',
      sku: sku || null,
      metaTitle: metaTitle || null,
      metaDescription: metaDescription || null,
    });

    // Handle uploaded images (from multer) + any extra URLs passed as JSON
    const imageList = [...(req.imageUrls || [])];
    if (extraImageUrls) {
      const parsed = typeof extraImageUrls === 'string' ? JSON.parse(extraImageUrls) : extraImageUrls;
      imageList.push(...parsed);
    }
    if (imageList.length) {
      await ProductImage.bulkCreate(
        imageList.map((url, i) => ({ productId: product.id, url, isPrimary: i === 0, sortOrder: i }))
      );
    }

    const full = await Product.findByPk(product.id, {
      include: [
        { model: ProductImage, as: 'images' },
        { model: Category, as: 'category' },
        { model: Collection, as: 'collection' },
      ],
    });
    res.status(201).json(withImages(full));
  } catch (err) { next(err); }
};

// PUT /api/admin/products/:id
const update = async (req, res, next) => {
  try {
    const product = await Product.findByPk(req.params.id);
    if (!product) return res.status(404).json({ message: 'Product not found' });

    const fields = [
      'name', 'categoryId', 'collectionId', 'price', 'compareAtPrice',
      'shortDescription', 'description', 'material', 'dimensions', 'finish',
      'care', 'badge', 'featured', 'stock', 'sortOrder', 'status',
      'sku', 'metaTitle', 'metaDescription',
    ];
    const updates = {};
    fields.forEach((f) => { if (req.body[f] !== undefined) updates[f] = req.body[f]; });
    if (updates.featured !== undefined) updates.featured = updates.featured === true || updates.featured === 'true';
    if (updates.name && updates.name !== product.name) {
      updates.slug = await uniqueSlug(slugify(updates.name), product.id);
    }
    await product.update(updates);

    const imageList = [...(req.imageUrls || [])];
    const extraImageUrls = req.body.imageUrls;
    if (extraImageUrls) {
      const parsed = typeof extraImageUrls === 'string' ? JSON.parse(extraImageUrls) : extraImageUrls;
      imageList.push(...parsed);
    }
    if (imageList.length > 0) {
      const existing = await ProductImage.count({ where: { productId: product.id } });
      await ProductImage.bulkCreate(
        imageList.map((url, i) => ({
          productId: product.id, url,
          isPrimary: existing === 0 && i === 0,
          sortOrder: existing + i,
        }))
      );
    }

    const full = await Product.findByPk(product.id, {
      include: [
        { model: ProductImage, as: 'images' },
        { model: Category, as: 'category' },
        { model: Collection, as: 'collection' },
      ],
    });
    res.json(withImages(full));
  } catch (err) { next(err); }
};

// DELETE /api/admin/products/:id
const remove = async (req, res, next) => {
  try {
    const product = await Product.findByPk(req.params.id);
    if (!product) return res.status(404).json({ message: 'Product not found' });
    await product.destroy();
    res.json({ message: 'Product deleted' });
  } catch (err) { next(err); }
};

// POST /api/admin/products/:id/duplicate
// Clones a product (and its images) with a new unique slug.
const duplicate = async (req, res, next) => {
  try {
    const source = await Product.findByPk(req.params.id, {
      include: [
        { model: ProductImage, as: 'images' },
        { model: Category, as: 'category' },
        { model: Collection, as: 'collection' },
      ],
    });
    if (!source) return res.status(404).json({ message: 'Product not found' });

    const baseSlug = `${source.slug}-copy`;
    const newSlug  = await uniqueSlug(baseSlug);

    const data = source.toJSON();
    delete data.id;
    delete data.createdAt;
    delete data.updatedAt;
    delete data.images;
    delete data.category;
    delete data.collection;
    data.slug   = newSlug;
    data.name   = `${source.name} (Copy)`;
    data.status = 'draft'; // duplicated products start as draft
    data.stock  = 0;       // reset stock to avoid accidental over-selling

    const copy = await Product.create(data);

    // Copy image records (keep same URLs — no re-upload needed)
    if (source.images && source.images.length > 0) {
      await ProductImage.bulkCreate(
        source.images.map((img) => ({
          productId: copy.id,
          url:       img.url,
          alt:       img.alt,
          isPrimary: img.isPrimary,
          sortOrder: img.sortOrder,
        }))
      );
    }

    const full = await Product.findByPk(copy.id, {
      include: [
        { model: ProductImage, as: 'images' },
        { model: Category, as: 'category' },
        { model: Collection, as: 'collection' },
      ],
    });
    res.status(201).json(withImagesAdmin(full));
  } catch (err) { next(err); }
};

// POST /api/admin/products/bulk
// Body: { action: 'delete' | 'setStatus', ids: string[], value?: string }
//
// Safety rules enforced here (backend):
//   • IDs must be a non-empty array of UUIDs
//   • 'delete' skips products that have associated order_items (protects order history)
//   • 'setStatus' validates value is one of the allowed enum values
//   • Returns a detailed result object so the UI can show success/failure per product
const { OrderItem } = require('../models');

const bulkAction = async (req, res, next) => {
  try {
    const { action, ids, value } = req.body;

    // ── Validate request shape ──
    if (!action || !Array.isArray(ids) || ids.length === 0)
      return res.status(400).json({ message: 'action and a non-empty ids array are required' });

    const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const validIds = ids.filter((id) => typeof id === 'string' && UUID_RE.test(id));
    if (validIds.length === 0)
      return res.status(400).json({ message: 'No valid product IDs provided' });

    // ── Confirm all IDs belong to real products ──
    const products = await Product.findAll({
      where: { id: { [Op.in]: validIds } },
      attributes: ['id', 'name'],
    });
    if (products.length === 0)
      return res.status(404).json({ message: 'No matching products found' });

    const foundIds = products.map((p) => p.id);

    if (action === 'delete') {
      // Find which products are referenced by order_items — protect them
      const [referencedRows] = await require('../models').sequelize.query(
        `SELECT DISTINCT productId FROM order_items WHERE productId IN (:ids)`,
        { replacements: { ids: foundIds } }
      );
      const protectedIds = new Set(referencedRows.map((r) => r.productId));

      const toDelete    = foundIds.filter((id) => !protectedIds.has(id));
      const skipped     = foundIds.filter((id) =>  protectedIds.has(id));

      let deleted = 0;
      if (toDelete.length > 0) {
        deleted = await Product.destroy({ where: { id: { [Op.in]: toDelete } } });
      }

      return res.json({
        action: 'delete',
        deleted,
        skipped: skipped.length,
        skippedIds: skipped,
        message: skipped.length > 0
          ? `${deleted} product(s) deleted. ${skipped.length} skipped — referenced by existing orders.`
          : `${deleted} product(s) deleted.`,
      });
    }

    if (action === 'setStatus') {
      const VALID_STATUSES = ['active', 'draft', 'archived'];
      if (!value || !VALID_STATUSES.includes(value))
        return res.status(400).json({ message: `value must be one of: ${VALID_STATUSES.join(', ')}` });

      const [updated] = await Product.update(
        { status: value },
        { where: { id: { [Op.in]: foundIds } } }
      );

      return res.json({
        action: 'setStatus',
        updated,
        value,
        message: `${updated} product(s) set to "${value}".`,
      });
    }

    return res.status(400).json({ message: `Unknown action "${action}". Use "delete" or "setStatus".` });
  } catch (err) { next(err); }
};

// DELETE /api/admin/products/:id/images/:imageId
const removeImage = async (req, res, next) => {
  try {
    const image = await ProductImage.findOne({
      where: { id: req.params.imageId, productId: req.params.id },
    });
    if (!image) return res.status(404).json({ message: 'Image not found' });
    await image.destroy();
    res.json({ message: 'Image removed' });
  } catch (err) { next(err); }
};

// PUT /api/admin/products/:id/images/:imageId — set primary / reorder
const updateImage = async (req, res, next) => {
  try {
    const image = await ProductImage.findOne({
      where: { id: req.params.imageId, productId: req.params.id },
    });
    if (!image) return res.status(404).json({ message: 'Image not found' });
    const { isPrimary, sortOrder, alt } = req.body;
    await image.update({ isPrimary, sortOrder, alt });
    if (isPrimary) {
      await ProductImage.update(
        { isPrimary: false },
        { where: { productId: req.params.id, id: { [Op.ne]: image.id } } }
      );
    }
    res.json(image);
  } catch (err) { next(err); }
};

/* helpers */
const uniqueSlug = async (base, excludeId = null) => {
  let slug = base, suffix = 1;
  while (true) {
    const where = { slug };
    if (excludeId) where.id = { [Op.ne]: excludeId };
    const exists = await Product.findOne({ where });
    if (!exists) return slug;
    slug = `${base}-${suffix++}`;
  }
};

module.exports = { getAll, getBySlug, getRelated, adminGetAll, create, update, remove, removeImage, updateImage, duplicate, bulkAction };
