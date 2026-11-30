const { StoreSetting } = require('../models');

const COLOR_KEYS = new Set(['primaryColor', 'accentColor']);
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function sanitizeValue(key, value) {
  if (COLOR_KEYS.has(key) && typeof value === 'string' && !HEX_COLOR_RE.test(value)) {
    return null;
  }
  return value;
}

// GET /api/store-settings (public)
const getAll = async (req, res, next) => {
  try {
    const rows = await StoreSetting.findAll({ order: [['key', 'ASC']] });
    const settings = {};
    rows.forEach((r) => {
      let val = r.value;
      if (r.type === 'json') try { val = JSON.parse(val); } catch {}
      if (r.type === 'boolean') val = val === 'true' || val === '1';
      settings[r.key] = val;
    });
    res.json(settings);
  } catch (err) { next(err); }
};

// GET /api/admin/store-settings (admin — returns raw rows)
const adminGetAll = async (req, res, next) => {
  try {
    const rows = await StoreSetting.findAll({ order: [['key', 'ASC']] });
    res.json(rows);
  } catch (err) { next(err); }
};

// PUT /api/admin/store-settings/:key (admin — upsert)
const upsert = async (req, res, next) => {
  try {
    const { key } = req.params;
    const { type = 'text' } = req.body;
    let value = req.body.value;

    if (req.imageUrl) value = req.imageUrl;

    const sanitized = sanitizeValue(key, value);
    if (sanitized === null && COLOR_KEYS.has(key))
      return res.status(400).json({ message: `Invalid color value for ${key}. Use hex format like #0d4f4f` });
    value = sanitized ?? value;

    const [setting, created] = await StoreSetting.findOrCreate({
      where: { key },
      defaults: { value, type },
    });
    if (!created) await setting.update({ value, type });

    res.json(setting);
  } catch (err) { next(err); }
};

// PUT /api/admin/store-settings (admin — bulk update)
const bulkUpdate = async (req, res, next) => {
  try {
    const { settings } = req.body;
    if (!Array.isArray(settings)) return res.status(400).json({ message: 'settings array required' });

    for (let { key, value, type = 'text' } of settings) {
      if (!key) continue;
      if (COLOR_KEYS.has(key) && typeof value === 'string' && !HEX_COLOR_RE.test(value)) continue;
      const [setting, created] = await StoreSetting.findOrCreate({
        where: { key },
        defaults: { value, type },
      });
      if (!created) await setting.update({ value, type });
    }

    const rows = await StoreSetting.findAll({ order: [['key', 'ASC']] });
    res.json(rows);
  } catch (err) { next(err); }
};

// DELETE /api/admin/store-settings/:key
const remove = async (req, res, next) => {
  try {
    await StoreSetting.destroy({ where: { key: req.params.key } });
    res.json({ message: 'Setting removed' });
  } catch (err) { next(err); }
};

module.exports = { getAll, adminGetAll, upsert, bulkUpdate, remove };
