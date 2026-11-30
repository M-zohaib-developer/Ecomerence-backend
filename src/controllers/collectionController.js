/**
 * Collections — public + admin CRUD + image upload
 */
const { Collection, Product, ProductImage, Category } = require('../models');
const slugify = require('../utils/slugify');

// GET /api/collections
const getAll = async (req, res, next) => {
  try {
    const cols = await Collection.findAll({ order: [['sortOrder', 'ASC'], ['name', 'ASC']] });
    res.json(cols);
  } catch (err) { next(err); }
};

// GET /api/collections/:slug  — with products
const getBySlug = async (req, res, next) => {
  try {
    const col = await Collection.findOne({ where: { slug: req.params.slug } });
    if (!col) return res.status(404).json({ message: 'Collection not found' });

    const products = await Product.findAll({
      where: { collectionId: col.id, status: 'active' },
      include: [
        { model: ProductImage, as: 'images' },
        { model: Category, as: 'category' },
        { model: Collection, as: 'collection' },
      ],
      order: [['sortOrder', 'ASC']],
    });
    res.json({ ...col.toJSON(), products: products.map((p) => ({
      ...p.toJSON(),
      images: (p.images || []).sort((a, b) => a.sortOrder - b.sortOrder).map((i) => i.url),
      category: p.category?.name,
      collection: p.collection?.name,
    })) });
  } catch (err) { next(err); }
};

// POST /api/admin/collections
const create = async (req, res, next) => {
  try {
    const { name, note, sortOrder } = req.body;
    if (!name) return res.status(400).json({ message: 'name is required' });
    const slug  = slugify(name);
    const image = req.imageUrl || req.body.imageUrl || null;
    const col   = await Collection.create({ name, slug, note, image, sortOrder: Number(sortOrder || 0) });
    res.status(201).json(col);
  } catch (err) { next(err); }
};

// PUT /api/admin/collections/:id
const update = async (req, res, next) => {
  try {
    const col = await Collection.findByPk(req.params.id);
    if (!col) return res.status(404).json({ message: 'Collection not found' });
    const { name, note, sortOrder } = req.body;
    const updates = { note, sortOrder };
    if (name) { updates.name = name; updates.slug = slugify(name); }
    if (req.imageUrl || req.body.imageUrl) updates.image = req.imageUrl || req.body.imageUrl;
    await col.update(updates);
    res.json(col);
  } catch (err) { next(err); }
};

// DELETE /api/admin/collections/:id
const remove = async (req, res, next) => {
  try {
    const col = await Collection.findByPk(req.params.id);
    if (!col) return res.status(404).json({ message: 'Collection not found' });
    await col.destroy();
    res.json({ message: 'Collection deleted' });
  } catch (err) { next(err); }
};

module.exports = { getAll, getBySlug, create, update, remove };
