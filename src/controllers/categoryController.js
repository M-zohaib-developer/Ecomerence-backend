/**
 * Categories — public list + admin full CRUD + image upload
 */
const { Category, Product, ProductImage } = require('../models');
const slugify = require('../utils/slugify');

// GET /api/categories
const getAll = async (req, res, next) => {
  try {
    const cats = await Category.findAll({ order: [['sortOrder', 'ASC'], ['name', 'ASC']] });
    res.json(cats);
  } catch (err) { next(err); }
};

// GET /api/categories/:slug
const getBySlug = async (req, res, next) => {
  try {
    const cat = await Category.findOne({ where: { slug: req.params.slug } });
    if (!cat) return res.status(404).json({ message: 'Category not found' });
    res.json(cat);
  } catch (err) { next(err); }
};

// POST /api/admin/categories
const create = async (req, res, next) => {
  try {
    const { name, description, sortOrder } = req.body;
    if (!name) return res.status(400).json({ message: 'name is required' });
    const slug  = slugify(name);
    const image = req.imageUrl || req.body.imageUrl || null;
    const cat   = await Category.create({ name, slug, description, image, sortOrder: Number(sortOrder || 0) });
    res.status(201).json(cat);
  } catch (err) { next(err); }
};

// PUT /api/admin/categories/:id
const update = async (req, res, next) => {
  try {
    const cat = await Category.findByPk(req.params.id);
    if (!cat) return res.status(404).json({ message: 'Category not found' });
    const { name, description, sortOrder } = req.body;
    const updates = { description, sortOrder };
    if (name) { updates.name = name; updates.slug = slugify(name); }
    if (req.imageUrl || req.body.imageUrl) updates.image = req.imageUrl || req.body.imageUrl;
    await cat.update(updates);
    res.json(cat);
  } catch (err) { next(err); }
};

// DELETE /api/admin/categories/:id
const remove = async (req, res, next) => {
  try {
    const cat = await Category.findByPk(req.params.id);
    if (!cat) return res.status(404).json({ message: 'Category not found' });
    await cat.destroy();
    res.json({ message: 'Category deleted' });
  } catch (err) { next(err); }
};

module.exports = { getAll, getBySlug, create, update, remove };
