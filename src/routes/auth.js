const router = require('express').Router();
const { register, login, me, updateMe } = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const upload = require('../middleware/upload');

router.post('/register', register);
router.post('/login',    login);
router.get('/me',        authenticate, me);
router.put('/me',        authenticate, ...upload.single('avatar', 'avatars'), updateMe);

module.exports = router;
