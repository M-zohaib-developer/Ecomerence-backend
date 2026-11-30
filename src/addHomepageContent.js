/**
 * addHomepageContent.js
 *
 * Non-destructive migration — inserts any missing homepage/global CMS keys
 * so admins can edit every field the redesigned homepage uses.
 *
 * Safe to run multiple times. Does NOT delete or overwrite existing entries.
 * (Uses INSERT ... ON DUPLICATE KEY UPDATE sortOrder=sortOrder — a no-op update
 * that keeps original value/type untouched when the row already exists.)
 *
 * Run: node src/addHomepageContent.js
 */
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const { sequelize, PageContent } = require('./models');

const entries = [
  /* ── HOME · hero extras ── */
  { page: 'home', section: 'hero', key: 'badgeTitle',   value: 'ISO 13485 Certified',        type: 'text',  sortOrder: 8 },
  { page: 'home', section: 'hero', key: 'badgeSub',     value: 'Medical device quality',     type: 'text',  sortOrder: 9 },
  { page: 'home', section: 'hero', key: 'stat1_number', value: '40+',                        type: 'text',  sortOrder: 10 },
  { page: 'home', section: 'hero', key: 'stat1_label',  value: 'Countries served',           type: 'text',  sortOrder: 11 },
  { page: 'home', section: 'hero', key: 'stat2_number', value: '1,200+',                     type: 'text',  sortOrder: 12 },
  { page: 'home', section: 'hero', key: 'stat2_label',  value: 'Instruments',                type: 'text',  sortOrder: 13 },
  { page: 'home', section: 'hero', key: 'stat3_number', value: '25yr',                       type: 'text',  sortOrder: 14 },
  { page: 'home', section: 'hero', key: 'stat3_label',  value: 'Warranty',                   type: 'text',  sortOrder: 15 },
  { page: 'home', section: 'hero', key: 'imageAlt',     value: 'Surgical instruments on sterile tray', type: 'text', sortOrder: 16 },

  /* ── HOME · categories headings ── */
  { page: 'home', section: 'categories', key: 'eyebrow',  value: 'Shop by Specialty',                                            type: 'text', sortOrder: 1 },
  { page: 'home', section: 'categories', key: 'title',    value: 'Every procedure. Every instrument.',                           type: 'text', sortOrder: 2 },
  { page: 'home', section: 'categories', key: 'subtitle', value: 'From general surgery to microsurgery — precision instruments for every discipline.', type: 'text', sortOrder: 3 },

  /* ── HOME · product section headings ── */
  { page: 'home', section: 'bestsellers', key: 'eyebrow',  value: 'Most Trusted',                                                 type: 'text', sortOrder: 1 },
  { page: 'home', section: 'bestsellers', key: 'title',    value: 'Bestselling instruments',                                      type: 'text', sortOrder: 2 },
  { page: 'home', section: 'bestsellers', key: 'subtitle', value: 'The instruments our customers return to, procedure after procedure.', type: 'text', sortOrder: 3 },
  { page: 'home', section: 'featured',    key: 'eyebrow',  value: 'Signature',                                                    type: 'text', sortOrder: 1 },
  { page: 'home', section: 'featured',    key: 'title',    value: 'The featured collection',                                      type: 'text', sortOrder: 2 },
  { page: 'home', section: 'featured',    key: 'subtitle', value: 'Hand-selected from our catalogue — tested by chief surgeons worldwide.', type: 'text', sortOrder: 3 },
  { page: 'home', section: 'newArrivals', key: 'eyebrow',  value: 'Fresh From the Bench',                                         type: 'text', sortOrder: 1 },
  { page: 'home', section: 'newArrivals', key: 'title',    value: 'New this season',                                              type: 'text', sortOrder: 2 },
  { page: 'home', section: 'newArrivals', key: 'subtitle', value: 'Latest additions to our precision surgical catalogue.',        type: 'text', sortOrder: 3 },

  /* ── HOME · TrustedBy ── */
  { page: 'home', section: 'trustedBy', key: 'eyebrow', value: 'Trusted globally',                                                 type: 'text',  sortOrder: 1 },
  { page: 'home', section: 'trustedBy', key: 'title',   value: 'Our instruments are used daily in hospitals across 40+ countries.', type: 'text', sortOrder: 2 },
  { page: 'home', section: 'trustedBy', key: 'name_1',  value: 'Charité Berlin',     type: 'text', sortOrder: 3 },
  { page: 'home', section: 'trustedBy', key: 'name_2',  value: 'Mount Sinai',        type: 'text', sortOrder: 4 },
  { page: 'home', section: 'trustedBy', key: 'name_3',  value: 'Apollo Hospitals',   type: 'text', sortOrder: 5 },
  { page: 'home', section: 'trustedBy', key: 'name_4',  value: 'Kokilaben',          type: 'text', sortOrder: 6 },
  { page: 'home', section: 'trustedBy', key: 'name_5',  value: 'Hospital Clínic',    type: 'text', sortOrder: 7 },
  { page: 'home', section: 'trustedBy', key: 'name_6',  value: 'Aga Khan Univ.',     type: 'text', sortOrder: 8 },
  { page: 'home', section: 'trustedBy', key: 'logo_1',  value: '', type: 'image', sortOrder: 9 },
  { page: 'home', section: 'trustedBy', key: 'logo_2',  value: '', type: 'image', sortOrder: 10 },
  { page: 'home', section: 'trustedBy', key: 'logo_3',  value: '', type: 'image', sortOrder: 11 },
  { page: 'home', section: 'trustedBy', key: 'logo_4',  value: '', type: 'image', sortOrder: 12 },
  { page: 'home', section: 'trustedBy', key: 'logo_5',  value: '', type: 'image', sortOrder: 13 },
  { page: 'home', section: 'trustedBy', key: 'logo_6',  value: '', type: 'image', sortOrder: 14 },

  /* ── HOME · StatsBand ── */
  { page: 'home', section: 'statsBand', key: 'eyebrow',       value: 'By the numbers',                      type: 'text', sortOrder: 1 },
  { page: 'home', section: 'statsBand', key: 'title',         value: 'A measure of our standards.',         type: 'text', sortOrder: 2 },
  { page: 'home', section: 'statsBand', key: 'stat_1_number', value: '40',                                  type: 'text', sortOrder: 3 },
  { page: 'home', section: 'statsBand', key: 'stat_1_suffix', value: '+',                                   type: 'text', sortOrder: 4 },
  { page: 'home', section: 'statsBand', key: 'stat_1_label',  value: 'Countries served worldwide',          type: 'text', sortOrder: 5 },
  { page: 'home', section: 'statsBand', key: 'stat_2_number', value: '1,200',                               type: 'text', sortOrder: 6 },
  { page: 'home', section: 'statsBand', key: 'stat_2_suffix', value: '+',                                   type: 'text', sortOrder: 7 },
  { page: 'home', section: 'statsBand', key: 'stat_2_label',  value: 'Instrument types in catalogue',       type: 'text', sortOrder: 8 },
  { page: 'home', section: 'statsBand', key: 'stat_3_number', value: '10k',                                 type: 'text', sortOrder: 9 },
  { page: 'home', section: 'statsBand', key: 'stat_3_suffix', value: '/mo',                                 type: 'text', sortOrder: 10 },
  { page: 'home', section: 'statsBand', key: 'stat_3_label',  value: 'Instruments shipped',                 type: 'text', sortOrder: 11 },
  { page: 'home', section: 'statsBand', key: 'stat_4_number', value: '25',                                  type: 'text', sortOrder: 12 },
  { page: 'home', section: 'statsBand', key: 'stat_4_suffix', value: 'yr',                                  type: 'text', sortOrder: 13 },
  { page: 'home', section: 'statsBand', key: 'stat_4_label',  value: 'Warranty on every instrument',        type: 'text', sortOrder: 14 },

  /* ── HOME · Testimonials heading ── */
  { page: 'home', section: 'testimonials', key: 'eyebrow',  value: 'Surgeon Testimonials',                                       type: 'text', sortOrder: 1 },
  { page: 'home', section: 'testimonials', key: 'title',    value: 'Trusted by professionals',                                   type: 'text', sortOrder: 2 },
  { page: 'home', section: 'testimonials', key: 'subtitle', value: 'Hear from the surgeons who choose SurgiPro for critical procedures.', type: 'text', sortOrder: 3 },

  /* ── SHOP · hero image ── */
  { page: 'shop', section: 'hero', key: 'image', value: 'https://images.unsplash.com/photo-1666214280557-f1b5022eb634?w=1600&auto=format&fit=crop&q=80', type: 'image', sortOrder: 3 },

  /* ── GLOBAL · topbar ── */
  { page: 'global', section: 'topbar', key: 'phone',         value: '+92 52 123 4567',               type: 'text', sortOrder: 1 },
  { page: 'global', section: 'topbar', key: 'shippingShort', value: 'Free worldwide shipping $500+', type: 'text', sortOrder: 2 },

  /* ── GLOBAL · mega menu ── */
  { page: 'global', section: 'megaMenu', key: 'featuredImage',    value: 'https://images.unsplash.com/photo-1631815587646-b85a1bb027e1?w=800&auto=format&fit=crop&q=80', type: 'image', sortOrder: 1 },
  { page: 'global', section: 'megaMenu', key: 'featuredAlt',      value: 'Featured collection',           type: 'text',  sortOrder: 2 },
  { page: 'global', section: 'megaMenu', key: 'featuredEyebrow',  value: 'Featured',                      type: 'text',  sortOrder: 3 },
  { page: 'global', section: 'megaMenu', key: 'featuredTitle',    value: 'General Surgery Collection',    type: 'text',  sortOrder: 4 },
  { page: 'global', section: 'megaMenu', key: 'featuredSubtitle', value: 'The essentials every OR relies on.', type: 'text', sortOrder: 5 },

  /* ── GLOBAL · mobile nav ── */
  { page: 'global', section: 'mobileNav', key: 'footerText',   value: 'Precision surgical instruments.',  type: 'text', sortOrder: 1 },
  { page: 'global', section: 'mobileNav', key: 'footerAccent', value: 'Est. 2014  ·  ISO 13485',          type: 'text', sortOrder: 2 },

  /* ── GLOBAL · footer extras ── */
  { page: 'global', section: 'footer', key: 'address',        value: 'Industrial Area, Sialkot 51310, Pakistan',               type: 'text', sortOrder: 3 },
  { page: 'global', section: 'footer', key: 'phone',          value: '+92 52 123 4567',                                        type: 'text', sortOrder: 4 },
  { page: 'global', section: 'footer', key: 'email',          value: 'info@surgipro.com',                                      type: 'text', sortOrder: 5 },
  { page: 'global', section: 'footer', key: 'newsletterText', value: 'Monthly updates — new instruments, technique guides, offers.', type: 'text', sortOrder: 6 },

  /* ── GLOBAL · socials ── */
  { page: 'global', section: 'socials', key: 'instagram_url', value: '#', type: 'text', sortOrder: 1 },
  { page: 'global', section: 'socials', key: 'facebook_url',  value: '#', type: 'text', sortOrder: 2 },
  { page: 'global', section: 'socials', key: 'linkedin_url',  value: '#', type: 'text', sortOrder: 3 },
  { page: 'global', section: 'socials', key: 'youtube_url',   value: '#', type: 'text', sortOrder: 4 },
];

async function run() {
  await sequelize.authenticate();
  console.log('✔ Connected to DB');

  let created = 0;
  let skipped = 0;

  for (const e of entries) {
    const [, isNew] = await PageContent.findOrCreate({
      where: { page: e.page, section: e.section, key: e.key },
      defaults: e,
    });
    if (isNew) { created++; console.log(`  + ${e.page} / ${e.section} / ${e.key}`); }
    else       { skipped++; }
  }

  console.log(`\n✔ Done. ${created} added, ${skipped} already present.`);
  console.log('   Reload the admin → Content page to see every homepage field.\n');
  process.exit(0);
}

run().catch((err) => {
  console.error('✖ Migration failed:', err);
  process.exit(1);
});
