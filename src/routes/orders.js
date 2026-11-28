const router = require('express').Router();
const c = require('../controllers/orderController');
const { authenticate } = require('../middleware/auth');

// optional auth — works for guests (email query) and logged-in users
router.post('/',   c.placeOrder);
router.get('/',    authenticate, c.getMyOrders);

module.exports = router;
