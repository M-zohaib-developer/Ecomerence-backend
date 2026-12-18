/**
 * Phase C — Checkout options
 *   orders: apartment, shippingMethod, paymentMethod, paymentStatus, billingAddress
 *
 * Existing orders get shippingMethod 'standard', paymentMethod 'cod',
 * paymentStatus 'unpaid' and no separate billing address (= same as shipping).
 *
 * Safe to run multiple times — skips columns that already exist.
 * Reversal: src/migrations/phase_c_rollback.js
 *
 * Run: node src/migrations/phase_c_checkout.js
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

const COLUMNS = [
  ['apartment',      "ALTER TABLE orders ADD COLUMN apartment VARCHAR(200) NULL DEFAULT NULL AFTER address"],
  ['shippingMethod', "ALTER TABLE orders ADD COLUMN shippingMethod VARCHAR(40) NOT NULL DEFAULT 'standard' AFTER shipping"],
  ['paymentMethod',  "ALTER TABLE orders ADD COLUMN paymentMethod VARCHAR(30) NOT NULL DEFAULT 'cod' AFTER currency"],
  ['paymentStatus',  "ALTER TABLE orders ADD COLUMN paymentStatus ENUM('unpaid','paid','refunded') NOT NULL DEFAULT 'unpaid' AFTER paymentMethod"],
  ['billingAddress', "ALTER TABLE orders ADD COLUMN billingAddress TEXT NULL DEFAULT NULL AFTER paymentStatus"],
];

async function up() {
  await seq.authenticate();
  console.log('✔ Connected to', process.env.DB_NAME);
  let added = 0;
  for (const [column, ddl] of COLUMNS) {
    const [rows] = await seq.query(
      `SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = :db AND TABLE_NAME = 'orders' AND COLUMN_NAME = :column`,
      { replacements: { db: process.env.DB_NAME, column } }
    );
    if (rows.length) { console.log(`  SKIP   orders.${column} — already exists`); continue; }
    await seq.query(ddl);
    console.log(`  ADDED  orders.${column}`);
    added++;
  }
  console.log(`\n✔ Phase C migration complete — ${added} added`);
}

up()
  .catch((err) => { console.error('✖ Migration failed:', err.message); process.exitCode = 1; })
  .finally(() => seq.close());
