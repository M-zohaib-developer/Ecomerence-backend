/**
 * Newsletter subscribers
 */
const { NewsletterSubscriber } = require('../models');

// POST /api/newsletter
const subscribe = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return res.status(400).json({ message: 'Valid email required' });

    const [sub, created] = await NewsletterSubscriber.findOrCreate({
      where: { email: email.toLowerCase() },
      defaults: { active: true },
    });
    if (!created && !sub.active) await sub.update({ active: true });

    res.json({ message: 'Subscribed successfully' });
  } catch (err) { next(err); }
};

// DELETE /api/newsletter/unsubscribe/:email
const unsubscribe = async (req, res, next) => {
  try {
    await NewsletterSubscriber.update(
      { active: false },
      { where: { email: req.params.email.toLowerCase() } }
    );
    res.json({ message: 'Unsubscribed' });
  } catch (err) { next(err); }
};

// GET /api/admin/newsletter
const adminGetAll = async (req, res, next) => {
  try {
    const { active, page = 1, limit = 50 } = req.query;
    const where = {};
    if (active !== undefined) where.active = active === 'true';
    const offset = (Number(page) - 1) * Number(limit);
    const { count, rows } = await NewsletterSubscriber.findAndCountAll({
      where, order: [['createdAt', 'DESC']], limit: Number(limit), offset,
    });
    res.json({ subscribers: rows, total: count, page: Number(page), limit: Number(limit) });
  } catch (err) { next(err); }
};

// DELETE /api/admin/newsletter/:id
const adminDelete = async (req, res, next) => {
  try {
    const sub = await NewsletterSubscriber.findByPk(req.params.id);
    if (!sub) return res.status(404).json({ message: 'Subscriber not found' });
    await sub.destroy();
    res.json({ message: 'Subscriber deleted' });
  } catch (err) { next(err); }
};

module.exports = { subscribe, unsubscribe, adminGetAll, adminDelete };
