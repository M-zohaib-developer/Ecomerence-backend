/**
 * Categories — public list + admin full CRUD + image upload
 */
const { Category } = require('../models');
const makeTaxonomyController = require('./taxonomyController');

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

// Admin list / create / update / delete — shared rules in taxonomyController.js
// (keeps the web address on rename, never deletes products with a category)
const admin = makeTaxonomyController({
  Model: Category, kind: 'category', textField: 'description', fk: 'categoryId', productsNeedOne: true,
});

module.exports = { getAll, getBySlug, ...admin };
