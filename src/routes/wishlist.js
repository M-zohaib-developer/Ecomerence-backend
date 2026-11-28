const router = require('express').Router();
const c = require('../controllers/wishlistController');

router.get('/',               c.getWishlist);
router.get('/full',           c.getWishlistFull);
router.post('/',              c.add);
router.delete('/:productId',  c.remove);

module.exports = router;
