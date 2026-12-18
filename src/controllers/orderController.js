/**
 * Orders — place order, user history, admin full management
 */
const { Op } = require('sequelize');
const {
  sequelize, Order, OrderItem, OrderStatusEvent, ORDER_STATUSES,
  CartItem, Cart, Product,
} = require('../models');

const { getCheckoutOptions, shippingCost } = require('../utils/checkoutOptions');

const PAYMENT_STATUSES = ['unpaid', 'paid', 'refunded'];

const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Build a full name from first/last name fields, falling back to fullName. */
const nameOf = (o) => [str(o.firstName, 80), str(o.lastName, 80)].filter(Boolean).join(' ') || str(o.fullName, 160);

/** Validate and normalise an address block; returns [address, error]. */
function readAddress(src, label) {
  const a = {
    fullName:   nameOf(src),
    address:    str(src.address, 300),
    apartment:  str(src.apartment, 200) || null,
    city:       str(src.city, 120),
    postalCode: str(src.postalCode, 20),
    country:    str(src.country, 80) || 'Germany',
    phone:      str(src.phone, 40) || null,
  };
  const missing = ['fullName', 'address', 'city', 'postalCode'].filter((k) => !a[k]);
  if (missing.length) return [null, `${label}: ${missing.join(', ')} required`];
  return [a, null];
}

// GET /api/orders/checkout-options  — shipping + payment methods for the checkout page
const checkoutOptions = async (req, res, next) => {
  try { res.json(await getCheckoutOptions()); } catch (err) { next(err); }
};

/** Error with an HTTP status, thrown inside transactions and answered by the handler. */
class OrderError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

const timeline = (attributes) => ({
  model: OrderStatusEvent, as: 'statusEvents', ...(attributes ? { attributes } : {}),
});
const TIMELINE_ORDER = [[{ model: OrderStatusEvent, as: 'statusEvents' }, 'createdAt', 'ASC']];

/** Admin view of one order: items + full timeline, archived orders included. */
const loadAdminOrder = (id, transaction) => Order.findByPk(id, {
  include: [{ model: OrderItem, as: 'items' }, timeline()],
  order: TIMELINE_ORDER,
  paranoid: false,
  transaction,
});

/** Move stock for an order's items: -1 takes stock, +1 puts it back. */
async function adjustStock(orderId, direction, transaction) {
  const items = await OrderItem.findAll({ where: { orderId }, transaction });
  for (const it of items) {
    if (!it.productId) continue;            // product was deleted since
    await Product.increment({ stock: direction * it.quantity }, { where: { id: it.productId }, transaction });
  }
}

/* ═══════════════════════════════════════════
   PUBLIC / CUSTOMER
   ═══════════════════════════════════════════ */

// POST /api/orders   — place order from cart
const placeOrder = async (req, res, next) => {
  try {
    const email = str(req.body.email, 255);
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return res.status(400).json({ message: 'A valid email is required' });

    const [ship, shipErr] = readAddress(req.body, 'Shipping address');
    if (shipErr) return res.status(400).json({ message: shipErr });

    // Billing: same as shipping unless the customer asked for a different one.
    let billingAddress = null;
    if (req.body.billingSameAsShipping === false) {
      const [bill, billErr] = readAddress(req.body.billing || {}, 'Billing address');
      if (billErr) return res.status(400).json({ message: billErr });
      billingAddress = bill;
    }

    const options = await getCheckoutOptions();
    const shipMethod = options.shippingMethods.find((m) => m.id === (req.body.shippingMethod || 'standard'));
    if (!shipMethod) return res.status(400).json({ message: 'That shipping method is not available' });
    const payMethod = options.paymentMethods.find((m) => m.id === (req.body.paymentMethod || 'cod'));
    if (!payMethod) return res.status(400).json({ message: 'That payment method is not available' });

    const deviceId = req.headers['x-device-id'];
    const userId   = req.user?.id || null;
    const cart     = deviceId ? await Cart.findOne({ where: { deviceId } }) : null;
    const cartLines = cart ? await CartItem.findAll({ where: { cartId: cart.id } }) : [];

    // Requested lines come from the server cart, or from the request body as a fallback.
    let requested;
    if (cartLines.length > 0) {
      requested = cartLines.map((l) => ({ productId: l.productId, quantity: l.quantity, variant: l.variant }));
    } else {
      const bodyItems = req.body.items;
      if (!Array.isArray(bodyItems) || bodyItems.length === 0)
        return res.status(400).json({ message: 'No items to order' });
      requested = bodyItems
        .filter((i) => i && i.productId)
        .map((i) => ({
          productId: i.productId,
          quantity:  Math.max(1, parseInt(i.quantity) || 1),
          variant:   i.variant || null,
        }));
    }

    const currency = options.currency;

    // Everything below succeeds or fails together: no order without items,
    // no stock taken for an order that was not saved.
    const orderId = await sequelize.transaction(async (t) => {
      const ids = [...new Set(requested.map((l) => l.productId))];
      const products = await Product.findAll({
        where: { id: ids, status: 'active' },
        lock: t.LOCK.UPDATE,                 // no two checkouts sell the same last unit
        transaction: t,
      });
      const productMap = Object.fromEntries(products.map((p) => [p.id, p]));

      const items = requested
        .filter((l) => productMap[l.productId])
        .map((l) => {
          const p = productMap[l.productId];
          return {
            productId:   p.id,
            productName: p.name,
            unitPrice:   parseFloat(p.price),
            quantity:    l.quantity,
            variant:     l.variant,
          };
        });

      if (items.length === 0) throw new OrderError(400, 'No valid items to order');

      // Stock check, per product (the same product can appear in two variants).
      const wanted = {};
      for (const i of items) wanted[i.productId] = (wanted[i.productId] || 0) + i.quantity;
      for (const [id, qty] of Object.entries(wanted)) {
        const p = productMap[id];
        if ((p.stock ?? 0) < qty) {
          throw new OrderError(409, p.stock > 0
            ? `Only ${p.stock} of "${p.name}" left in stock.`
            : `"${p.name}" is out of stock.`);
        }
      }

      const subtotal = items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
      const shipping = shippingCost(shipMethod, subtotal);
      const total    = subtotal + shipping;

      const order = await Order.create({
        userId, email, ...ship,
        subtotal, shipping, total, currency,
        shippingMethod: shipMethod.id,
        paymentMethod:  payMethod.id,
        paymentStatus:  'unpaid',
        billingAddress,
      }, { transaction: t });

      await OrderItem.bulkCreate(items.map((i) => ({ ...i, orderId: order.id })), { transaction: t });
      await OrderStatusEvent.create({ orderId: order.id, status: 'pending', changedBy: 'customer' }, { transaction: t });
      for (const [id, qty] of Object.entries(wanted)) {
        await Product.decrement({ stock: qty }, { where: { id }, transaction: t });
      }
      if (cart) await CartItem.destroy({ where: { cartId: cart.id }, transaction: t });

      return order.id;
    });

    const full = await Order.findByPk(orderId, {
      attributes: { exclude: CUSTOMER_HIDDEN },
      include: [{ model: OrderItem, as: 'items' }, timeline(['status', 'createdAt'])],
      order: TIMELINE_ORDER,
    });
    res.status(201).json(full);
  } catch (err) {
    if (err instanceof OrderError) return res.status(err.status).json({ message: err.message });
    next(err);
  }
};

// Internal fields customers never see.
const CUSTOMER_HIDDEN = ['notes', 'deletedAt', 'userId'];

// GET /api/orders  — the logged-in customer's own orders.
// Matched by account only: email addresses are not verified at signup, so
// matching by email would let anyone register with someone else's address
// and read their orders. Guests have no history lookup (it exposed addresses).
const getMyOrders = async (req, res, next) => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Please log in to see your orders' });

    const orders = await Order.findAll({
      where: { userId: req.user.id },
      attributes: { exclude: CUSTOMER_HIDDEN },
      include: [{ model: OrderItem, as: 'items' }, timeline(['status', 'createdAt'])],
      order: [['createdAt', 'DESC'], ...TIMELINE_ORDER],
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
    const { status, page = 1, limit = 20, q, from, to, archived } = req.query;
    const showArchived = archived === '1' || archived === 'true';
    const where = {};
    if (showArchived) where.deletedAt = { [Op.ne]: null };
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
      paranoid: !showArchived,
    });
    res.json({ orders: rows, total: count, page: Number(page), limit: Number(limit) });
  } catch (err) { next(err); }
};

// GET /api/admin/orders/:id   — includes archived orders and the status timeline
const adminGetOne = async (req, res, next) => {
  try {
    const order = await loadAdminOrder(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    res.json(order);
  } catch (err) { next(err); }
};

// PUT /api/admin/orders/:id  — update status / notes.
// A status change is recorded in the timeline. Cancelling puts the items back
// in stock; un-cancelling takes them out again.
const adminUpdate = async (req, res, next) => {
  try {
    const { status, notes, paymentStatus } = req.body;
    if (status !== undefined && !ORDER_STATUSES.includes(status))
      return res.status(400).json({ message: `status must be one of: ${ORDER_STATUSES.join(', ')}` });
    if (paymentStatus !== undefined && !PAYMENT_STATUSES.includes(paymentStatus))
      return res.status(400).json({ message: `paymentStatus must be one of: ${PAYMENT_STATUSES.join(', ')}` });

    const full = await sequelize.transaction(async (t) => {
      const order = await Order.findByPk(req.params.id, { lock: t.LOCK.UPDATE, transaction: t, paranoid: false });
      if (!order) throw new OrderError(404, 'Order not found');

      const prev    = order.status;
      const changed = status !== undefined && status !== prev;
      await order.update({
        status: changed ? status : prev,
        notes:  notes !== undefined ? notes : order.notes,
        paymentStatus: paymentStatus !== undefined ? paymentStatus : order.paymentStatus,
      }, { transaction: t });

      if (changed) {
        await OrderStatusEvent.create({
          orderId: order.id, status, changedBy: req.user?.email || 'admin',
        }, { transaction: t });
        if (status === 'cancelled') await adjustStock(order.id, +1, t);
        else if (prev === 'cancelled') await adjustStock(order.id, -1, t);
      }
      return loadAdminOrder(order.id, t);
    });
    res.json(full);
  } catch (err) {
    if (err instanceof OrderError) return res.status(err.status).json({ message: err.message });
    next(err);
  }
};

// PUT /api/admin/orders/:id/tracking  — set fulfillment tracking info (Phase A)
const adminUpdateTracking = async (req, res, next) => {
  try {
    const order = await Order.findByPk(req.params.id, { paranoid: false });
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
    res.json(await loadAdminOrder(order.id));
  } catch (err) { next(err); }
};

// DELETE /api/admin/orders/:id  — archives the order (soft delete). Nothing is erased:
// items and timeline stay, and the order can be restored.
const adminDelete = async (req, res, next) => {
  try {
    const order = await Order.findByPk(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    await order.destroy();   // paranoid model → sets deletedAt
    res.json({ message: 'Order archived' });
  } catch (err) { next(err); }
};

// POST /api/admin/orders/:id/restore  — bring an archived order back
const adminRestore = async (req, res, next) => {
  try {
    const order = await Order.findByPk(req.params.id, { paranoid: false });
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (order.deletedAt) await order.restore();
    res.json(await loadAdminOrder(order.id));
  } catch (err) { next(err); }
};

module.exports = {
  checkoutOptions, placeOrder, getMyOrders, adminGetAll, adminGetOne, adminUpdate, adminUpdateTracking, adminDelete, adminRestore,
};
