const router = require('express').Router();
const { getAll } = require('../controllers/storeSettingsController');

router.get('/', getAll);

module.exports = router;
