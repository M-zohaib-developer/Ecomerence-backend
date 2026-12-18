/**
 * Phase B — Order history migration
 *   orders:               deletedAt (archive instead of hard delete)
 *   order_status_events:  new table, one row per status change
 *
 * Backfills a timeline for existing orders: "pending" at createdAt, plus the
 * current status at updatedAt when it is not "pending".
 *
 * Safe to run multiple times — skips what already exists.
 * Reversal: src/migrations/phase_b_rollback.js
 *
 * Run: node src/migrations/phase_b_order_history.js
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

async function exists(sql, replacements) {
  const [rows] = await seq.query(sql, { replacements: { db: process.env.DB_NAME, ...replacements } });
  return rows.length > 0;
}

async function up() {
  await seq.authenticate();
  console.log('✔ Connected to', process.env.DB_NAME);

  // 1. orders.deletedAt
  if (await exists(
    `SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = :db AND TABLE_NAME = 'orders' AND COLUMN_NAME = 'deletedAt'`
  )) {
    console.log('  SKIP   orders.deletedAt — already exists');
  } else {
    await seq.query('ALTER TABLE orders ADD COLUMN deletedAt DATETIME NULL DEFAULT NULL');
    console.log('  ADDED  orders.deletedAt');
  }

  // 2. order_status_events table
  const tableExisted = await exists(
    `SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = :db AND TABLE_NAME = 'order_status_events'`
  );
  if (tableExisted) {
    console.log('  SKIP   order_status_events — already exists');
  } else {
    // Match orders.id exactly (type + collation) so the foreign key is accepted.
    const [[col]] = await seq.query(
      `SELECT COLUMN_TYPE t, CHARACTER_SET_NAME cs, COLLATION_NAME co FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = :db AND TABLE_NAME = 'orders' AND COLUMN_NAME = 'id'`,
      { replacements: { db: process.env.DB_NAME } }
    );
    const idType = `${col.t}${col.cs ? ` CHARACTER SET ${col.cs} COLLATE ${col.co}` : ''}`;
    await seq.query(`
      CREATE TABLE order_status_events (
        id        ${idType} NOT NULL,
        orderId   ${idType} NOT NULL,
        status    ENUM('pending','confirmed','shipped','delivered','cancelled') NOT NULL,
        changedBy VARCHAR(255) NULL DEFAULT NULL,
        createdAt DATETIME(3) NOT NULL,
        PRIMARY KEY (id),
        KEY order_status_events_order (orderId, createdAt),
        CONSTRAINT order_status_events_order_fk FOREIGN KEY (orderId)
          REFERENCES orders (id) ON DELETE CASCADE ON UPDATE CASCADE
      )`);
    console.log('  ADDED  order_status_events');
  }

  // 2b. Millisecond timestamps (tables made by an earlier run used whole seconds)
  const [[prec]] = await seq.query(
    `SELECT DATETIME_PRECISION p FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = :db AND TABLE_NAME = 'order_status_events' AND COLUMN_NAME = 'createdAt'`,
    { replacements: { db: process.env.DB_NAME } }
  );
  if (Number(prec.p) < 3) {
    await seq.query('ALTER TABLE order_status_events MODIFY createdAt DATETIME(3) NOT NULL');
    console.log('  CHANGED order_status_events.createdAt → DATETIME(3)');
  }

  // 3. Backfill a timeline for orders that have none yet
  const countEvents = async () => (await seq.query('SELECT COUNT(*) n FROM order_status_events'))[0][0].n;
  const before = await countEvents();
  await seq.query(`
    INSERT INTO order_status_events (id, orderId, status, changedBy, createdAt)
    SELECT UUID(), o.id, 'pending', 'customer', o.createdAt FROM orders o
    WHERE NOT EXISTS (SELECT 1 FROM order_status_events e WHERE e.orderId = o.id)`);
  await seq.query(`
    INSERT INTO order_status_events (id, orderId, status, changedBy, createdAt)
    SELECT UUID(), o.id, o.status, NULL, o.updatedAt FROM orders o
    WHERE o.status <> 'pending'
      AND NOT EXISTS (SELECT 1 FROM order_status_events e WHERE e.orderId = o.id AND e.status = o.status)`);
  console.log(`  BACKFILL ${(await countEvents()) - before} timeline events added`);

  console.log('\n✔ Phase B migration complete');
}

up()
  .catch((err) => { console.error('✖ Migration failed:', err.message); process.exitCode = 1; })
  .finally(() => seq.close());
