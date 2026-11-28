/** Simple URL slug generator */
module.exports = function slugify(str) {
  return String(str)
    .toLowerCase()
    .trim()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')   // strip accents
    .replace(/[^a-z0-9\s-]/g, '')       // remove non-alphanumerics
    .replace(/[\s_-]+/g, '-')          // collapse whitespace/underscores
    .replace(/^-+|-+$/g, '');           // trim hyphens
};
