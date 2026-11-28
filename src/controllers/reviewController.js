/**
 * Reviews — public read + submit + admin moderation
 */
const { Review, Product } = require('../models');

// GET /api/products/:productId/reviews
const getReviews = async (req, res, next) => {
  try {
    const reviews = await Review.findAll({
      where: { productId: req.params.productId, approved: true },
      order: [['createdAt', 'DESC']],
    });
    res.json(reviews);
  } catch (err) { next(err); }
};

// POST /api/products/:productId/reviews
const addReview = async (req, res, next) => {
  try {
    const { author, rating, title, body } = req.body;
    if (!author || !rating || !body)
      return res.status(400).json({ message: 'author, rating and body are required' });
    if (rating < 1 || rating > 5)
      return res.status(400).json({ message: 'rating must be 1–5' });

    const product = await Product.findByPk(req.params.productId);
    if (!product) return res.status(404).json({ message: 'Product not found' });

    const review = await Review.create({
      productId: product.id,
      userId: req.user?.id || null,
      author, rating: Number(rating), title: title || null, body,
      approved: true,
    });

    // Recalculate product rating
    const all = await Review.findAll({ where: { productId: product.id, approved: true } });
    const avg = all.reduce((s, r) => s + r.rating, 0) / all.length;
    await product.update({ rating: Math.round(avg * 10) / 10, reviewCount: all.length });

    res.status(201).json(review);
  } catch (err) { next(err); }
};

// GET /api/admin/reviews
const adminGetAll = async (req, res, next) => {
  try {
    const { approved, page = 1, limit = 20 } = req.query;
    const where = {};
    if (approved !== undefined) where.approved = approved === 'true';
    const offset = (Number(page) - 1) * Number(limit);
    const { count, rows } = await Review.findAndCountAll({
      where,
      include: [{ model: Product, as: 'product', attributes: ['id', 'name', 'slug'] }],
      order: [['createdAt', 'DESC']],
      limit: Number(limit),
      offset,
    });
    res.json({ reviews: rows, total: count, page: Number(page), limit: Number(limit) });
  } catch (err) { next(err); }
};

// PUT /api/admin/reviews/:id
const adminUpdate = async (req, res, next) => {
  try {
    const review = await Review.findByPk(req.params.id);
    if (!review) return res.status(404).json({ message: 'Review not found' });
    const { approved, title, body } = req.body;
    await review.update({ approved: approved !== undefined ? approved : review.approved, title, body });
    res.json(review);
  } catch (err) { next(err); }
};

// DELETE /api/admin/reviews/:id
const adminDelete = async (req, res, next) => {
  try {
    const review = await Review.findByPk(req.params.id);
    if (!review) return res.status(404).json({ message: 'Review not found' });
    await review.destroy();

    // Recalculate product rating
    const all = await Review.findAll({ where: { productId: review.productId, approved: true } });
    const product = await Product.findByPk(review.productId);
    if (product) {
      const avg = all.length ? all.reduce((s, r) => s + r.rating, 0) / all.length : 5.0;
      await product.update({ rating: Math.round(avg * 10) / 10, reviewCount: all.length });
    }
    res.json({ message: 'Review deleted' });
  } catch (err) { next(err); }
};

module.exports = { getReviews, addReview, adminGetAll, adminUpdate, adminDelete };
