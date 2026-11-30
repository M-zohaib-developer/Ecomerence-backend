const router = require('express').Router();
const { getPublic } = require('../controllers/homepageSectionController');

router.get('/', getPublic);

module.exports = router;
