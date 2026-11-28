const router = require('express').Router();
const c = require('../controllers/categoryController');

router.get('/',          c.getAll);
router.get('/:slug',     c.getBySlug);

module.exports = router;
