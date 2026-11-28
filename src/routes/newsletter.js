const router = require('express').Router();
const c = require('../controllers/newsletterController');

router.post('/',                     c.subscribe);
router.delete('/unsubscribe/:email', c.unsubscribe);

module.exports = router;
