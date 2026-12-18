/**
 * Phase C rollback — removes the checkout-option columns from orders.
 * WARNING: apartment, shipping/payment method, payment status and billing addresses are lost.
 *
 * Run: node src/migrations/phase_c_rollback.js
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

async function down() {
  await seq.authenticate();
  for (const column of ['billingAddress', 'paymentStatus', 'paymentMethod', 'shippingMethod', 'apartment']) {
    const [rows] = await seq.query(
      `SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = :db AND TABLE_NAME = 'orders' AND COLUMN_NAME = :column`,
      { replacements: { db: process.env.DB_NAME, column } }
    );
    if (!rows.length) continue;
    await seq.query(`ALTER TABLE orders DROP COLUMN ${column}`);
    console.log(`  DROPPED orders.${column}`);
  }
  console.log('\n✔ Phase C rollback complete');
}

down()
  .catch((err) => { console.error('✖ Rollback failed:', err.message); process.exitCode = 1; })
  .finally(() => seq.close());
