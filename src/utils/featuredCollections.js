/**
 * Featured Surgical Collections — homepage block stored in
 * homepage_sections (sectionKey 'featured_collections', type 'custom').
 * All of its content lives in the row's `config` JSON:
 *   { eyebrow, heading, description, viewAllLabel, viewAllLink,
 *     cards: [{ image, title, description, link }] }
 *
 * normalizeFeaturedConfig() cleans whatever the admin sends so the
 * public page only ever receives safe, well-formed data.
 */
const SECTION_KEY = 'featured_collections';
const MAX_CARDS   = 12;

const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/* Images: our own uploads, or an absolute https URL. */
const safeImage = (v) => {
  const s = str(v, 500);
  if (/^\/uploads\/[\w\-./]+$/.test(s) && !s.includes('..')) return s;
  if (/^https:\/\/[^\s"'<>]+$/i.test(s)) return s;
  return '';
};

/* Links: a site path ("/collections/x") or an http(s) URL. Never javascript: etc. */
const safeLink = (v) => {
  const s = str(v, 300);
  if (/^\/(?!\/)[^\s"'<>]*$/.test(s)) return s;
  if (/^https?:\/\/[^\s"'<>]+$/i.test(s)) return s;
  return '';
};

class ConfigError extends Error {
  constructor(message) { super(message); this.status = 400; }
}

function normalizeFeaturedConfig(raw) {
  let cfg = raw;
  if (typeof cfg === 'string') {
    try { cfg = JSON.parse(cfg); } catch { throw new ConfigError('Section config is not valid JSON'); }
  }
  if (!cfg || typeof cfg !== 'object' || Array.isArray(cfg)) throw new ConfigError('Section config must be an object');

  const cards = Array.isArray(cfg.cards) ? cfg.cards : [];
  if (cards.length > MAX_CARDS) throw new ConfigError(`At most ${MAX_CARDS} collection cards`);

  const clean = cards.map((c, i) => {
    const card = {
      image:       safeImage(c?.image),
      title:       str(c?.title, 120),
      description: str(c?.description, 400),
      link:        safeLink(c?.link),
    };
    if (!card.title) throw new ConfigError(`Card ${i + 1} needs a title`);
    if (!card.image) throw new ConfigError(`Card ${i + 1} needs an image`);
    if (c?.link && !card.link) throw new ConfigError(`Card ${i + 1}: link must start with / or http(s)://`);
    return card;
  });

  const viewAllLink = safeLink(cfg.viewAllLink);
  if (cfg.viewAllLink && !viewAllLink) throw new ConfigError('View All link must start with / or http(s)://');

  return JSON.stringify({
    eyebrow:     str(cfg.eyebrow, 80),
    heading:     str(cfg.heading, 160),
    description: str(cfg.description, 500),
    viewAllLabel: str(cfg.viewAllLabel, 40),
    viewAllLink,
    cards:       clean,
  });
}

module.exports = { SECTION_KEY, MAX_CARDS, normalizeFeaturedConfig, ConfigError };
