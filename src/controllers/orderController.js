/**
 * Orders — place order, user history, admin full management
 */
const { Order, OrderItem, CartItem, Cart, Product, StoreSetting } = require('../models');

const FLAT_SHIPPING_RATE = 12;

async function getShippingConfig() {
  const row = await StoreSetting.findOne({ where: { key: 'freeShippingThreshold' } });
  const threshold = row ? parseFloat(row.value) : 100;
  return { threshold: isNaN(threshold) ? 100 : threshold };
}

async function getCurrencyCode() {
  const row = await StoreSetting.findOne({ where: { key: 'storeCurrency' } });
  return row?.value || 'USD';
}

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
    const userId   = req.user?.id || null;
    const cart     = deviceId ? await Cart.findOne({ where: { deviceId } }) : null;
    const cartLines = cart
      ? await CartItem.findAll({ where: { cartId: cart.id }, include: [{ model: Product, as: 'product' }] })
      : [];

    if (cartLines.length === 0) {
      const bodyItems = req.body.items;
      if (!Array.isArray(bodyItems) || bodyItems.length === 0)
        return res.status(400).json({ message: 'No items to order' });

      const productIds = bodyItems.map((i) => i.productId).filter(Boolean);
      const products   = await Product.findAll({ where: { id: productIds } });
      const productMap = Object.fromEntries(products.map((p) => [p.id, p]));

      var items = bodyItems
        .filter((i) => productMap[i.productId])
        .map((i) => {
          const p = productMap[i.productId];
          return {
            productId:   p.id,
            productName: p.name,
            unitPrice:   parseFloat(p.price),
            quantity:    Math.max(1, parseInt(i.quantity) || 1),
            variant:     i.variant || null,
          };
        });
    } else {
      var items = cartLines
        .filter((l) => l.product)
        .map((l) => ({
          productId:   l.productId,
          productName: l.product.name,
          unitPrice:   parseFloat(l.product.price),
          quantity:    l.quantity,
          variant:     l.variant,
        }));
    }

    if (items.length === 0)
      return res.status(400).json({ message: 'No valid items to order' });

    const subtotal = items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);

    const { threshold } = await getShippingConfig();
    const shipping = (threshold > 0 && subtotal >= threshold) ? 0 : FLAT_SHIPPING_RATE;
    const total    = subtotal + shipping;
    const currency = await getCurrencyCode();

    const order = await Order.create({
      userId, email, fullName, address, city, postalCode,
      country: country || 'Germany', phone: phone || null,
      subtotal, shipping, total, currency,
    });

    await OrderItem.bulkCreate(items.map((i) => ({ ...i, orderId: order.id })));

    if (cart) await CartItem.destroy({ where: { cartId: cart.id } });

    const full = await Order.findByPk(order.id, {
      include: [{ model: OrderItem, as: 'items' }],
    });
    res.status(201).json(full);
  } catch (err) { next(err); }
};

// GET /api/orders  — logged-in user (by userId OR email) or guest (email query)
const getMyOrders = async (req, res, next) => {
  try {
    const { Op } = require('sequelize');

    if (req.user) {
      const orders = await Order.findAll({
        where: { [Op.or]: [{ userId: req.user.id }, { email: req.user.email }] },
        include: [{ model: OrderItem, as: 'items' }],
        order: [['createdAt', 'DESC']],
      });
      return res.json(orders);
    }

    const { email } = req.query;
    if (!email) return res.json([]);
    const orders = await Order.findAll({
      where: { email },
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
    const { status, page = 1, limit = 20, q, from, to } = req.query;
    const { Op } = require('sequelize');
    const where = {};
    if (status) where.status = status;
    if (q) where[Op.or] = [
      { email:    { [Op.like]: `%${q}%` } },
      { fullName: { [Op.like]: `%${q}%` } },
    ];

    // Phase A: date-range filter.
    // Sequelize converts string/Date WHERE values through the local system timezone,
    // shifting UTC boundaries by the server offset. Sequelize.literal() inside Op.gte/Op.lte
    // is silently dropped. The reliable fix is to build raw SQL conditions via
    // Sequelize.where(Sequelize.col(), Op, Sequelize.literal()) which Sequelize serialises
    // correctly without any type coercion.
    if (from || to) {
      const { Sequelize: Seq } = require('sequelize');
      const dateConditions = [];
      if (from && /^\d{4}-\d{2}-\d{2}$/.test(from)) {
        dateConditions.push(
          Seq.where(Seq.col('Order.createdAt'), Op.gte, Seq.literal(`'${from} 00:00:00'`))
        );
      }
      if (to && /^\d{4}-\d{2}-\d{2}$/.test(to)) {
        dateConditions.push(
          Seq.where(Seq.col('Order.createdAt'), Op.lte, Seq.literal(`'${to} 23:59:59'`))
        );
      }
      if (dateConditions.length > 0) {
        where[Op.and] = (where[Op.and] || []).concat(dateConditions);
      }
    }

    const offset = (Number(page) - 1) * Number(limit);
    const { count, rows } = await Order.findAndCountAll({
      where,
      distinct: true,  // prevent double-counting from hasMany include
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
    await order.update({ status: status || order.status, notes: notes !== undefined ? notes : order.notes });
    res.json(order);
  } catch (err) { next(err); }
};

// PUT /api/admin/orders/:id/tracking  — set fulfillment tracking info (Phase A)
const adminUpdateTracking = async (req, res, next) => {
  try {
    const order = await Order.findByPk(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });

    const { trackingNumber, trackingCarrier } = req.body;

    // Allow clearing by passing empty string
    const updates = {};
    if (trackingNumber !== undefined) updates.trackingNumber  = trackingNumber  || null;
    if (trackingCarrier !== undefined) updates.trackingCarrier = trackingCarrier || null;

    if (Object.keys(updates).length === 0)
      return res.status(400).json({ message: 'trackingNumber or trackingCarrier is required' });

    await order.update(updates);

    // Return the full order so the UI can refresh without a second request
    const full = await Order.findByPk(order.id, {
      include: [{ model: OrderItem, as: 'items' }],
    });
    res.json(full);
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

module.exports = { placeOrder, getMyOrders, adminGetAll, adminGetOne, adminUpdate, adminUpdateTracking, adminDelete };
