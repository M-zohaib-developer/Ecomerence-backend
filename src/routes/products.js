const router = require('express').Router();
const c      = require('../controllers/productController');
const rc     = require('../controllers/reviewController');

// Public
router.get('/',             c.getAll);
router.get('/:slug',        c.getBySlug);
router.get('/:id/related',  c.getRelated);
router.get('/:productId/reviews', rc.getReviews);
router.post('/:productId/reviews', rc.addReview);

module.exports = router;
