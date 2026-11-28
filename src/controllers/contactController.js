/**
 * Contact messages
 */
const { ContactMessage } = require('../models');

// POST /api/contact
const send = async (req, res, next) => {
  try {
    const { name, email, subject, message } = req.body;
    if (!name || !email || !message)
      return res.status(400).json({ message: 'name, email and message are required' });
    await ContactMessage.create({ name, email, subject: subject || null, message });
    res.status(201).json({ message: 'Message sent' });
  } catch (err) { next(err); }
};

// GET /api/admin/contact
const adminGetAll = async (req, res, next) => {
  try {
    const { handled, page = 1, limit = 20 } = req.query;
    const where = {};
    if (handled !== undefined) where.handled = handled === 'true';
    const offset = (Number(page) - 1) * Number(limit);
    const { count, rows } = await ContactMessage.findAndCountAll({
      where, order: [['createdAt', 'DESC']], limit: Number(limit), offset,
    });
    res.json({ messages: rows, total: count, page: Number(page), limit: Number(limit) });
  } catch (err) { next(err); }
};

// PUT /api/admin/contact/:id  — mark handled
const adminUpdate = async (req, res, next) => {
  try {
    const msg = await ContactMessage.findByPk(req.params.id);
    if (!msg) return res.status(404).json({ message: 'Message not found' });
    await msg.update({ handled: req.body.handled !== undefined ? req.body.handled : msg.handled });
    res.json(msg);
  } catch (err) { next(err); }
};

// DELETE /api/admin/contact/:id
const adminDelete = async (req, res, next) => {
  try {
    const msg = await ContactMessage.findByPk(req.params.id);
    if (!msg) return res.status(404).json({ message: 'Message not found' });
    await msg.destroy();
    res.json({ message: 'Message deleted' });
  } catch (err) { next(err); }
};

module.exports = { send, adminGetAll, adminUpdate, adminDelete };
