/**
 * Data-only update (no schema change) — make every page text editable in
 * Admin → Website Content.
 *
 * The pages below already read these fields, but no row existed, so the admin
 * could not edit them and the built-in text was shown. Each row is created with
 * exactly that built-in text/image, so nothing on the site changes visually.
 *
 * INSERT IGNORE + the existing UNIQUE (page, section, key) index: rows that
 * already exist are never touched; running it again changes nothing.
 *
 *   node src/migrations/add_missing_content_fields.js           # print the SQL (dry run)
 *   node src/migrations/add_missing_content_fields.js --apply   # run it, in one transaction
 */
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const { Sequelize, QueryTypes } = require('sequelize');

const APPLY = process.argv.includes('--apply');

/* page, section, key, type, value (= current code default), sortOrder */
const FIELDS = [
  ['home',          'hero',             'videoSrc', 'text',  '',                                               17],
  ['about',         'hero',             'image',    'image', '/uploads/library/instruments-soak-basin.webp',   4],
  ['about',         'hero',             'cta',      'text',  'Our Story',                                      5],
  ['contact',       'hero',             'image',    'image', '/uploads/library/forceps-theatre-blue.webp',     4],
  ['contact',       'hero',             'cta',      'text',  'Get in Touch',                                   5],
  ['contact',       'info',             'mapLabel', 'text',  'Sialkot, Pakistan',                              5],
  ['craftsmanship', 'hero',             'image',    'image', '/uploads/library/instruments-rack-dark.webp',    4],
  ['craftsmanship', 'hero',             'cta',      'text',  'See the Process',                                5],
  ['faq',           'hero',             'image',    'image', '/uploads/library/scissors-sterile-pack.webp',    4],
  ['faq',           'hero',             'cta',      'text',  'Browse Questions',                               5],
  ['shop',          'collections_hero', 'image',    'image', '/uploads/library/instrument-set-case.webp',      10],
  ['shop',          'collections_hero', 'eyebrow',  'text',  'Collections',                                    11],
  ['shop',          'collections_hero', 'title',    'text',  'Three sets<br class="hidden sm:block" /> of precision.', 12],
  ['shop',          'collections_hero', 'subtitle', 'text',  'Each collection is curated for a specific surgical discipline. These are ours.', 13],
  ['shop',          'collections_hero', 'cta',      'text',  'Explore Collections',                            14],
];

const q = (v) => (typeof v === 'number' ? String(v) : `'${String(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`);
const SQL =
  'INSERT IGNORE INTO page_contents (id, page, section, `key`, value, type, sortOrder, createdAt, updatedAt) VALUES\n' +
  FIELDS.map(([p, s, k, t, v, o]) => `  (UUID(), ${q(p)}, ${q(s)}, ${q(k)}, ${q(v)}, ${q(t)}, ${o}, NOW(), NOW())`).join(',\n') + ';';

async function main() {
  console.log(SQL, '\n');
  if (!APPLY) { console.log('Dry run — nothing written. Re-run with --apply to write.'); return; }

  const seq = new Sequelize(process.env.DB_NAME, process.env.DB_USER, process.env.DB_PASS, {
    host: process.env.DB_HOST, port: parseInt(process.env.DB_PORT) || 3306, dialect: 'mysql', logging: false,
  });
  const t = await seq.transaction();
  try {
    const count = async () => (await seq.query('SELECT COUNT(*) n FROM page_contents', { type: QueryTypes.SELECT, transaction: t }))[0].n;
    const before = await count();
    await seq.query(SQL, { transaction: t });
    const after = await count();
    await t.commit();
    console.log(`✔ Applied: ${after - before} row(s) added, ${FIELDS.length - (after - before)} already existed (left unchanged).`);
  } catch (err) {
    await t.rollback();
    console.error('✖', err.message);
    process.exitCode = 1;
  } finally {
    await seq.close();
  }
}

main();
