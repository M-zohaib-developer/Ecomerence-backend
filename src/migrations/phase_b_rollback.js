/**
 * Phase B rollback — removes order_status_events and orders.deletedAt.
 * WARNING: archived orders become visible again and the status timeline is lost.
 *
 * Run: node src/migrations/phase_b_rollback.js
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
  await seq.query('DROP TABLE IF EXISTS order_status_events');
  console.log('  DROPPED order_status_events');
  const [rows] = await seq.query(
    `SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = :db AND TABLE_NAME = 'orders' AND COLUMN_NAME = 'deletedAt'`,
    { replacements: { db: process.env.DB_NAME } }
  );
  if (rows.length) {
    await seq.query('ALTER TABLE orders DROP COLUMN deletedAt');
    console.log('  DROPPED orders.deletedAt');
  }
  console.log('\n✔ Phase B rollback complete');
}

down()
  .catch((err) => { console.error('✖ Rollback failed:', err.message); process.exitCode = 1; })
  .finally(() => seq.close());
