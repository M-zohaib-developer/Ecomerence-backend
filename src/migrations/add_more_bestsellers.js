/**
 * Fill the homepage "Bestselling Instruments" row: give the Bestseller badge to
 * a few more in-stock products. Only products that have NO badge are changed,
 * so a badge the admin chose (New, Sale, ...) is never overwritten.
 * Change it back any time in Admin → Products → Badge.
 *
 *   node src/migrations/add_more_bestsellers.js           # dry run
 *   node src/migrations/add_more_bestsellers.js --apply   # write
 */
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env'), quiet: true });
const { Sequelize } = require('sequelize');

const APPLY = process.argv.includes('--apply');
const SLUGS = [
  'mayo-hegar-needle-holder-18-cm',
  'army-navy-retractor-double-ended',
  'stethoscope-dual-head-professional',
];

const seq = new Sequelize(process.env.DB_NAME, process.env.DB_USER, process.env.DB_PASS, {
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT) || 3306,
  dialect: 'mysql',
  logging: false,
});

(async () => {
  const [rows] = await seq.query(
    "SELECT id, slug, name, badge, status FROM products WHERE slug IN (:slugs) AND status = 'active' AND (badge IS NULL OR badge = '')",
    { replacements: { slugs: SLUGS } },
  );
  console.log(`${APPLY ? 'Updating' : 'Would update'} ${rows.length} product(s):`);
  rows.forEach((r) => console.log(`  ${r.slug}  (${r.name})  badge: none -> Bestseller`));
  if (APPLY && rows.length) {
    await seq.query("UPDATE products SET badge = 'Bestseller' WHERE id IN (:ids)", {
      replacements: { ids: rows.map((r) => r.id) },
    });
    console.log('Done.');
  } else if (!APPLY) {
    console.log('Dry run. Add --apply to write.');
  }
  await seq.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
