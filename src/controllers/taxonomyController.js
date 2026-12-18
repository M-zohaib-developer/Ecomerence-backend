/**
 * Shared admin logic for Categories and Collections.
 *
 * Both tables have the same shape (name, slug, text, image, sortOrder) and both
 * group products, so the rules live here once:
 *   - clear, specific validation messages (duplicate names, empty slugs …)
 *   - the web address (slug) is kept when a name changes, unless asked
 *   - an image can be removed
 *   - deleting never removes products: a category with products is refused
 *     unless they are moved first; a collection's products are unlinked
 *   - the admin list carries product counts and where each item is used
 *
 * No schema change: everything is read from the existing columns.
 */
const { Op, fn, col } = require('sequelize');
const { sequelize, Product, HomepageSection } = require('../models');
const slugify = require('../utils/slugify');

const NAME_MAX  = 100;
const IMAGE_MAX = 500;   // column size
const TEXT_MAX  = 2000;  // generous, keeps menus/banners readable

const truthy = (v) => v === true || v === 'true' || v === '1' || v === 1;

function parseConfig(s) {
  try { return JSON.parse(s.config || '{}') || {}; } catch { return {}; }
}
const isCategoryGrid = (s) => s.type === 'category_products' && !!parseConfig(s).showCategoryGrid;

/* The homepage renders only ONE product row: the first enabled product
   section (by sortOrder) that has active products — see pages/Home.tsx.
   Same filters as homepageSectionController.getAll. */
async function visibleProductSectionId(sections) {
  const rows = sections.filter((s) => s.enabled).sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  for (const s of rows) {
    if (!['featured', 'category_products', 'collection'].includes(s.type) || isCategoryGrid(s)) continue;
    const where = { status: 'active' };
    if (s.type === 'category_products') { if (!s.categoryId) continue; where.categoryId = s.categoryId; }
    else if (s.type === 'collection') { if (!s.collectionId) continue; where.collectionId = s.collectionId; }
    else {
      if (s.filterFeatured) where.featured = true;
      if (s.filterBadge) where.badge = s.filterBadge;
    }
    if (await Product.count({ where })) return s.id;
  }
  return null;
}

/**
 * @param {object} o
 * @param {import('sequelize').ModelStatic<any>} o.Model  Category or Collection
 * @param {'category'|'collection'} o.kind
 * @param {'description'|'note'} o.textField
 * @param {'categoryId'|'collectionId'} o.fk        column on products / homepage_sections
 * @param {boolean} o.productsNeedOne               true for categories (products.categoryId NOT NULL)
 */
module.exports = function makeTaxonomyController({ Model, kind, textField, fk, productsNeedOne }) {
  const Label = kind === 'category' ? 'Category' : 'Collection';

  /* ── validation helpers ── */
  async function checkName(raw, excludeId) {
    const name = String(raw ?? '').trim();
    if (!name) return { error: `${Label} name is required.` };
    if (name.length > NAME_MAX) return { error: `${Label} name must be ${NAME_MAX} characters or fewer.` };
    if (!slugify(name)) return { error: 'The name must contain at least one letter or number.' };
    const clash = await Model.findOne({ where: { name } }); // MySQL compares case-insensitively
    if (clash && clash.id !== excludeId) return { status: 409, error: `A ${kind} named "${clash.name}" already exists.` };
    return { name };
  }

  async function checkSlug(slug, excludeId) {
    const clash = await Model.findOne({ where: { slug } });
    if (clash && clash.id !== excludeId) {
      return { error: `The web address "${slug}" is already used by "${clash.name}". Choose a different name.` };
    }
    return {};
  }

  function checkImageUrl(raw) {
    const url = String(raw ?? '').trim();
    if (!url) return {};
    if (url.length > IMAGE_MAX) return { error: `Image URL is too long (max ${IMAGE_MAX} characters).` };
    if (!/^(https?:\/\/|\/)/i.test(url)) return { error: 'Image URL must start with http://, https:// or /.' };
    return { url };
  }

  function checkSort(raw) {
    if (raw === undefined || raw === null || raw === '') return {};
    const n = Number(raw);
    if (!Number.isInteger(n)) return { error: 'Position must be a whole number.' };
    return { value: n };
  }

  function checkText(raw) {
    if (raw === undefined) return {};
    const text = String(raw ?? '').trim();
    if (text.length > TEXT_MAX) return { error: `Text must be ${TEXT_MAX} characters or fewer.` };
    return { value: text || null };
  }

  /* ── GET /api/admin/{categories|collections} ── */
  const adminGetAll = async (req, res, next) => {
    try {
      const [items, countRows, sections] = await Promise.all([
        Model.findAll({ order: [['sortOrder', 'ASC'], ['name', 'ASC']] }),
        Product.findAll({
          attributes: [fk, 'status', [fn('COUNT', col('id')), 'n']],
          where: { [fk]: { [Op.ne]: null } },
          group: [fk, 'status'],
          raw: true,
        }),
        HomepageSection.findAll({
          attributes: ['id', 'title', 'type', 'enabled', 'sortOrder', 'categoryId', 'collectionId', 'filterBadge', 'filterFeatured', 'config'],
          raw: true,
        }),
      ]);

      const counts = {};
      for (const r of countRows) {
        const c = (counts[r[fk]] ||= { active: 0, draft: 0, archived: 0, total: 0 });
        c[r.status] = (c[r.status] || 0) + Number(r.n);
        c.total += Number(r.n);
      }
      const gridEnabled = sections.some((s) => s.enabled && isCategoryGrid(s));
      const visibleRowId = await visibleProductSectionId(sections);
      const param = kind; // ?category=… / ?collection=…

      res.json(items.map((it) => {
        const json = it.toJSON();
        const linkRe = new RegExp(`[?&]${param}=${json.slug.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z0-9-])`, 'i');
        return {
          ...json,
          productCounts: counts[json.id] || { active: 0, draft: 0, archived: 0, total: 0 },
          // Homepage product rows linked to this item; `visible` = actually shown on the homepage
          homepageRows: sections
            .filter((s) => s[fk] === json.id && !isCategoryGrid(s))
            .map((s) => ({ id: s.id, title: s.title, enabled: !!s.enabled, visible: s.id === visibleRowId })),
          // Homepage cards/links (e.g. Featured Collections) pointing at this web address
          linkedFrom: sections
            .filter((s) => linkRe.test(s.config || ''))
            .map((s) => ({ id: s.id, title: s.title, enabled: !!s.enabled })),
          ...(kind === 'category' ? { homepageGridEnabled: gridEnabled } : {}),
        };
      }));
    } catch (err) { next(err); }
  };

  /* ── POST ── */
  const create = async (req, res, next) => {
    try {
      const n = await checkName(req.body.name);
      if (n.error) return res.status(n.status || 400).json({ message: n.error });
      const slug = slugify(n.name);
      const s = await checkSlug(slug);
      if (s.error) return res.status(409).json({ message: s.error });

      const t = checkText(req.body[textField]);
      if (t.error) return res.status(400).json({ message: t.error });
      const so = checkSort(req.body.sortOrder);
      if (so.error) return res.status(400).json({ message: so.error });
      const img = checkImageUrl(req.body.imageUrl);
      if (img.error) return res.status(400).json({ message: img.error });

      const item = await Model.create({
        name: n.name,
        slug,
        [textField]: t.value ?? null,
        image: req.imageUrl || img.url || null,
        sortOrder: so.value ?? 0,
      });
      res.status(201).json(item);
    } catch (err) { next(err); }
  };

  /* ── PUT ── */
  const update = async (req, res, next) => {
    try {
      const item = await Model.findByPk(req.params.id);
      if (!item) return res.status(404).json({ message: `${Label} not found` });
      const updates = {};

      if (req.body.name !== undefined) {
        const n = await checkName(req.body.name, item.id);
        if (n.error) return res.status(n.status || 400).json({ message: n.error });
        updates.name = n.name;
        // Keep the existing web address so links keep working, unless asked
        if (truthy(req.body.changeSlug)) {
          const slug = slugify(n.name);
          const s = await checkSlug(slug, item.id);
          if (s.error) return res.status(409).json({ message: s.error });
          updates.slug = slug;
        }
      }

      const t = checkText(req.body[textField]);
      if (t.error) return res.status(400).json({ message: t.error });
      if (req.body[textField] !== undefined) updates[textField] = t.value;

      const so = checkSort(req.body.sortOrder);
      if (so.error) return res.status(400).json({ message: so.error });
      if (so.value !== undefined) updates.sortOrder = so.value;

      const img = checkImageUrl(req.body.imageUrl);
      if (img.error) return res.status(400).json({ message: img.error });
      const newImage = req.imageUrl || img.url;
      if (newImage) updates.image = newImage;
      else if (truthy(req.body.removeImage)) updates.image = null; // file stays on disk

      await item.update(updates);
      res.json(item);
    } catch (err) { next(err); }
  };

  /* ── DELETE ?moveTo=<id> ──
     Never deletes products. Runs in one transaction with the row locked, so a
     product saved into this category meanwhile cannot slip through. */
  const remove = async (req, res, next) => {
    try {
      const moveTo = (req.query.moveTo || req.body?.moveTo || '').toString().trim() || null;

      const result = await sequelize.transaction(async (transaction) => {
        const item = await Model.findByPk(req.params.id, { transaction, lock: transaction.LOCK.UPDATE });
        if (!item) return { status: 404, body: { message: `${Label} not found` } };

        let moved = 0, unlinked = 0, rowsMoved = 0, target = null;
        if (moveTo) {
          if (moveTo === item.id) return { status: 400, body: { message: `Choose a different ${kind} to move the products to.` } };
          target = await Model.findByPk(moveTo, { transaction, lock: transaction.LOCK.UPDATE });
          if (!target) return { status: 400, body: { message: `The ${kind} to move the products to no longer exists.` } };
          [moved]     = await Product.update({ [fk]: target.id }, { where: { [fk]: item.id }, transaction });
          [rowsMoved] = await HomepageSection.update({ [fk]: target.id }, { where: { [fk]: item.id }, transaction });
        }

        const remaining = await Product.count({ where: { [fk]: item.id }, transaction });
        if (remaining > 0) {
          if (productsNeedOne) {
            const byStatus = await Product.count({ where: { [fk]: item.id }, group: ['status'], transaction });
            return {
              status: 409,
              body: {
                code: 'HAS_PRODUCTS',
                count: remaining,
                byStatus,
                message: `${remaining} product${remaining === 1 ? '' : 's'} still use${remaining === 1 ? 's' : ''} "${item.name}". `
                  + `Move them to another ${kind} first — nothing was deleted.`,
              },
            };
          }
          // Collections are optional on products: keep the products, just unlink them
          [unlinked] = await Product.update({ [fk]: null }, { where: { [fk]: item.id }, transaction });
        }

        // Homepage rows that pointed here simply stop showing products (same as the FK rule)
        await HomepageSection.update({ [fk]: null }, { where: { [fk]: item.id }, transaction });
        await item.destroy({ transaction });

        const parts = [`Deleted "${item.name}".`];
        if (moved)    parts.push(`${moved} product${moved === 1 ? '' : 's'} moved to "${target.name}".`);
        if (unlinked) parts.push(`${unlinked} product${unlinked === 1 ? '' : 's'} kept in the shop without a ${kind}.`);
        return { status: 200, body: { message: parts.join(' '), moved, unlinked, homepageRowsMoved: rowsMoved } };
      });

      res.status(result.status).json(result.body);
    } catch (err) { next(err); }
  };

  return { adminGetAll, create, update, remove };
};
