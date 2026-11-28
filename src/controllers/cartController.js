/**
 * Cart — device-id based (matches existing frontend behaviour)
 */
const { Cart, CartItem, Product, ProductImage, Category } = require('../models');

const getOrCreateCart = async (deviceId) => {
  const [cart] = await Cart.findOrCreate({ where: { deviceId } });
  return cart;
};

const withProduct = (item) => ({
  id:       item.id,
  quantity: item.quantity,
  variant:  item.variant,
  product: item.product ? {
    ...item.product.toJSON(),
    images: (item.product.images || []).sort((a, b) => a.sortOrder - b.sortOrder).map((i) => i.url),
    category: item.product.category?.name || null,
  } : null,
});

// GET /api/cart   (deviceId from header x-device-id)
const getCart = async (req, res, next) => {
  try {
    const deviceId = req.headers['x-device-id'];
    if (!deviceId) return res.json([]);

    const cart = await Cart.findOne({ where: { deviceId } });
    if (!cart) return res.json([]);

    const items = await CartItem.findAll({
      where: { cartId: cart.id },
      include: [{
        model: Product, as: 'product',
        include: [
          { model: ProductImage, as: 'images' },
          { model: Category, as: 'category', attributes: ['name'] },
        ],
      }],
      order: [['createdAt', 'ASC']],
    });
    res.json(items.map(withProduct));
  } catch (err) { next(err); }
};

// POST /api/cart
const addToCart = async (req, res, next) => {
  try {
    const deviceId = req.headers['x-device-id'];
    if (!deviceId) return res.status(400).json({ message: 'x-device-id header required' });

    const { productId, variant = null, quantity = 1 } = req.body;
    if (!productId) return res.status(400).json({ message: 'productId required' });

    const product = await Product.findByPk(productId);
    if (!product) return res.status(404).json({ message: 'Product not found' });

    const cart = await getOrCreateCart(deviceId);

    const [item, created] = await CartItem.findOrCreate({
      where: { cartId: cart.id, productId, variant: variant || '' },
      defaults: { quantity: Number(quantity) },
    });
    if (!created) await item.update({ quantity: item.quantity + Number(quantity) });

    // Return full cart
    return getCart(req, res, next);
  } catch (err) { next(err); }
};

// PUT /api/cart/:itemId
const updateItem = async (req, res, next) => {
  try {
    const deviceId = req.headers['x-device-id'];
    const cart     = await Cart.findOne({ where: { deviceId } });
    if (!cart) return res.status(404).json({ message: 'Cart not found' });

    const item = await CartItem.findOne({ where: { id: req.params.itemId, cartId: cart.id } });
    if (!item) return res.status(404).json({ message: 'Item not found' });

    const { quantity } = req.body;
    if (Number(quantity) < 1) {
      await item.destroy();
    } else {
      await item.update({ quantity: Number(quantity) });
    }
    return getCart(req, res, next);
  } catch (err) { next(err); }
};

// DELETE /api/cart/:itemId
const removeItem = async (req, res, next) => {
  try {
    const deviceId = req.headers['x-device-id'];
    const cart     = await Cart.findOne({ where: { deviceId } });
    if (!cart) return res.status(404).json({ message: 'Cart not found' });

    await CartItem.destroy({ where: { id: req.params.itemId, cartId: cart.id } });
    return getCart(req, res, next);
  } catch (err) { next(err); }
};

// DELETE /api/cart
const clearCart = async (req, res, next) => {
  try {
    const deviceId = req.headers['x-device-id'];
    const cart     = await Cart.findOne({ where: { deviceId } });
    if (cart) await CartItem.destroy({ where: { cartId: cart.id } });
    res.json([]);
  } catch (err) { next(err); }
};

module.exports = { getCart, addToCart, updateItem, removeItem, clearCart };
