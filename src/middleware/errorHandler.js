/** Global error handler */
module.exports = (err, req, res, next) => {
  console.error('✖ Error:', err.message || err);
  if (process.env.NODE_ENV === 'development') console.error(err);

  // Multer file-size errors
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ message: `File too large. Max ${process.env.MAX_FILE_SIZE_MB || 10} MB.` });
  }

  // Sequelize unique-constraint errors
  if (err.name === 'SequelizeUniqueConstraintError') {
    return res.status(409).json({ message: 'A record with this value already exists.', fields: err.fields });
  }
  if (err.name === 'SequelizeValidationError') {
    return res.status(400).json({ message: err.errors.map((e) => e.message).join('; ') });
  }
  if (err.name === 'SequelizeForeignKeyConstraintError') {
    // 1451: a delete/update blocked because other rows still point at this one
    if (err.parent?.errno === 1451 || err.original?.errno === 1451) {
      return res.status(409).json({ message: 'This item is still used elsewhere (for example in a cart, wishlist or order), so it cannot be deleted.' });
    }
    return res.status(400).json({ message: 'Related record not found — check the linked id.' });
  }

  res.status(err.status || 500).json({ message: err.message || 'Internal server error' });
};
