/**
 * Catalogue refresh: premium imagery, demo availability, collection links.
 *
 * Everything here is data the admin can edit afterwards (Products, Categories,
 * Collections, Website Content, Homepage Layout). Nothing is deleted.
 *
 *   1. Product galleries: each product gets up to 3 images that fit its type
 *      (a curated set for known products, otherwise a pool chosen by name/category).
 *      Existing image rows are re-pointed; missing ones are added.
 *      A product that has an admin-uploaded image (/uploads/… outside /uploads/library/)
 *      is left alone.
 *   2. Category, collection and page images that are better served by a newer
 *      library photo. Only library images and external stock links are replaced.
 *   3. Featured Surgical Collections cards (homepage_sections config): cards for a real
 *      collection now open the shop filtered to that collection.
 *   4. Demo availability: DEMO_SOLD_OUT products get stock 0 (shown as "Sold Out",
 *      cannot be added to the cart). Restock in Admin → Products.
 *   5. With --draft-copies: active products named "… (Copy)" (made with the admin
 *      "Duplicate" button, which normally creates drafts) are set to draft.
 *
 * Usage (from Ecomerence-backend/):
 *   node src/migrations/premium_catalog_refresh.js                    # dry run: prints the plan
 *   node src/migrations/premium_catalog_refresh.js --apply            # write, in one transaction
 *   node src/migrations/premium_catalog_refresh.js --apply --draft-copies
 *   node src/migrations/premium_catalog_refresh.js --rollback <backup.json>
 *
 * --apply writes a backup of every changed value to src/migrations/backups/ first.
 */
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const { Sequelize } = require('sequelize');
const { v4: uuid } = require('uuid');

const APPLY = process.argv.includes('--apply');
const DRAFT_COPIES = process.argv.includes('--draft-copies');
const ROLLBACK = process.argv.includes('--rollback') ? process.argv[process.argv.indexOf('--rollback') + 1] : null;

const seq = new Sequelize(process.env.DB_NAME, process.env.DB_USER, process.env.DB_PASS, {
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT) || 3306,
  dialect: 'mysql',
  logging: false,
});

const LIB = (name) => `/uploads/library/${name}.webp`;
const isLibrary = (v) => typeof v === 'string' && v.includes('/uploads/library/');
const isExternal = (v) => typeof v === 'string' && /^https?:\/\//i.test(v);
const replaceable = (v) => !v || isLibrary(v) || isExternal(v);   // never an admin upload
const isAdminUpload = (v) => typeof v === 'string' && v.startsWith('/uploads/') && !isLibrary(v);

/* ── Demo availability ── */
const DEMO_SOLD_OUT = ['castroviejo-needle-holder-curved', 'bone-rongeur-double-action'];

/* ── Curated galleries for the catalogue's known products (first = card image) ── */
const CURATED = {
  'mayo-dissecting-scissors-straight':  ['scissors-single-grey', 'scissors-linen-basin', 'scissors-pile-steel'],
  'metzenbaum-scissors-curved-18-cm':   ['scissors-on-drape', 'scissors-sterile-pack', 'scissors-pile-soft'],
  'kelly-hemostatic-forceps-curved':    ['forceps-handover-gloves', 'forceps-on-drape', 'forceps-sterile-drawer'],
  'adson-tissue-forceps-12-teeth':      ['forceps-tray-gauze', 'serrated-jaw-macro', 'forceps-bowl-drape'],
  'adson-tissue-forceps-1x2':           ['forceps-tray-gauze', 'serrated-jaw-macro', 'forceps-bowl-drape'],
  'weitlaner-self-retaining-retractor': ['instrument-tray-blue', 'hook-instrument-black', 'serrated-jaw-macro'],
  'army-navy-retractor-double-ended':   ['hook-instrument-black', 'instrument-tray-blue', 'instrument-tray-gauze'],
  'bone-rongeur-double-action':         ['serrated-jaw-macro', 'instrument-tray-blue', 'instruments-rack-dark'],
  'scalpel-handle-3-with-blade-10':     ['scalpel-handle-white', 'scalpel-blade-wood', 'scalpel-gloved-hand'],
  'mayo-hegar-needle-holder-18-cm':     ['needle-holders-drape', 'forceps-tray-gauze', 'instrument-tray-vertical'],
  'castroviejo-needle-holder-curved':   ['surgical-loupes-white', 'forceps-bowl-drape', 'needle-holders-drape'],
  'stethoscope-dual-head-professional': ['stethoscope-blue-flat', 'stethoscope-mono', 'stethoscope-blue-coil'],
  'diagnostic-penlight-led':            ['probes-dark-macro', 'mirror-probe-gloved', 'dental-instruments-white'],
};

/* ── Pools by product type: the first pattern that matches the name, then the category, wins ── */
const POOLS = [
  [/stethoscope/i,                         ['stethoscope-blue-flat', 'stethoscope-blue-coil', 'stethoscope-white-burgundy', 'stethoscope-mono']],
  [/scissor|shear/i,                       ['scissors-single-grey', 'scissors-on-drape', 'scissors-linen-basin', 'scissors-sterile-pack', 'scissors-pile-steel', 'scissors-pile-soft']],
  [/castroviejo|micro/i,                   ['surgical-loupes-white', 'forceps-bowl-drape', 'needle-holders-drape', 'mirror-probe-gloved']],
  [/needle holder/i,                       ['needle-holders-drape', 'forceps-tray-gauze', 'instrument-tray-vertical', 'forceps-sterile-drawer']],
  [/rongeur|orthop|bone/i,                 ['serrated-jaw-macro', 'instrument-tray-blue', 'instruments-rack-dark']],
  [/retractor/i,                           ['hook-instrument-black', 'instrument-tray-blue', 'instrument-tray-gauze', 'serrated-jaw-macro']],
  [/forcep|clamp|hemostat|haemostat/i,     ['forceps-on-drape', 'forceps-tray-gauze', 'forceps-handover-gloves', 'forceps-sterile-drawer', 'forceps-bowl-drape', 'serrated-jaw-macro']],
  [/scalpel|blade|dermatome|knife/i,       ['scalpel-handle-white', 'scalpel-blade-wood', 'scalpel-gloved-hand', 'scalpel-held-coat', 'scalpel-blade-dark']],
  [/diagnos|penlight|hammer|tuning fork|laryngoscope|probe|mirror/i,
                                           ['probes-dark-macro', 'mirror-probe-gloved', 'stethoscope-mono', 'diagnostic-bp-gauge']],
];
const GENERAL = ['instrument-tray-gauze', 'instrument-tray-blue', 'forceps-on-drape', 'instrument-tray-white', 'instruments-rack-dark'];
const poolFor = (...names) => {
  for (const n of names) for (const [re, pool] of POOLS) if (re.test(n || '')) return pool;
  return GENERAL;
};
const hash = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const GALLERY_SIZE = 3;

/* ── Category / collection images (by name) ── */
const CATEGORY = [[/diagnos/i, 'stethoscope-blue-flat']];
const COLLECTION = [[/ortho/i, 'serrated-jaw-macro'], [/micro/i, 'surgical-loupes-white']];
const byName = (rules, name) => (rules.find(([re]) => re.test(name || '')) || [])[1];

/* ── Page images: slot → new image (only where a stronger photo now exists) ── */
const PAGE_SLOTS = {
  'about.hero.image':             'theatre-modern',
  'about.pillar_3.image':         'gloves-donning',
  'contact.hero.image':           'theatre-white',
  'contact.info.mapImage':        'theatre-teal',
  'craftsmanship.workshop.image': 'serrated-jaw-macro',
  'shop.collections_hero.image':  'theatre-teal',
};
/* Previous defaults these slots may still hold; a slot holding anything else was chosen by an admin and is kept. */
const PAGE_OLD = {
  'about.hero.image':             ['instruments-soak-basin'],
  'about.pillar_3.image':         ['instrument-tray-box'],
  'contact.hero.image':           ['forceps-theatre-blue'],
  'contact.info.mapImage':        ['instrument-set-case'],
  'craftsmanship.workshop.image': ['instruments-sterilizer-bench'],
  'shop.collections_hero.image':  ['instrument-set-case', 'instrument-tray-green'],
};

/* ── Featured Surgical Collections cards → collection filters ── */
const CARD_RULES = [
  [/general/i, /general/i, null],
  [/micro/i,   /micro/i,   'surgical-loupes-white'],
  [/ortho/i,   /ortho/i,   'serrated-jaw-macro'],
];

async function rollback(file) {
  const backup = JSON.parse(fs.readFileSync(file, 'utf8'));
  await seq.authenticate();
  const t = await seq.transaction();
  try {
    const q = (sql, replacements) => seq.query(sql, { replacements, transaction: t });
    for (const r of backup.productImages.updated) await q('UPDATE product_images SET url = :url WHERE id = :id', r);
    for (const id of backup.productImages.inserted) await q('DELETE FROM product_images WHERE id = :id', { id });
    for (const r of backup.categories) await q('UPDATE categories SET image = :image WHERE id = :id', r);
    for (const r of backup.collections) await q('UPDATE collections SET image = :image WHERE id = :id', r);
    for (const r of backup.pageContents) await q('UPDATE page_contents SET value = :value WHERE id = :id', r);
    for (const r of backup.homepageSections) await q('UPDATE homepage_sections SET config = :config WHERE id = :id', r);
    for (const r of backup.stock) await q('UPDATE products SET stock = :stock WHERE id = :id', r);
    for (const r of backup.status) await q('UPDATE products SET status = :status WHERE id = :id', r);
    await t.commit();
    console.log(`✔ Rolled back from ${file}`);
  } catch (err) { await t.rollback(); throw err; }
}

async function run() {
  await seq.authenticate();
  const flags = [APPLY ? 'APPLYING' : 'dry run (add --apply to write)', DRAFT_COPIES && 'draft-copies'].filter(Boolean).join(', ');
  console.log(`✔ Connected to ${process.env.DB_NAME} — ${flags}\n`);

  const libDir = path.resolve(__dirname, '../../../Ecomerence-wood-project/public/uploads/library');
  const missing = new Set();
  const check = (name) => { if (fs.existsSync(libDir) && !fs.existsSync(path.join(libDir, `${name}.webp`))) missing.add(name); return LIB(name); };

  const backup = { createdAt: new Date().toISOString(), db: process.env.DB_NAME,
    productImages: { updated: [], inserted: [] }, categories: [], collections: [], pageContents: [], homepageSections: [], stock: [], status: [] };
  const log = [];
  const t = await seq.transaction();
  try {
    const q = (sql, replacements) => seq.query(sql, { replacements, transaction: t }).then(([r]) => r);

    /* 1. Product galleries */
    const products = await q(`
      SELECT p.id, p.slug, p.name, p.stock, p.status, c.name AS category
      FROM products p LEFT JOIN categories c ON c.id = p.categoryId ORDER BY p.sortOrder, p.createdAt`);
    const images = await q('SELECT id, productId, url, sortOrder FROM product_images ORDER BY productId, sortOrder, createdAt');
    const byProduct = {};
    for (const i of images) (byProduct[i.productId] ||= []).push(i);

    for (const p of products) {
      const rows = byProduct[p.id] || [];
      if (rows.some((r) => isAdminUpload(r.url))) { log.push(['skip', p.slug, 'has admin-uploaded images — kept']); continue; }
      const base = CURATED[p.slug] ? [...CURATED[p.slug]] : null;
      const pool = base || poolFor(p.name, p.category);
      const start = base ? 0 : hash(p.id) % pool.length;
      // GALLERY_SIZE images (fewer if the pool is smaller); products that already have more rows keep them all.
      const count = Math.max(rows.length, Math.min(GALLERY_SIZE, pool.length));
      const picks = Array.from({ length: count }, (_, k) => pool[(start + k) % pool.length]);
      for (let k = 0; k < picks.length; k++) {
        const url = check(picks[k]);
        const row = rows[k];
        if (row) {
          if (row.url === url) continue;
          backup.productImages.updated.push({ id: row.id, url: row.url });
          log.push(['image', p.slug, `${row.url.replace('/uploads/library/', '')} → ${picks[k]}`]);
          await q('UPDATE product_images SET url = :url WHERE id = :id', { url, id: row.id });
        } else {
          const id = uuid();
          backup.productImages.inserted.push(id);
          log.push(['image+', p.slug, `added ${picks[k]}`]);
          await q(`INSERT INTO product_images (id, productId, url, alt, isPrimary, sortOrder, createdAt, updatedAt)
                   VALUES (:id, :productId, :url, :alt, :isPrimary, :sortOrder, NOW(), NOW())`,
            { id, productId: p.id, url, alt: p.name, isPrimary: rows.length === 0 && k === 0, sortOrder: (rows.at(-1)?.sortOrder ?? -1) + 1 + (k - rows.length) });
        }
      }
    }

    /* 2. Categories, collections, page slots */
    for (const [table, rules, list] of [['categories', CATEGORY, backup.categories], ['collections', COLLECTION, backup.collections]]) {
      for (const r of await q(`SELECT id, name, image FROM ${table}`)) {
        const name = byName(rules, r.name);
        if (!name || !replaceable(r.image) || r.image === LIB(name)) continue;
        list.push({ id: r.id, image: r.image });
        log.push([table, r.name, `${r.image || '(none)'} → ${name}`]);
        await q(`UPDATE ${table} SET image = :v WHERE id = :id`, { v: check(name), id: r.id });
      }
    }
    for (const r of await q('SELECT id, page, section, `key`, value FROM page_contents')) {
      const slot = `${r.page}.${r.section}.${r.key}`;
      const name = PAGE_SLOTS[slot];
      if (!name || r.value === LIB(name)) continue;
      const wasDefault = !r.value || isExternal(r.value) || (PAGE_OLD[slot] || []).some((o) => r.value === LIB(o));
      if (!wasDefault) { log.push(['skip', slot, `admin-chosen image kept (${r.value})`]); continue; }
      backup.pageContents.push({ id: r.id, value: r.value });
      log.push(['page', slot, `${r.value} → ${name}`]);
      await q('UPDATE page_contents SET value = :v WHERE id = :id', { v: check(name), id: r.id });
    }

    /* 3. Featured Surgical Collections cards */
    const collections = await q('SELECT name, slug FROM collections');
    for (const s of await q("SELECT id, config FROM homepage_sections WHERE sectionKey = 'featured_collections'")) {
      let cfg; try { cfg = JSON.parse(s.config || '{}'); } catch { continue; }
      let changed = false;
      for (const card of cfg.cards || []) {
        const rule = CARD_RULES.find(([re]) => re.test(card.title || ''));
        if (!rule) continue;
        const col = collections.find((c) => rule[1].test(c.name));
        if (col && ['/collections', '/shop', ''].includes(card.link || '')) {
          log.push(['card', card.title, `${card.link || '(none)'} → /shop?collection=${col.slug}`]);
          card.link = `/shop?collection=${col.slug}`; changed = true;
        }
        if (rule[2] && replaceable(card.image) && card.image !== LIB(rule[2])) {
          log.push(['card', card.title, `${card.image} → ${rule[2]}`]);
          card.image = check(rule[2]); changed = true;
        }
      }
      if (cfg.viewAllLink === '/collections') { /* the collections page is the right target for "View All" */ }
      if (changed) {
        backup.homepageSections.push({ id: s.id, config: s.config });
        await q('UPDATE homepage_sections SET config = :c WHERE id = :id', { c: JSON.stringify(cfg), id: s.id });
      }
    }

    /* 4. Demo availability */
    for (const p of products.filter((x) => DEMO_SOLD_OUT.includes(x.slug))) {
      if (p.stock === 0) continue;
      backup.stock.push({ id: p.id, stock: p.stock });
      log.push(['sold-out', p.slug, `stock ${p.stock} → 0`]);
      await q('UPDATE products SET stock = 0 WHERE id = :id', { id: p.id });
    }

    /* 5. Accidental active duplicates */
    const copies = products.filter((p) => p.status === 'active' && /\(Copy\)\s*$/.test(p.name));
    for (const p of copies) {
      if (!DRAFT_COPIES) { log.push(['note', p.slug, 'active "(Copy)" product — run with --draft-copies to set it to draft']); continue; }
      backup.status.push({ id: p.id, status: p.status });
      log.push(['draft', p.slug, 'active → draft']);
      await q("UPDATE products SET status = 'draft' WHERE id = :id", { id: p.id });
    }

    /* Report */
    for (const [kind, what, detail] of log) console.log(`  ${kind.padEnd(11)} ${String(what).slice(0, 44).padEnd(44)} ${detail}`);
    const soldOut = await q("SELECT slug FROM products WHERE status = 'active' AND stock <= 0");
    console.log(`\nActive products that will show "Sold Out": ${soldOut.length}${soldOut.length ? ' — ' + soldOut.map((r) => r.slug).join(', ') : ''}`);
    if (missing.size) throw new Error(`Library images missing from ${libDir}: ${[...missing].join(', ')}`);

    if (APPLY) {
      const dir = path.join(__dirname, 'backups');
      fs.mkdirSync(dir, { recursive: true });
      const file = path.join(dir, `premium_catalog_refresh_${backup.createdAt.replace(/[:.]/g, '-')}.json`);
      fs.writeFileSync(file, JSON.stringify(backup, null, 2));
      await t.commit();
      console.log(`\n✔ Applied. Backup: ${file}\n  Undo with: node src/migrations/premium_catalog_refresh.js --rollback ${path.relative(process.cwd(), file)}`);
    } else {
      await t.rollback();
      console.log('\nDry run — nothing written.');
    }
  } catch (err) {
    await t.rollback();
    throw err;
  }
}

(ROLLBACK ? rollback(ROLLBACK) : run())
  .catch((err) => { console.error('✖', err.message); process.exitCode = 1; })
  .finally(() => seq.close());
