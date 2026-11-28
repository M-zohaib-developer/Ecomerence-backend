/**
 * Sequelize — MySQL connection (singleton)
 * dotenv is loaded once here; server.js also calls it but that is harmless.
 */
const { Sequelize } = require('sequelize');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const sequelize = new Sequelize(
  process.env.DB_NAME,
  process.env.DB_USER,
  process.env.DB_PASS,
  {
    host:    process.env.DB_HOST || '127.0.0.1',
    port:    Number(process.env.DB_PORT) || 3306,
    dialect: 'mysql',
    logging: false,
    dialectOptions: {
      // Needed when connecting via 127.0.0.1 with mysql_native_password
      connectTimeout: 20000,
    },
    define: {
      timestamps:     true,
      underscored:    false,
      freezeTableName: true,
    },
    pool: {
      max:     10,
      min:     0,
      acquire: 30000,
      idle:    10000,
    },
  }
);

module.exports = sequelize;
