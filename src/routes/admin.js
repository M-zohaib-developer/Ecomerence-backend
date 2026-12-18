/**
 * Admin router — all routes require authenticate + adminOnly
 *
 * Phase A additions:
 *   GET  /dashboard/revenue-chart        — daily/weekly revenue series
 *   GET  /users/:id/orders               — order history for one customer
 *   POST /products/bulk                  — bulk delete / status update
 *   POST /products/:id/duplicate         — clone a product
 *   PUT  /orders/:id/tracking            — set fulfillment tracking info
 */
const router = require('express').Router();
const { authenticate, adminOnly } = require('../middleware/auth');
const upload = require('../middleware/upload');

const pc   = require('../controllers/productController');
const cc   = require('../controllers/categoryController');
const colC = require('../controllers/collectionController');
const oc   = require('../controllers/orderController');
const rc   = require('../controllers/reviewController');
const nc   = require('../controllers/newsletterController');
const ctC  = require('../controllers/contactController');
const pg   = require('../controllers/pageContentController');
const ac   = require('../controllers/adminController');
const ss   = require('../controllers/storeSettingsController');
const hs   = require('../controllers/homepageSectionController');

// Apply auth to ALL admin routes
router.use(authenticate, adminOnly);

/* ── Dashboard ── */
router.get('/dashboard',               ac.dashboard);
router.get('/dashboard/revenue-chart', ac.revenueChart);  // Phase A

/* ── Users ── */
router.get('/users',            ac.getUsers);
router.get('/users/:id/orders', ac.getUserOrders);                          // Phase A
router.put('/users/:id',        ...upload.single('avatar', 'avatars'), ac.updateUser);
router.delete('/users/:id',     ac.deleteUser);

/* ── Products ──
   NOTE: /products/bulk must come BEFORE /products/:id to avoid
   Express treating "bulk" as an :id parameter.
*/
router.get('/products',                                                    pc.adminGetAll);
router.post('/products/bulk',                                              pc.bulkAction);           // Phase A
router.post('/products',          ...upload.multiple('images', 'products'), pc.create);
router.post('/products/:id/duplicate',                                     pc.duplicate);            // Phase A
router.put('/products/:id',       ...upload.multiple('images', 'products'), pc.update);
router.delete('/products/:id',                                             pc.remove);
router.delete('/products/:id/images/:imageId',                             pc.removeImage);
router.put('/products/:id/images/:imageId',                                pc.updateImage);

/* ── Categories ── */
router.get('/categories',        cc.adminGetAll);   // + product counts and homepage usage
router.post('/categories',       ...upload.single('image', 'categories'), cc.create);
router.put('/categories/:id',    ...upload.single('image', 'categories'), cc.update);
router.delete('/categories/:id', cc.remove);        // ?moveTo=<id>; refused while products use it

/* ── Collections ── */
router.get('/collections',        colC.adminGetAll); // + product counts and homepage usage
router.post('/collections',       ...upload.single('image', 'collections'), colC.create);
router.put('/collections/:id',    ...upload.single('image', 'collections'), colC.update);
router.delete('/collections/:id', colC.remove);    // ?moveTo=<id>; products are kept (unlinked)

/* ── Orders ── */
router.get('/orders',                oc.adminGetAll);
router.get('/orders/:id',            oc.adminGetOne);
router.put('/orders/:id',            oc.adminUpdate);
router.put('/orders/:id/tracking',   oc.adminUpdateTracking);   // Phase A
router.delete('/orders/:id',         oc.adminDelete);     // archives (soft delete)
router.post('/orders/:id/restore',   oc.adminRestore);    // Phase B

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
router.get('/store-settings',         ss.adminGetAll);
router.put('/store-settings/bulk',    ss.bulkUpdate);
router.put('/store-settings/:key',    ...upload.single('image', 'settings'), ss.upsert);
router.delete('/store-settings/:key', ss.remove);

/* ── Homepage sections ── */
router.get('/homepage-sections',          hs.adminGetAll);
router.post('/homepage-sections',         hs.create);
router.put('/homepage-sections/reorder',  hs.reorder);
router.post('/homepage-sections/upload-image', ...upload.single('image', 'content'), hs.uploadImage);
router.put('/homepage-sections/:id',      hs.update);
router.delete('/homepage-sections/:id',   hs.remove);

module.exports = router;
