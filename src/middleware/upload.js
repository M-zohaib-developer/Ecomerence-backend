/**
 * Multer + Sharp image upload middleware
 * Saves to the frontend's public/uploads/ folder so images are
 * accessible both from the frontend dev server and the backend API.
 */
const multer  = require('multer');
const sharp   = require('sharp');
const path    = require('path');
const fs      = require('fs');
const { v4: uuidv4 } = require('uuid');

const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || path.join(__dirname, '../../src/uploads'));
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.memoryStorage();

const fileFilter = (_req, file, cb) => {
  if (/^image\/(jpeg|jpg|png|gif|webp)$/i.test(file.mimetype)) {
    cb(null, true);
  } else {
    const err = new Error('Only image files are allowed (jpeg, png, gif, webp)');
    err.status = 400;
    cb(err, false);
  }
};

const multerUpload = multer({
  storage,
  fileFilter,
  limits: { fileSize: (Number(process.env.MAX_FILE_SIZE_MB) || 10) * 1024 * 1024 },
});

/**
 * Process a single uploaded file: resize if large, convert to webp.
 * Returns the public URL path — `/uploads/[folder/]filename.webp`
 */
const processImage = async (file, folder = '') => {
  const filename = `${uuidv4()}.webp`;
  const dir      = folder ? path.join(UPLOAD_DIR, folder) : UPLOAD_DIR;
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  const outputPath = path.join(dir, filename);
  await sharp(file.buffer)
    .resize({ width: 1200, height: 1200, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 75, effort: 5 })
    .toFile(outputPath);

  const relativePath = folder ? `/uploads/${folder}/${filename}` : `/uploads/${filename}`;
  return relativePath;
};

/**
 * Express middleware: handles single-file upload and processes it.
 * Attaches `req.imageUrl` for the controller.
 */
const single = (fieldName = 'image', folder = '') => [
  multerUpload.single(fieldName),
  async (req, res, next) => {
    if (!req.file) return next();
    try {
      req.imageUrl = await processImage(req.file, folder);
      next();
    } catch (err) {
      next(err);
    }
  },
];

/**
 * Express middleware: handles multiple images (up to 10).
 * Attaches `req.imageUrls` array for the controller.
 */
const multiple = (fieldName = 'images', folder = '', max = 10) => [
  multerUpload.array(fieldName, max),
  async (req, res, next) => {
    if (!req.files || req.files.length === 0) return next();
    try {
      req.imageUrls = await Promise.all(
        req.files.map((f) => processImage(f, folder))
      );
      next();
    } catch (err) {
      next(err);
    }
  },
];

module.exports = { single, multiple, processImage, UPLOAD_DIR };
