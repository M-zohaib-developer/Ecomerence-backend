/**
 * SurgiPro — Express API Server
 * Node.js + Express + Sequelize + MySQL
 */
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const express   = require('express');
const cors      = require('cors');
const helmet    = require('helmet');
const rateLimit = require('express-rate-limit');
const { sequelize } = require('./models');

const app = express();
const isProd = process.env.NODE_ENV === 'production';

/* ── Security headers ── */
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
}));

/* ── Trust proxy (required behind nginx/cloudflare for rate-limiter) ── */
if (isProd) app.set('trust proxy', 1);

/* ── CORS ── */
const allowedOrigins = process.env.FRONTEND_URL
  ? process.env.FRONTEND_URL.split(',').map(o => o.trim())
  : ['http://localhost:5173', 'http://localhost:3000'];

app.use(cors({
  origin: isProd
    ? allowedOrigins
    : ['http://localhost:5173', 'http://localhost:3000'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-device-id'],
}));

/* ── Rate limiting ── */
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isProd ? 100 : 1000,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many requests, please try again later.' },
});
app.use('/api/', apiLimiter);

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isProd ? 20 : 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many auth attempts, please try again later.' },
});
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/signup', authLimiter);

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
app.use('/api/content',           require('./routes/content'));
app.use('/api/store-settings',    require('./routes/storeSettings'));
app.use('/api/homepage-sections', require('./routes/homepageSections'));
app.use('/api/admin',             require('./routes/admin'));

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

    await sequelize.sync({}); // Phase A: always use {} — schema changes go through migrations only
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
