/**
 * Collections — public + admin CRUD + image upload
 */
const { Collection, Product, ProductImage, Category } = require('../models');
const makeTaxonomyController = require('./taxonomyController');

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

// Admin list / create / update / delete — shared rules in taxonomyController.js
// (keeps the web address on rename; deleting unlinks products, never deletes them)
const admin = makeTaxonomyController({
  Model: Collection, kind: 'collection', textField: 'note', fk: 'collectionId', productsNeedOne: false,
});

module.exports = { getAll, getBySlug, ...admin };
