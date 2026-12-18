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

    const qty = Math.max(1, parseInt(quantity, 10) || 1);
    const product = await Product.findByPk(productId);
    if (!product || product.status !== 'active') return res.status(404).json({ message: 'Product not found' });

    // Sold out (stock 0) cannot be added; never hold more than is in stock.
    const stock = product.stock ?? 0;
    if (stock <= 0) return res.status(409).json({ message: `"${product.name}" is sold out.`, code: 'SOLD_OUT' });

    const cart = await getOrCreateCart(deviceId);
    const existing = await CartItem.findOne({ where: { cartId: cart.id, productId, variant: variant || '' } });
    const inCart = existing ? existing.quantity : 0;
    if (inCart + qty > stock) {
      return res.status(409).json({
        message: inCart >= stock
          ? `You already have all ${stock} available "${product.name}" in your cart.`
          : `Only ${stock} of "${product.name}" in stock.`,
        code: 'INSUFFICIENT_STOCK',
        available: stock,
      });
    }

    if (existing) await existing.update({ quantity: inCart + qty });
    else await CartItem.create({ cartId: cart.id, productId, variant: variant || '', quantity: qty });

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

    const quantity = parseInt(req.body.quantity, 10) || 0;
    if (quantity < 1) {
      await item.destroy();
    } else {
      // Increasing is limited to stock; lowering (or keeping) is always allowed.
      const product = await Product.findByPk(item.productId, { attributes: ['name', 'stock'] });
      const stock = product?.stock ?? 0;
      if (quantity > item.quantity && quantity > stock) {
        return res.status(409).json({
          message: stock > 0 ? `Only ${stock} of "${product.name}" in stock.` : `"${product?.name}" is sold out.`,
          code: stock > 0 ? 'INSUFFICIENT_STOCK' : 'SOLD_OUT',
          available: stock,
        });
      }
      await item.update({ quantity });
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
