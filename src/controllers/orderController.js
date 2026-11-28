/**
 * Orders — place order, user history, admin full management
 */
const { Order, OrderItem, CartItem, Cart, Product } = require('../models');

/* ═══════════════════════════════════════════
   PUBLIC / CUSTOMER
   ═══════════════════════════════════════════ */

// POST /api/orders   — place order from cart
const placeOrder = async (req, res, next) => {
  try {
    const {
      email, fullName, address, city, postalCode, country, phone,
    } = req.body;

    if (!email || !fullName || !address || !city || !postalCode)
      return res.status(400).json({ message: 'email, fullName, address, city, postalCode are required' });

    const deviceId = req.headers['x-device-id'];
    const cart     = deviceId ? await Cart.findOne({ where: { deviceId } }) : null;
    const lines    = cart
      ? await CartItem.findAll({ where: { cartId: cart.id }, include: [{ model: Product, as: 'product' }] })
      : [];

    // Also accept explicit items array in body (for direct checkout without cart)
    const bodyItems = req.body.items; // [{ productId, productName, unitPrice, quantity, variant }]
    const items = lines.length > 0
      ? lines.map((l) => ({
          productId:   l.productId,
          productName: l.product?.name || 'Product',
          unitPrice:   parseFloat(l.product?.price || 0),
          quantity:    l.quantity,
          variant:     l.variant,
        }))
      : (Array.isArray(bodyItems) ? bodyItems : []);

    if (items.length === 0)
      return res.status(400).json({ message: 'No items to order' });

    const subtotal = items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
    const shipping = subtotal >= 150 ? 0 : 12;
    const total    = subtotal + shipping;

    const order = await Order.create({
      userId:  req.user?.id || null,
      email, fullName, address, city, postalCode,
      country: country || 'Germany', phone: phone || null,
      subtotal, shipping, total,
    });

    await OrderItem.bulkCreate(items.map((i) => ({ ...i, orderId: order.id })));

    // Clear cart after successful order
    if (cart) await CartItem.destroy({ where: { cartId: cart.id } });

    const full = await Order.findByPk(order.id, {
      include: [{ model: OrderItem, as: 'items' }],
    });
    res.status(201).json(full);
  } catch (err) { next(err); }
};

// GET /api/orders  — device-id OR authenticated user
const getMyOrders = async (req, res, next) => {
  try {
    const where = req.user ? { userId: req.user.id } : {};
    if (!req.user) {
      // fall back to email query
      const { email } = req.query;
      if (!email) return res.json([]);
      where.email = email;
    }
    const orders = await Order.findAll({
      where,
      include: [{ model: OrderItem, as: 'items' }],
      order: [['createdAt', 'DESC']],
    });
    res.json(orders);
  } catch (err) { next(err); }
};

/* ═══════════════════════════════════════════
   ADMIN
   ═══════════════════════════════════════════ */

// GET /api/admin/orders
const adminGetAll = async (req, res, next) => {
  try {
    const { status, page = 1, limit = 20, q } = req.query;
    const { Op } = require('sequelize');
    const where = {};
    if (status) where.status = status;
    if (q) where[Op.or] = [
      { email:    { [Op.like]: `%${q}%` } },
      { fullName: { [Op.like]: `%${q}%` } },
    ];

    const offset = (Number(page) - 1) * Number(limit);
    const { count, rows } = await Order.findAndCountAll({
      where,
      include: [{ model: OrderItem, as: 'items' }],
      order: [['createdAt', 'DESC']],
      limit: Number(limit),
      offset,
    });
    res.json({ orders: rows, total: count, page: Number(page), limit: Number(limit) });
  } catch (err) { next(err); }
};

// GET /api/admin/orders/:id
const adminGetOne = async (req, res, next) => {
  try {
    const order = await Order.findByPk(req.params.id, {
      include: [{ model: OrderItem, as: 'items' }],
    });
    if (!order) return res.status(404).json({ message: 'Order not found' });
    res.json(order);
  } catch (err) { next(err); }
};

// PUT /api/admin/orders/:id  — update status / notes
const adminUpdate = async (req, res, next) => {
  try {
    const order = await Order.findByPk(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    const { status, notes } = req.body;
    await order.update({ status: status || order.status, notes: notes || order.notes });
    res.json(order);
  } catch (err) { next(err); }
};

// DELETE /api/admin/orders/:id
const adminDelete = async (req, res, next) => {
  try {
    const order = await Order.findByPk(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    await order.destroy();
    res.json({ message: 'Order deleted' });
  } catch (err) { next(err); }
};

module.exports = { placeOrder, getMyOrders, adminGetAll, adminGetOne, adminUpdate, adminDelete };
