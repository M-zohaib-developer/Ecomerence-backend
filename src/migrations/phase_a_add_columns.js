/**
 * Phase A — Safe schema migration
 * Adds 5 nullable columns:
 *   products:  sku, metaTitle, metaDescription
 *   orders:    trackingNumber, trackingCarrier
 *
 * Safe to run multiple times — skips columns that already exist.
 * Reversal: src/migrations/phase_a_rollback.js
 *
 * Run: node src/migrations/phase_a_add_columns.js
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

/** Returns true when a column already exists in the given table */
async function columnExists(table, column) {
  const [rows] = await seq.query(
    `SELECT 1 FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = :db AND TABLE_NAME = :table AND COLUMN_NAME = :column`,
    { replacements: { db: process.env.DB_NAME, table, column } }
  );
  return rows.length > 0;
}

const COLUMNS = [
  // [ table, column, ddl ]
  ['products', 'sku',              'ALTER TABLE products ADD COLUMN sku VARCHAR(100) NULL DEFAULT NULL AFTER care'],
  ['products', 'metaTitle',        'ALTER TABLE products ADD COLUMN metaTitle VARCHAR(200) NULL DEFAULT NULL AFTER sku'],
  ['products', 'metaDescription',  'ALTER TABLE products ADD COLUMN metaDescription VARCHAR(400) NULL DEFAULT NULL AFTER metaTitle'],
  ['orders',   'trackingNumber',   'ALTER TABLE orders ADD COLUMN trackingNumber VARCHAR(100) NULL DEFAULT NULL AFTER notes'],
  ['orders',   'trackingCarrier',  'ALTER TABLE orders ADD COLUMN trackingCarrier VARCHAR(80) NULL DEFAULT NULL AFTER trackingNumber'],
];

async function up() {
  await seq.authenticate();
  console.log('✔ Connected to', process.env.DB_NAME);

  let added = 0;
  let skipped = 0;

  for (const [table, column, ddl] of COLUMNS) {
    if (await columnExists(table, column)) {
      console.log(`  SKIP   ${table}.${column} — already exists`);
      skipped++;
    } else {
      await seq.query(ddl);
      console.log(`  ADDED  ${table}.${column}`);
      added++;
    }
  }

  console.log(`\n✔ Migration complete — ${added} added, ${skipped} skipped`);
}

up()
  .then(() => seq.close())
  .catch((err) => {
    console.error('✖ Migration failed:', err.message);
    seq.close();
    process.exit(1);
  });
