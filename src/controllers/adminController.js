/**
 * Admin — dashboard stats + revenue chart + user management
 *
 * Phase A additions:
 *   dashboard    — date-range, AOV, top-5 products, low-stock
 *   revenueChart — daily revenue series for the line chart
 */
const {
  User, Product, Order, OrderItem, Review, NewsletterSubscriber, ContactMessage,
} = require('../models');
const { Op, Sequelize: Sq } = require('sequelize');
const { sequelize } = require('../models');
const bcrypt = require('bcryptjs');

/* ─────────────────────────────────────────────────────────────
   REVENUE STATUS FILTER
   Only orders in these statuses count toward revenue / AOV.
   pending and cancelled are explicitly excluded.
   ───────────────────────────────────────────────────────────── */
const REVENUE_STATUSES = ['confirmed', 'shipped', 'delivered'];

/* ─────────────────────────────────────────────────────────────
   LOW STOCK THRESHOLD
   Products at or below this unit count appear in the alert.
   ───────────────────────────────────────────────────────────── */
const LOW_STOCK_THRESHOLD = 10;

/* ─────────────────────────────────────────────────────────────
   HELPER — parse & normalise date-range query params
   Returns { fromDate: Date | null, toDate: Date | null }.
   toDate is set to end-of-day (23:59:59) so the full day
   is always included regardless of when the request is made.

   IMPORTANT — timezone note:
   MySQL DATETIME columns store values without timezone.
   The mysql2 driver serialises JS Date objects using the
   LOCAL system timezone, NOT UTC.  To avoid off-by-one-hour
   drift we always pass date boundaries as UTC ISO strings
   ('YYYY-MM-DD HH:MM:SS') which MySQL treats literally.
   ───────────────────────────────────────────────────────────── */
function parseDateRange(query) {
  let fromDate = null;
  let toDate   = null;

  if (query.from) {
    const d = new Date(query.from);
    if (!isNaN(d)) fromDate = d;
  }
  if (query.to) {
    const d = new Date(query.to);
    if (!isNaN(d)) toDate = d;
  }

  return { fromDate, toDate };
}

/* ─────────────────────────────────────────────────────────────
   HELPER — convert a JS Date to 'YYYY-MM-DD HH:MM:SS' UTC string
   suitable for MySQL DATETIME comparisons in raw queries.
   ───────────────────────────────────────────────────────────── */
function toMySQLUTC(date, endOfDay = false) {
  if (!date) return null;
  const d = new Date(date);
  if (endOfDay) {
    d.setUTCHours(23, 59, 59, 0);
  } else {
    d.setUTCHours(0, 0, 0, 0);
  }
  return d.toISOString().slice(0, 19).replace('T', ' ');
}

/* ─────────────────────────────────────────────────────────────
   HELPER — build Sequelize WHERE clause from date range
   (used for Sequelize ORM queries, not raw SQL)
   ───────────────────────────────────────────────────────────── */
function dateRangeWhere(fromDate, toDate) {
  if (!fromDate && !toDate) return {};
  const fromStr = toMySQLUTC(fromDate, false);
  const toStr   = toMySQLUTC(toDate,   true);
  if (fromStr && toStr)   return { createdAt: { [Op.between]: [fromStr, toStr] } };
  if (fromStr)            return { createdAt: { [Op.gte]: fromStr } };
  return                         { createdAt: { [Op.lte]: toStr  } };
}

/* ═══════════════════════════════════════════════════════════════
   GET /api/admin/dashboard[?from=YYYY-MM-DD&to=YYYY-MM-DD]

   Returns:
     stats         — totalProducts, totalOrders, totalUsers,
                     totalSubscribers, pendingReviews,
                     unhandledMessages, revenue, aov
     recentOrders  — last 5 orders (any status)
     topProducts   — top 5 by revenue in the period
     lowStock      — active products at or below LOW_STOCK_THRESHOLD
   ═══════════════════════════════════════════════════════════════ */
const dashboard = async (req, res, next) => {
  try {
    const { fromDate, toDate } = parseDateRange(req.query);
    const drWhere = dateRangeWhere(fromDate, toDate);

    /* ── 1. Counts that are NOT date-ranged (store-wide totals) ── */
    const [
      totalProducts,
      totalUsers,
      totalSubscribers,
      pendingReviews,
      unhandledMessages,
    ] = await Promise.all([
      Product.count(),
      User.count({ where: { role: 'customer' } }),
      NewsletterSubscriber.count({ where: { active: true } }),
      Review.count({ where: { approved: false } }),
      ContactMessage.count({ where: { handled: false } }),
    ]);

    /* ── 2. Order counts inside date range (all statuses) ── */
    const totalOrders = await Order.count({ where: drWhere });

    /* ── 3. Revenue + AOV — only eligible statuses, respecting date range ── */
    const fromStr = toMySQLUTC(fromDate, false);
    const toStr   = toMySQLUTC(toDate,   true);

    const [[revenueRow]] = await sequelize.query(
      `SELECT
         COALESCE(SUM(total), 0)                        AS revenue,
         COALESCE(SUM(total) / NULLIF(COUNT(*), 0), 0)  AS aov,
         COUNT(*)                                        AS eligibleOrders
       FROM orders
       WHERE status IN ('confirmed','shipped','delivered') AND deletedAt IS NULL
       ${fromStr ? "AND createdAt >= '" + fromStr + "'" : ''}
       ${toStr   ? "AND createdAt <= '" + toStr   + "'" : ''}`
    );

    const revenue = parseFloat(revenueRow.revenue) || 0;
    const aov     = parseFloat(revenueRow.aov)     || 0;

    /* ── 4. Recent orders (last 5, any status, any date) ── */
    const recentOrders = await Order.findAll({
      limit: 5,
      order: [['createdAt', 'DESC']],
      attributes: ['id', 'email', 'fullName', 'total', 'status', 'createdAt'],
    });

    /* ── 5. Top 5 products by revenue in date range ── */
    const topProductsRaw = await sequelize.query(
      `SELECT
         oi.productId,
         oi.productName,
         SUM(oi.quantity)                      AS totalQty,
         ROUND(SUM(oi.quantity * oi.unitPrice), 2) AS totalRevenue,
         COUNT(DISTINCT oi.orderId)            AS orderCount
       FROM order_items oi
       INNER JOIN orders o ON o.id = oi.orderId
       WHERE o.status IN ('confirmed','shipped','delivered')
       ${fromStr ? "AND o.createdAt >= '" + fromStr + "'" : ''}
       ${toStr   ? "AND o.createdAt <= '" + toStr   + "'" : ''}
       GROUP BY oi.productId, oi.productName
       ORDER BY totalRevenue DESC
       LIMIT 5`,
      { type: Sq.QueryTypes.SELECT }
    );

    const topProducts = topProductsRaw.map((r) => ({
      productId:    r.productId,
      productName:  r.productName,
      totalQty:     Number(r.totalQty),
      totalRevenue: parseFloat(r.totalRevenue) || 0,
      orderCount:   Number(r.orderCount),
    }));

    /* ── 6. Low-stock alerts — always store-wide, not date-filtered ── */
    const lowStockProducts = await Product.findAll({
      where: { stock: { [Op.lte]: LOW_STOCK_THRESHOLD }, status: 'active' },
      attributes: ['id', 'name', 'slug', 'stock', 'status'],
      order: [['stock', 'ASC']],
      limit: 20,
    });

    res.json({
      stats: {
        totalProducts,
        totalOrders,
        totalUsers,
        totalSubscribers,
        pendingReviews,
        unhandledMessages,
        revenue,
        aov,
      },
      recentOrders,
      topProducts,
      lowStock: lowStockProducts,
      /* echo back the applied date range so the client can display it */
      dateRange: {
        from: fromStr || null,
        to:   toStr   || null,
      },
    });
  } catch (err) { next(err); }
};

/* ═══════════════════════════════════════════════════════════════
   GET /api/admin/dashboard/revenue-chart
       ?from=YYYY-MM-DD&to=YYYY-MM-DD&interval=day|week

   Returns { labels: string[], revenue: number[], orders: number[] }
   suitable for a frontend line chart.

   Defaults: last 30 days at day interval.
   Week interval buckets by ISO week start (Monday).
   ═══════════════════════════════════════════════════════════════ */
const revenueChart = async (req, res, next) => {
  try {
    const interval = req.query.interval === 'week' ? 'week' : 'day';

    /* Default date range: last 30 days when no params supplied */
    let { fromDate, toDate } = parseDateRange(req.query);
    if (!toDate) {
      toDate = new Date();
      toDate.setUTCHours(23, 59, 59, 999);
    }
    if (!fromDate) {
      fromDate = new Date(toDate);
      fromDate.setUTCDate(fromDate.getUTCDate() - 29); // 30 days inclusive
      fromDate.setUTCHours(0, 0, 0, 0);
    }

    /* Group by DATE() or YEARWEEK() — both consistent with UTC dates stored */
    const groupExpr = interval === 'week'
      ? 'YEARWEEK(createdAt, 1)'  // mode 1 = ISO week starting Monday
      : 'DATE(createdAt)';

    const labelExpr = interval === 'week'
      ? 'MIN(DATE(createdAt))'    // return the Monday of each week
      : 'DATE(createdAt)';

    // Convert to UTC strings for safe MySQL comparison
    const fromStr = fromDate.toISOString().slice(0, 19).replace('T', ' ');
    const toStr   = toDate.toISOString().slice(0, 10) + ' 23:59:59';

    const [rows] = await sequelize.query(
      `SELECT
         ${labelExpr}                           AS label,
         ROUND(COALESCE(SUM(total), 0), 2)      AS revenue,
         COUNT(*)                               AS orderCount
       FROM orders
       WHERE status IN ('confirmed','shipped','delivered') AND deletedAt IS NULL
         AND createdAt >= '${fromStr}'
         AND createdAt <= '${toStr}'
       GROUP BY ${groupExpr}
       ORDER BY MIN(createdAt) ASC`
    );

    const labels  = rows.map((r) => r.label);
    const revenue = rows.map((r) => parseFloat(r.revenue) || 0);
    const orders  = rows.map((r) => Number(r.orderCount));

    res.json({
      interval,
      dateRange: {
        from: fromDate.toISOString().slice(0, 10),
        to:   toDate.toISOString().slice(0, 10),
      },
      labels,
      revenue,
      orders,
    });
  } catch (err) { next(err); }
};

/* ═══════════════════════════════════════════════════════════════
   GET /api/admin/users[?role=&page=&limit=&q=]

   Phase A: adds totalOrders + lifetimeSpend per customer.
   Guest orders (no userId) are matched by email to avoid
   double-counting.  A single LEFT JOIN on (userId = u.id OR
   email = u.email) with DISTINCT order counting handles both.
   ═══════════════════════════════════════════════════════════════ */
const getUsers = async (req, res, next) => {
  try {
    const { role, page = 1, limit = 20, q } = req.query;
    const where = {};
    if (role) where.role = role;
    if (q) where[Op.or] = [
      { name:  { [Op.like]: `%${q}%` } },
      { email: { [Op.like]: `%${q}%` } },
    ];

    const offset  = (Number(page) - 1) * Number(limit);
    const { count, rows } = await User.findAndCountAll({
      where,
      attributes: { exclude: ['password'] },
      order: [['createdAt', 'DESC']],
      limit: Number(limit),
      offset,
    });

    /* Enrich with order stats — batch query to avoid N+1 */
    const userIds    = rows.map((u) => u.id);
    const userEmails = rows.map((u) => u.email);

    let statsMap = {};
    if (rows.length > 0) {
      const [statsRows] = await sequelize.query(
        `SELECT
           u.id AS userId,
           COUNT(DISTINCT o.id)                      AS totalOrders,
           ROUND(COALESCE(SUM(o.total), 0), 2)       AS lifetimeSpend
         FROM users u
         LEFT JOIN orders o
           ON (o.userId = u.id OR o.email = u.email)
         WHERE u.id IN (:userIds)
         GROUP BY u.id`,
        { replacements: { userIds } }
      );
      statsRows.forEach((r) => {
        statsMap[r.userId] = {
          totalOrders:   Number(r.totalOrders),
          lifetimeSpend: parseFloat(r.lifetimeSpend) || 0,
        };
      });
    }

    const users = rows.map((u) => ({
      ...u.toJSON(),
      totalOrders:   statsMap[u.id]?.totalOrders   ?? 0,
      lifetimeSpend: statsMap[u.id]?.lifetimeSpend ?? 0,
    }));

    res.json({ users, total: count, page: Number(page), limit: Number(limit) });
  } catch (err) { next(err); }
};

/* ═══════════════════════════════════════════════════════════════
   GET /api/admin/users/:id/orders
   Returns all orders for one customer (by userId OR email).
   ═══════════════════════════════════════════════════════════════ */
const getUserOrders = async (req, res, next) => {
  try {
    const user = await User.findByPk(req.params.id, {
      attributes: ['id', 'email'],
    });
    if (!user) return res.status(404).json({ message: 'User not found' });

    const orders = await Order.findAll({
      where: {
        [Op.or]: [
          { userId: user.id },
          { email:  user.email },
        ],
      },
      include: [{ model: OrderItem, as: 'items' }],
      order: [['createdAt', 'DESC']],
    });

    res.json(orders);
  } catch (err) { next(err); }
};

/* ═══════════════════════════════════════════════════════════════
   PUT /api/admin/users/:id
   ═══════════════════════════════════════════════════════════════ */
const updateUser = async (req, res, next) => {
  try {
    const user = await User.findByPk(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    const { name, email, role, phone, password } = req.body;

    if (role && role !== 'admin' && user.role === 'admin') {
      const adminCount = await User.count({ where: { role: 'admin' } });
      if (adminCount <= 1)
        return res.status(400).json({ message: 'Cannot demote the last admin account' });
    }

    const updates = {};
    if (name)  updates.name  = name;
    if (email) updates.email = email.toLowerCase();
    if (role)  updates.role  = role;
    if (phone) updates.phone = phone;
    if (req.imageUrl) updates.avatar = req.imageUrl;
    if (password) updates.password = await bcrypt.hash(password, 12);
    await user.update(updates);
    const { password: _pw, ...safeUser } = user.toJSON();
    res.json(safeUser);
  } catch (err) { next(err); }
};

/* ═══════════════════════════════════════════════════════════════
   DELETE /api/admin/users/:id
   ═══════════════════════════════════════════════════════════════ */
const deleteUser = async (req, res, next) => {
  try {
    if (req.params.id === req.user.id)
      return res.status(400).json({ message: 'Cannot delete your own account' });
    const user = await User.findByPk(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (user.role === 'admin') {
      const adminCount = await User.count({ where: { role: 'admin' } });
      if (adminCount <= 1)
        return res.status(400).json({ message: 'Cannot delete the last admin account' });
    }

    await user.destroy();
    res.json({ message: 'User deleted' });
  } catch (err) { next(err); }
};

module.exports = {
  dashboard,
  revenueChart,
  getUsers,
  getUserOrders,
  updateUser,
  deleteUser,
};
