/**
 * Admin — dashboard stats + user management
 */
const {
  User, Product, Order, Review, NewsletterSubscriber, ContactMessage,
} = require('../models');
const bcrypt = require('bcryptjs');

// GET /api/admin/dashboard
const dashboard = async (req, res, next) => {
  try {
    const [
      totalProducts, totalOrders, totalUsers,
      totalSubscribers, pendingReviews, unhandledMessages,
      recentOrders,
    ] = await Promise.all([
      Product.count(),
      Order.count(),
      User.count({ where: { role: 'customer' } }),
      NewsletterSubscriber.count({ where: { active: true } }),
      Review.count({ where: { approved: false } }),
      ContactMessage.count({ where: { handled: false } }),
      Order.findAll({
        limit: 5,
        order: [['createdAt', 'DESC']],
        attributes: ['id', 'email', 'fullName', 'total', 'status', 'createdAt'],
      }),
    ]);

    // Revenue: sum of all confirmed/shipped/delivered orders
    const { sequelize } = require('../models');
    const [revenueResult] = await sequelize.query(
      `SELECT IFNULL(SUM(total), 0) AS revenue FROM orders WHERE status IN ('confirmed','shipped','delivered')`
    );
    const revenue = parseFloat(revenueResult[0].revenue) || 0;

    res.json({
      stats: { totalProducts, totalOrders, totalUsers, totalSubscribers, pendingReviews, unhandledMessages, revenue },
      recentOrders,
    });
  } catch (err) { next(err); }
};

// GET /api/admin/users
const getUsers = async (req, res, next) => {
  try {
    const { role, page = 1, limit = 20, q } = req.query;
    const { Op } = require('sequelize');
    const where = {};
    if (role) where.role = role;
    if (q) where[Op.or] = [
      { name:  { [Op.like]: `%${q}%` } },
      { email: { [Op.like]: `%${q}%` } },
    ];
    const offset = (Number(page) - 1) * Number(limit);
    const { count, rows } = await User.findAndCountAll({
      where,
      attributes: { exclude: ['password'] },
      order: [['createdAt', 'DESC']],
      limit: Number(limit),
      offset,
    });
    res.json({ users: rows, total: count, page: Number(page), limit: Number(limit) });
  } catch (err) { next(err); }
};

// PUT /api/admin/users/:id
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

// DELETE /api/admin/users/:id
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

module.exports = { dashboard, getUsers, updateUser, deleteUser };
