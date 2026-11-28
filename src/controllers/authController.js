/**
 * Auth — register, login, me
 */
const bcrypt = require('bcryptjs');
const jwt    = require('jsonwebtoken');
const { User } = require('../models');

const sign = (user) =>
  jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

// POST /api/auth/register
const register = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password)
      return res.status(400).json({ message: 'name, email and password are required' });
    if (password.length < 6)
      return res.status(400).json({ message: 'Password must be at least 6 characters' });

    const existing = await User.findOne({ where: { email: email.toLowerCase() } });
    if (existing) return res.status(409).json({ message: 'Email already registered' });

    const hash = await bcrypt.hash(password, 12);
    const user = await User.create({ name, email: email.toLowerCase(), password: hash, role: 'customer' });

    res.status(201).json({ token: sign(user), user: safe(user) });
  } catch (err) { next(err); }
};

// POST /api/auth/login
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password)
      return res.status(400).json({ message: 'email and password are required' });

    const user = await User.findOne({ where: { email: email.toLowerCase() } });
    if (!user) return res.status(401).json({ message: 'Invalid credentials' });

    const ok = await bcrypt.compare(password, user.password);
    if (!ok) return res.status(401).json({ message: 'Invalid credentials' });

    res.json({ token: sign(user), user: safe(user) });
  } catch (err) { next(err); }
};

// GET /api/auth/me
const me = (req, res) => res.json({ user: safe(req.user) });

// PUT /api/auth/me  — update profile / password
const updateMe = async (req, res, next) => {
  try {
    const { name, phone, password } = req.body;
    const updates = {};
    if (name)  updates.name  = name;
    if (phone) updates.phone = phone;
    if (req.imageUrl) updates.avatar = req.imageUrl;
    if (password) {
      if (password.length < 6)
        return res.status(400).json({ message: 'Password must be at least 6 characters' });
      updates.password = await bcrypt.hash(password, 12);
    }
    await req.user.update(updates);
    res.json({ user: safe(req.user) });
  } catch (err) { next(err); }
};

const safe = (u) => ({
  id: u.id, name: u.name, email: u.email,
  role: u.role, phone: u.phone, avatar: u.avatar,
  createdAt: u.createdAt,
});

module.exports = { register, login, me, updateMe };
