const router = require('express').Router();
const c = require('../controllers/pageContentController');

// Public — frontend fetches page content
router.get('/:page', c.getPage);

module.exports = router;
