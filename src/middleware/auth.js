/**
 * JWT Auth middleware
 * authenticate  — verifies any valid JWT (customer or admin)
 * adminOnly     — additionally checks role === 'admin'
 */
const jwt = require('jsonwebtoken');
const { User } = require('../models');

const authenticate = async (req, res, next) => {
  try {
    const header = req.headers.authorization || '';
    const token  = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.status(401).json({ message: 'No token provided' });

    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user    = await User.findByPk(payload.id, {
      attributes: ['id', 'name', 'email', 'role', 'avatar'],
    });
    if (!user) return res.status(401).json({ message: 'User not found' });

    req.user = user;
    next();
  } catch {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
};

const optionalAuth = async (req, res, next) => {
  try {
    const header = req.headers.authorization || '';
    const token  = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return next();

    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user    = await User.findByPk(payload.id, {
      attributes: ['id', 'name', 'email', 'role', 'avatar'],
    });
    if (user) req.user = user;
  } catch {}
  next();
};

const adminOnly = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Admin access required' });
  }
  next();
};

module.exports = { authenticate, optionalAuth, adminOnly };
