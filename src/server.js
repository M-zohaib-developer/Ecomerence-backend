/**
 * SurgiPro — Express API Server
 * Node.js + Express + Sequelize + MySQL
 */
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const express  = require('express');
const cors     = require('cors');
const { sequelize } = require('./models');

const app = express();

/* ── CORS ── */
app.use(cors({
  origin: [
    process.env.FRONTEND_URL || 'http://localhost:5173',
    'http://localhost:5173',
    'http://localhost:3000',
  ],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-device-id'],
}));

/* ── Body parsers ── */
app.use(express.json({ limit: '20mb' }));
app.use(express.urlencoded({ extended: true, limit: '20mb' }));

/* ── Static: serve uploaded images ── */
const { UPLOAD_DIR } = require('./middleware/upload');
app.use('/uploads', express.static(UPLOAD_DIR));

/* ── Health check ── */
app.get('/api/health', (_req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));

/* ── Routes ── */
app.use('/api/auth',        require('./routes/auth'));
app.use('/api/products',    require('./routes/products'));
app.use('/api/categories',  require('./routes/categories'));
app.use('/api/collections', require('./routes/collections'));
app.use('/api/cart',        require('./routes/cart'));
app.use('/api/wishlist',    require('./routes/wishlist'));
app.use('/api/orders',      require('./routes/orders'));
app.use('/api/newsletter',  require('./routes/newsletter'));
app.use('/api/contact',     require('./routes/contact'));
app.use('/api/content',     require('./routes/content'));
app.use('/api/admin',       require('./routes/admin'));

/* ── 404 ── */
app.use((_req, res) => res.status(404).json({ message: 'Route not found' }));

/* ── Global error handler ── */
app.use(require('./middleware/errorHandler'));

/* ── Start ── */
const PORT = Number(process.env.PORT) || 4000;

(async () => {
  try {
    await sequelize.authenticate();
    console.log('✔ MySQL connected');

    // Sync all models — alter:true is safe for development (won't drop data)
    await sequelize.sync({ alter: true });
    console.log('✔ Database synced');

    app.listen(PORT, () => {
      console.log(`🚀 SurgiPro API running on http://localhost:${PORT}`);
      console.log(`📁 Uploads served from http://localhost:${PORT}/uploads`);
    });
  } catch (err) {
    console.error('✖ Startup failed:', err.message);
    process.exit(1);
  }
})();
