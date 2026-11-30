const router = require('express').Router();
const c = require('../controllers/orderController');
const { optionalAuth } = require('../middleware/auth');

router.post('/', optionalAuth, c.placeOrder);
router.get('/',  optionalAuth, c.getMyOrders);

module.exports = router;
