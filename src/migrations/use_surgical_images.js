/**
 * One-time data update — use only surgical-instrument images.
 *
 * Points every image in the database at the self-hosted surgical image library
 * (/uploads/library/*.webp, shipped with the frontend in public/uploads/library):
 *   • page_contents  image values      → a fixed image per page slot (matches the frontend defaults)
 *   • categories / collections images  → an image that fits the name
 *   • product_images                   → images that fit the product type (scissors, forceps, scalpels, …)
 *
 * Replaced: stock-photo links (Unsplash etc.) and uploads outside /uploads/library/.
 * When this was written, every such upload had been reviewed and none showed a surgical
 * instrument (people, food, adverts, gadgets, test files). Images already in the
 * library are left alone, so running it again changes nothing.
 *
 * Dry run (default) prints the plan; --apply writes it in one transaction.
 *   node src/migrations/use_surgical_images.js           # preview
 *   node src/migrations/use_surgical_images.js --apply   # write
 */
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const { Sequelize } = require('sequelize');

const APPLY = process.argv.includes('--apply');
const seq = new Sequelize(process.env.DB_NAME, process.env.DB_USER, process.env.DB_PASS, {
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT) || 3306,
  dialect: 'mysql',
  logging: false,
});

const LIB = (name) => `/uploads/library/${name}.webp`;
const isLibrary = (v) => typeof v === 'string' && v.includes('/uploads/library/');
const isImageRef = (v) => typeof v === 'string' && (/^https?:\/\/\S+/i.test(v) || v.startsWith('/uploads/'));
const needsReplacing = (v) => isImageRef(v) && !isLibrary(v);

/* Page slots — kept in step with the defaults in the frontend components. */
const PAGE_SLOTS = {
  'home.hero.image':                    'instrument-tray-gauze',
  'global.megaMenu.featuredImage':      'forceps-handover-gloves',
  'home.craftStory.image':              'instrument-tray-blue',
  'home.craftStory.floatImage':         'scissors-single-grey',
  'home.process.step01_image':          'scissors-pile-steel',
  'home.process.step02_image':          'probes-steel-grey',
  'home.process.step03_image':          'instrument-tray-white',
  'home.gallery_1.image':               'needle-holders-drape',
  'home.gallery_2.image':               'forceps-bowl-drape',
  'home.gallery_3.image':               'scissors-on-drape',
  'home.gallery_4.image':               'scalpel-handle-white',
  'about.hero.image':                   'instruments-soak-basin',
  'about.pillar_1.image':               'scalpel-blade-wood',
  'about.pillar_2.image':               'forceps-tray-gauze',
  'about.pillar_3.image':               'instrument-tray-box',
  'craftsmanship.hero.image':           'instruments-rack-dark',
  'craftsmanship.workshop.image':       'instruments-sterilizer-bench',
  'contact.hero.image':                 'forceps-theatre-blue',
  'contact.info.mapImage':              'instrument-set-case',
  'shop.hero.image':                    'forceps-sterile-packs',
  'shop.collections_hero.image':        'instrument-tray-green',
  'faq.hero.image':                     'scissors-sterile-pack',
};
const PAGE_FALLBACK = ['instrument-tray-blue', 'forceps-on-drape', 'scissors-pile-soft', 'instrument-tray-vertical'];

/* Product-type pools: the first pattern that matches the name (or category) wins. */
const POOLS = [
  [/scissor|shear/i,                    ['scissors-single-grey', 'scissors-on-drape', 'scissors-sterile-pack', 'scissors-pile-steel', 'scissors-tray-row', 'scissors-pile-soft']],
  [/needle holder/i,                    ['needle-holders-drape', 'instrument-tray-vertical', 'forceps-on-drape']],
  [/forcep|clamp|hemostat|haemostat/i,  ['forceps-on-drape', 'forceps-tray-gauze', 'forceps-bowl-drape', 'forceps-handover-gloves', 'forceps-sterile-packs', 'forceps-theatre-blue']],
  [/scalpel|blade|dermatome|knife/i,    ['scalpel-handle-white', 'scalpel-blade-wood', 'scalpel-gloved-hand', 'scalpel-held-coat', 'scalpel-blade-dark']],
  [/retractor|rongeur|orthop/i,         ['instrument-tray-blue', 'instrument-tray-gauze', 'instrument-tray-box', 'instrument-set-case']],
  [/micro/i,                            ['forceps-bowl-drape', 'dental-instruments-white', 'mirror-probe-gloved']],
  [/diagnos|stethoscope|penlight|hammer|tuning fork|laryngoscope|probe|mirror/i,
                                        ['probes-steel-grey', 'dental-instruments-white', 'mirror-probe-gloved', 'instrument-tray-white']],
];
const GENERAL = ['instrument-tray-gauze', 'instrument-set-case', 'instrument-tray-green', 'instruments-sterilizer-bench', 'instrument-tray-white', 'instruments-rack-dark'];
const poolFor = (...names) => {
  for (const n of names) for (const [re, pool] of POOLS) if (re.test(n || '')) return pool;
  return GENERAL;
};
const hash = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

const CATEGORY = [
  [/scissor/i, 'scissors-pile-steel'], [/forcep|clamp/i, 'forceps-on-drape'], [/retractor/i, 'instrument-tray-blue'],
  [/scalpel|blade/i, 'scalpel-handle-white'], [/needle/i, 'needle-holders-drape'], [/diagnos/i, 'probes-steel-grey'],
];
const COLLECTION = [
  [/general/i, 'instrument-tray-gauze'], [/ortho/i, 'instrument-tray-box'], [/micro/i, 'forceps-bowl-drape'],
];
const byName = (rules, name, fallback) => (rules.find(([re]) => re.test(name || '')) || [null, fallback])[1];

async function run() {
  await seq.authenticate();
  console.log(`✔ Connected to ${process.env.DB_NAME} — ${APPLY ? 'APPLYING' : 'dry run (add --apply to write)'}\n`);
  const t = await seq.transaction();
  const plan = [];
  try {
    const q = (sql, replacements) => seq.query(sql, { replacements, transaction: t }).then(([r]) => r);

    // 1. Page content images
    const pages = await q("SELECT id, page, section, `key`, value FROM page_contents WHERE type = 'image' OR value LIKE '%unsplash%' OR value LIKE '/uploads/%'");
    let fb = 0;
    for (const r of pages) {
      if (!needsReplacing(r.value)) continue;
      const slot = `${r.page}.${r.section}.${r.key}`;
      const name = PAGE_SLOTS[slot] || PAGE_FALLBACK[fb++ % PAGE_FALLBACK.length];
      plan.push(['page_contents', slot, r.value, LIB(name)]);
      await q('UPDATE page_contents SET value = :v WHERE id = :id', { v: LIB(name), id: r.id });
    }

    // 2. Categories and collections
    for (const [table, rules, fallback] of [['categories', CATEGORY, 'instrument-set-case'], ['collections', COLLECTION, 'instrument-tray-green']]) {
      const rows = await q(`SELECT id, name, image FROM ${table}`);
      for (const r of rows) {
        if (!needsReplacing(r.image)) continue;
        const name = byName(rules, r.name, fallback);
        plan.push([table, r.name, r.image, LIB(name)]);
        await q(`UPDATE ${table} SET image = :v WHERE id = :id`, { v: LIB(name), id: r.id });
      }
    }

    // 3. Product images — by product type, different images within one product
    const imgs = await q(`
      SELECT i.id, i.url, i.productId, p.name, c.name AS category
      FROM product_images i JOIN products p ON p.id = i.productId LEFT JOIN categories c ON c.id = p.categoryId
      ORDER BY i.productId, i.sortOrder, i.createdAt`);
    const used = {};
    for (const r of imgs) {
      if (!needsReplacing(r.url)) { (used[r.productId] ||= new Set()).add(r.url); continue; }
      const pool = poolFor(r.name, r.category);
      const taken = (used[r.productId] ||= new Set());
      const start = hash(r.productId) % pool.length;
      let pick = pool[start];
      for (let k = 0; k < pool.length; k++) {
        const cand = pool[(start + taken.size + k) % pool.length];
        if (!taken.has(LIB(cand))) { pick = cand; break; }
      }
      taken.add(LIB(pick));
      plan.push(['product_images', r.name, r.url, LIB(pick)]);
      await q('UPDATE product_images SET url = :v WHERE id = :id', { v: LIB(pick), id: r.id });
    }

    // 4. Report anything image-like left in homepage section configs (not changed automatically)
    const cfg = await q("SELECT sectionKey, config FROM homepage_sections WHERE config LIKE '%unsplash%' OR config LIKE '%/uploads/%'");
    for (const r of cfg) if (!isLibrary(r.config)) console.log(`  NOTE  homepage_sections.${r.sectionKey} config mentions an image — check it by hand`);

    const short = (v) => String(v).replace(/^https:\/\/images\.unsplash\.com\/([^?]+).*/, 'unsplash:$1');
    for (const [table, what, from, to] of plan) console.log(`  ${table.padEnd(15)} ${String(what).slice(0, 42).padEnd(42)} ${short(from).slice(0, 52).padEnd(52)} → ${to.replace('/uploads/library/', '')}`);
    console.log(`\n${plan.length} image references ${APPLY ? 'updated' : 'would be updated'}`);

    if (APPLY) await t.commit(); else await t.rollback();
  } catch (err) {
    await t.rollback();
    throw err;
  }
}

run()
  .catch((err) => { console.error('✖ Failed:', err.message); process.exitCode = 1; })
  .finally(() => seq.close());
