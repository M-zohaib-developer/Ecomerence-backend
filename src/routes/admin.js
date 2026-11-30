/**
 * Admin router — all routes require authenticate + adminOnly
 */
const router = require('express').Router();
const { authenticate, adminOnly } = require('../middleware/auth');
const upload = require('../middleware/upload');

const pc  = require('../controllers/productController');
const cc  = require('../controllers/categoryController');
const colC = require('../controllers/collectionController');
const oc  = require('../controllers/orderController');
const rc  = require('../controllers/reviewController');
const nc  = require('../controllers/newsletterController');
const ctC = require('../controllers/contactController');
const pg  = require('../controllers/pageContentController');
const ac  = require('../controllers/adminController');
const ss  = require('../controllers/storeSettingsController');
const hs  = require('../controllers/homepageSectionController');

// Apply auth to ALL admin routes
router.use(authenticate, adminOnly);

/* ── Dashboard ── */
router.get('/dashboard', ac.dashboard);

/* ── Users ── */
router.get('/users',        ac.getUsers);
router.put('/users/:id',    ...upload.single('avatar', 'avatars'), ac.updateUser);
router.delete('/users/:id', ac.deleteUser);

/* ── Products ── */
router.get('/products',                                           pc.adminGetAll);
router.post('/products',      ...upload.multiple('images', 'products'), pc.create);
router.put('/products/:id',   ...upload.multiple('images', 'products'), pc.update);
router.delete('/products/:id',                                    pc.remove);
router.delete('/products/:id/images/:imageId',                    pc.removeImage);
router.put('/products/:id/images/:imageId',                       pc.updateImage);

/* ── Categories ── */
router.get('/categories',        cc.getAll);
router.post('/categories',       ...upload.single('image', 'categories'), cc.create);
router.put('/categories/:id',    ...upload.single('image', 'categories'), cc.update);
router.delete('/categories/:id', cc.remove);

/* ── Collections ── */
router.get('/collections',        colC.getAll);
router.post('/collections',       ...upload.single('image', 'collections'), colC.create);
router.put('/collections/:id',    ...upload.single('image', 'collections'), colC.update);
router.delete('/collections/:id', colC.remove);

/* ── Orders ── */
router.get('/orders',        oc.adminGetAll);
router.get('/orders/:id',    oc.adminGetOne);
router.put('/orders/:id',    oc.adminUpdate);
router.delete('/orders/:id', oc.adminDelete);

/* ── Reviews ── */
router.get('/reviews',        rc.adminGetAll);
router.put('/reviews/:id',    rc.adminUpdate);
router.delete('/reviews/:id', rc.adminDelete);

/* ── Newsletter ── */
router.get('/newsletter',        nc.adminGetAll);
router.delete('/newsletter/:id', nc.adminDelete);

/* ── Contact messages ── */
router.get('/contact',        ctC.adminGetAll);
router.put('/contact/:id',    ctC.adminUpdate);
router.delete('/contact/:id', ctC.adminDelete);

/* ── Page content ── */
router.get('/content',        pg.adminGetAll);
router.post('/content',       ...upload.single('image', 'content'), pg.create);
router.put('/content/:id',    ...upload.single('image', 'content'), pg.update);
router.delete('/content/:id', pg.remove);

/* ── Store settings ── */
router.get('/store-settings',           ss.adminGetAll);
router.put('/store-settings/bulk',      ss.bulkUpdate);
router.put('/store-settings/:key',      ...upload.single('image', 'settings'), ss.upsert);
router.delete('/store-settings/:key',   ss.remove);

/* ── Homepage sections ── */
router.get('/homepage-sections',           hs.adminGetAll);
router.post('/homepage-sections',          hs.create);
router.put('/homepage-sections/reorder',   hs.reorder);
router.put('/homepage-sections/:id',       hs.update);
router.delete('/homepage-sections/:id',    hs.remove);

module.exports = router;
