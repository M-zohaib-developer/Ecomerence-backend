const { HomepageSection, Category, Collection, Product, ProductImage } = require('../models');
const { SECTION_KEY: FEATURED_KEY, normalizeFeaturedConfig } = require('../utils/featuredCollections');

const includeAssoc = [
  { model: Category, as: 'category', attributes: ['id', 'name', 'slug', 'image'] },
  { model: Collection, as: 'collection', attributes: ['id', 'name', 'slug', 'image'] },
];

const withImages = (p) => ({
  ...p.toJSON(),
  images: (p.images || []).sort((a, b) => a.sortOrder - b.sortOrder).map((i) => i.url),
  category: p.category?.name || null,
  collection: p.collection?.name || null,
});

// GET /api/homepage-sections (public — returns sections with products)
const getPublic = async (req, res, next) => {
  try {
    const sections = await HomepageSection.findAll({
      where: { enabled: true },
      include: includeAssoc,
      order: [['sortOrder', 'ASC']],
    });

    const result = [];
    for (const section of sections) {
      const s = section.toJSON();

      if (s.type === 'category_products' && s.categoryId) {
        const where = { status: 'active', categoryId: s.categoryId };
        const products = await Product.findAll({
          where,
          include: [
            { model: ProductImage, as: 'images' },
            { model: Category, as: 'category', attributes: ['name', 'slug'] },
            { model: Collection, as: 'collection', attributes: ['name', 'slug'] },
          ],
          order: [['sortOrder', 'ASC']],
          limit: s.maxProducts || 12,
        });
        s.products = products.map(withImages);
      } else if (s.type === 'featured') {
        const where = { status: 'active' };
        if (s.filterFeatured) where.featured = true;
        if (s.filterBadge) where.badge = s.filterBadge;
        const products = await Product.findAll({
          where,
          include: [
            { model: ProductImage, as: 'images' },
            { model: Category, as: 'category', attributes: ['name', 'slug'] },
            { model: Collection, as: 'collection', attributes: ['name', 'slug'] },
          ],
          order: [['sortOrder', 'ASC']],
          limit: s.maxProducts || 12,
        });
        s.products = products.map(withImages);
      } else if (s.type === 'collection' && s.collectionId) {
        const where = { status: 'active', collectionId: s.collectionId };
        const products = await Product.findAll({
          where,
          include: [
            { model: ProductImage, as: 'images' },
            { model: Category, as: 'category', attributes: ['name', 'slug'] },
            { model: Collection, as: 'collection', attributes: ['name', 'slug'] },
          ],
          order: [['sortOrder', 'ASC']],
          limit: s.maxProducts || 12,
        });
        s.products = products.map(withImages);
      } else {
        s.products = [];
      }

      result.push(s);
    }

    res.json(result);
  } catch (err) { next(err); }
};

// GET /api/admin/homepage-sections (admin — all sections, no products)
const adminGetAll = async (req, res, next) => {
  try {
    const sections = await HomepageSection.findAll({
      include: includeAssoc,
      order: [['sortOrder', 'ASC']],
    });
    res.json(sections);
  } catch (err) { next(err); }
};

// POST /api/admin/homepage-sections
const create = async (req, res, next) => {
  try {
    const { sectionKey, title, type, categoryId, collectionId, filterBadge, filterFeatured, maxProducts, enabled, sortOrder, config } = req.body;
    if (!sectionKey || !title) return res.status(400).json({ message: 'sectionKey and title required' });
    const cleanConfig = sectionKey === FEATURED_KEY ? normalizeFeaturedConfig(config || {}) : (config || null);

    const section = await HomepageSection.create({
      sectionKey, title, type: type || 'category_products',
      categoryId: categoryId || null,
      collectionId: collectionId || null,
      filterBadge: filterBadge || null,
      filterFeatured: filterFeatured === true || filterFeatured === 'true' || null,
      maxProducts: Number(maxProducts || 12),
      enabled: enabled !== false && enabled !== 'false',
      sortOrder: Number(sortOrder || 0),
      config: cleanConfig,
    });
    res.status(201).json(section);
  } catch (err) { next(err); }
};

// PUT /api/admin/homepage-sections/:id
const update = async (req, res, next) => {
  try {
    const section = await HomepageSection.findByPk(req.params.id);
    if (!section) return res.status(404).json({ message: 'Section not found' });

    const fields = ['sectionKey', 'title', 'type', 'categoryId', 'collectionId', 'filterBadge', 'filterFeatured', 'maxProducts', 'enabled', 'sortOrder', 'config'];
    const updates = {};
    fields.forEach((f) => { if (req.body[f] !== undefined) updates[f] = req.body[f]; });
    if (updates.enabled !== undefined) updates.enabled = updates.enabled !== false && updates.enabled !== 'false';
    if (updates.filterFeatured !== undefined) updates.filterFeatured = updates.filterFeatured === true || updates.filterFeatured === 'true' || null;
    const key = updates.sectionKey ?? section.sectionKey;
    if (key === FEATURED_KEY && updates.config !== undefined) updates.config = normalizeFeaturedConfig(updates.config);

    await section.update(updates);
    res.json(section);
  } catch (err) { next(err); }
};

// PUT /api/admin/homepage-sections/reorder (batch reorder)
const reorder = async (req, res, next) => {
  try {
    const { order } = req.body;
    if (!Array.isArray(order)) return res.status(400).json({ message: 'order array required' });

    for (let i = 0; i < order.length; i++) {
      await HomepageSection.update({ sortOrder: i }, { where: { id: order[i] } });
    }

    const sections = await HomepageSection.findAll({
      include: includeAssoc,
      order: [['sortOrder', 'ASC']],
    });
    res.json(sections);
  } catch (err) { next(err); }
};

// POST /api/admin/homepage-sections/upload-image (multipart field "image")
// Saves one image for a section's config (e.g. a collection card) and returns its URL.
const uploadImage = async (req, res) => {
  if (!req.imageUrl) return res.status(400).json({ message: 'Choose an image file to upload' });
  res.status(201).json({ url: req.imageUrl });
};

// DELETE /api/admin/homepage-sections/:id
const remove = async (req, res, next) => {
  try {
    const section = await HomepageSection.findByPk(req.params.id);
    if (!section) return res.status(404).json({ message: 'Section not found' });
    await section.destroy();
    res.json({ message: 'Section deleted' });
  } catch (err) { next(err); }
};

module.exports = { getPublic, adminGetAll, create, update, reorder, remove, uploadImage };
