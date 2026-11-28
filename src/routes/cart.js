const router = require('express').Router();
const c = require('../controllers/cartController');

router.get('/',              c.getCart);
router.post('/',             c.addToCart);
router.put('/:itemId',       c.updateItem);
router.delete('/',           c.clearCart);
router.delete('/:itemId',    c.removeItem);

module.exports = router;
