/**
 * Page Content — admin can edit ANY text, image or list value on any page.
 * Frontend fetches page data from /api/content/:page
 */
const { PageContent } = require('../models');

/* ── Helper: build nested object  page → section → key: value ── */
const nest = (rows) =>
  rows.reduce((acc, r) => {
    if (!acc[r.section]) acc[r.section] = {};
    acc[r.section][r.key] = { value: r.value, type: r.type, id: r.id, sortOrder: r.sortOrder };
    return acc;
  }, {});

// GET /api/content/:page  — public
const getPage = async (req, res, next) => {
  try {
    const rows = await PageContent.findAll({
      where: { page: req.params.page },
      order: [['section', 'ASC'], ['sortOrder', 'ASC'], ['key', 'ASC']],
    });
    res.json(nest(rows));
  } catch (err) { next(err); }
};

// GET /api/admin/content          — list all, optionally filter by page
const adminGetAll = async (req, res, next) => {
  try {
    const { page } = req.query;
    const where = page ? { page } : {};
    const rows = await PageContent.findAll({
      where,
      order: [['page', 'ASC'], ['section', 'ASC'], ['sortOrder', 'ASC']],
    });
    res.json(rows);
  } catch (err) { next(err); }
};

// PUT /api/admin/content/:id  — update text value or image URL
const update = async (req, res, next) => {
  try {
    const row = await PageContent.findByPk(req.params.id);
    if (!row) return res.status(404).json({ message: 'Content item not found' });

    // If an image was uploaded, use that; otherwise use value from body
    const value = req.imageUrl ?? req.body.value;
    const { sortOrder, type } = req.body;
    await row.update({
      value: value !== undefined ? value : row.value,
      sortOrder: sortOrder !== undefined ? Number(sortOrder) : row.sortOrder,
      type: type || row.type,
    });
    res.json(row);
  } catch (err) { next(err); }
};

// POST /api/admin/content  — create a new content entry
const create = async (req, res, next) => {
  try {
    const { page, section, key, value, type, sortOrder } = req.body;
    if (!page || !section || !key)
      return res.status(400).json({ message: 'page, section and key are required' });

    const finalValue = req.imageUrl ?? value;
    const row = await PageContent.create({
      page, section, key,
      value: finalValue || null,
      type: type || 'text',
      sortOrder: Number(sortOrder || 0),
    });
    res.status(201).json(row);
  } catch (err) { next(err); }
};

// DELETE /api/admin/content/:id
const remove = async (req, res, next) => {
  try {
    const row = await PageContent.findByPk(req.params.id);
    if (!row) return res.status(404).json({ message: 'Content item not found' });
    await row.destroy();
    res.json({ message: 'Content item deleted' });
  } catch (err) { next(err); }
};

module.exports = { getPage, adminGetAll, update, create, remove };
