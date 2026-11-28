/**
 * Wishlist — device-id based
 */
const { WishlistItem, Product, ProductImage, Category } = require('../models');

// GET /api/wishlist  → product ids
const getWishlist = async (req, res, next) => {
  try {
    const deviceId = req.headers['x-device-id'];
    if (!deviceId) return res.json([]);

    const items = await WishlistItem.findAll({
      where: { deviceId },
      include: [{ model: Product, as: 'product', attributes: ['id'] }],
    });
    res.json(items.filter((i) => i.product).map((i) => i.productId));
  } catch (err) { next(err); }
};

// GET /api/wishlist/full → products with data
const getWishlistFull = async (req, res, next) => {
  try {
    const deviceId = req.headers['x-device-id'];
    if (!deviceId) return res.json([]);

    const items = await WishlistItem.findAll({
      where: { deviceId },
      include: [{
        model: Product, as: 'product',
        include: [
          { model: ProductImage, as: 'images' },
          { model: Category, as: 'category', attributes: ['name'] },
        ],
      }],
    });
    res.json(
      items
        .filter((i) => i.product)
        .map((i) => ({
          ...i.product.toJSON(),
          images: (i.product.images || []).sort((a, b) => a.sortOrder - b.sortOrder).map((im) => im.url),
          category: i.product.category?.name,
        }))
    );
  } catch (err) { next(err); }
};

// POST /api/wishlist  { productId }
const add = async (req, res, next) => {
  try {
    const deviceId = req.headers['x-device-id'];
    const { productId } = req.body;
    if (!deviceId || !productId)
      return res.status(400).json({ message: 'x-device-id header and productId required' });

    const [item] = await WishlistItem.findOrCreate({
      where: { deviceId, productId },
    });
    res.status(201).json({ productId });
  } catch (err) { next(err); }
};

// DELETE /api/wishlist/:productId
const remove = async (req, res, next) => {
  try {
    const deviceId = req.headers['x-device-id'];
    await WishlistItem.destroy({ where: { deviceId, productId: req.params.productId } });
    res.json({ productId: req.params.productId });
  } catch (err) { next(err); }
};

module.exports = { getWishlist, getWishlistFull, add, remove };
