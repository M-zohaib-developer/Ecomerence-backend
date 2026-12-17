/**
 * Phase A — Rollback migration
 * Removes the 5 columns added by phase_a_add_columns.js
 *
 * Run ONLY if you need to undo Phase A completely.
 * Run: node src/migrations/phase_a_rollback.js
 */
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const { Sequelize } = require('sequelize');

const seq = new Sequelize(process.env.DB_NAME, process.env.DB_USER, process.env.DB_PASS, {
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT) || 3306,
  dialect: 'mysql',
  logging: false,
});

async function columnExists(table, column) {
  const [rows] = await seq.query(
    `SELECT 1 FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = :db AND TABLE_NAME = :table AND COLUMN_NAME = :column`,
    { replacements: { db: process.env.DB_NAME, table, column } }
  );
  return rows.length > 0;
}

const COLUMNS = [
  ['products', 'sku',              'ALTER TABLE products DROP COLUMN sku'],
  ['products', 'metaTitle',        'ALTER TABLE products DROP COLUMN metaTitle'],
  ['products', 'metaDescription',  'ALTER TABLE products DROP COLUMN metaDescription'],
  ['orders',   'trackingNumber',   'ALTER TABLE orders DROP COLUMN trackingNumber'],
  ['orders',   'trackingCarrier',  'ALTER TABLE orders DROP COLUMN trackingCarrier'],
];

async function down() {
  await seq.authenticate();
  console.log('✔ Connected to', process.env.DB_NAME);

  let removed = 0;
  let skipped = 0;

  for (const [table, column, ddl] of COLUMNS) {
    if (!(await columnExists(table, column))) {
      console.log(`  SKIP   ${table}.${column} — does not exist`);
      skipped++;
    } else {
      await seq.query(ddl);
      console.log(`  DROPPED  ${table}.${column}`);
      removed++;
    }
  }

  console.log(`\n✔ Rollback complete — ${removed} dropped, ${skipped} skipped`);
}

down()
  .then(() => seq.close())
  .catch((err) => {
    console.error('✖ Rollback failed:', err.message);
    seq.close();
    process.exit(1);
  });
