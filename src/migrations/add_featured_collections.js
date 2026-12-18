/**
 * Data-only update (no schema change) — homepage "Featured Surgical Collections".
 *
 *   1. Adds the homepage_sections row  sectionKey 'featured_collections'  (type 'custom',
 *      an existing ENUM value) with 4 starter cards that use the surgical image library,
 *      and places it right after the "Bestselling Instruments" row.
 *   2. Adds empty-safe certification rows for the "Trusted Globally" strip
 *      (page_contents  home / trustedBy / cert_1..cert_4), editable in Website Content.
 *
 * Only inserts what is missing — never overwrites admin edits; running it again changes nothing.
 *
 *   node src/migrations/add_featured_collections.js           # preview (dry run)
 *   node src/migrations/add_featured_collections.js --apply   # write, in one transaction
 */
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const { Sequelize, QueryTypes } = require('sequelize');
const { randomUUID } = require('crypto');
const { SECTION_KEY, normalizeFeaturedConfig } = require('../utils/featuredCollections');

const APPLY = process.argv.includes('--apply');
const seq = new Sequelize(process.env.DB_NAME, process.env.DB_USER, process.env.DB_PASS, {
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT) || 3306,
  dialect: 'mysql',
  logging: false,
});

const LIB = (name) => `/uploads/library/${name}.webp`;

const STARTER_CONFIG = {
  eyebrow: 'Premium Collection',
  heading: 'Featured Surgical Collections',
  description: 'Explore our premium range of surgical instruments, crafted for precision and reliability.',
  viewAllLabel: 'View All',
  viewAllLink: '/collections',
  cards: [
    { image: LIB('forceps-bowl-drape'),      title: 'General Surgery Instruments',    description: 'Precision tools for everyday surgical procedures.', link: '/collections' },
    { image: LIB('forceps-handover-gloves'), title: 'Micro Surgery Instruments',      description: 'High-precision tools for delicate procedures.',      link: '/collections' },
    { image: LIB('forceps-on-drape'),        title: 'Orthopedic Surgery Instruments', description: 'Robust and reliable instrumentation.',               link: '/collections' },
    { image: LIB('mirror-probe-gloved'),     title: 'Dental Surgery Instruments',     description: 'Excellence in dental surgical tools.',               link: '/shop' },
    { image: LIB('forceps-theatre-blue'),     title: 'Cardiovascular Instruments',     description: 'Delicate clamps and forceps for vascular procedures.',   link: '/shop' },
    { image: LIB('scissors-on-drape'),        title: 'Plastic Surgery Instruments',    description: 'Fine, precise tools for reconstructive work.',          link: '/shop' },
    { image: LIB('instrument-tray-vertical'), title: 'Gynecology Instruments',         description: 'Complete instrumentation for gynecological care.',      link: '/shop' },
    { image: LIB('instrument-tray-blue'),     title: 'ENT Instruments',                description: 'Specialised tools for ear, nose and throat procedures.', link: '/shop' },
  ],
};

/* Shown in the Trusted Globally strip. These repeat claims the site already makes
   (hero badge, Our Quality section) — confirm they are true before going live. */
const CERTS = ['ISO 13485', 'CE Marked', 'FDA Registered', ''];

async function main() {
  const t = await seq.transaction();
  try {
    const plan = [];

    /* 1 ── homepage section row */
    const [existing] = await seq.query(
      'SELECT id FROM homepage_sections WHERE sectionKey = ?',
      { replacements: [SECTION_KEY], type: QueryTypes.SELECT, transaction: t },
    );
    if (existing) {
      plan.push(`homepage_sections: '${SECTION_KEY}' already exists — left unchanged`);
    } else {
      const rows = await seq.query(
        'SELECT id, sectionKey FROM homepage_sections ORDER BY sortOrder ASC, createdAt ASC',
        { type: QueryTypes.SELECT, transaction: t },
      );
      const id = randomUUID();
      const at = rows.findIndex((r) => r.sectionKey === 'bestsellers');
      const order = rows.map((r) => r.id);
      order.splice(at === -1 ? order.length : at + 1, 0, id);

      plan.push(`homepage_sections: add '${SECTION_KEY}' at position ${order.indexOf(id)} (after ${at === -1 ? 'the last row' : "'bestsellers'"})`);
      plan.push(`homepage_sections: renumber sortOrder of ${rows.length} existing rows to make room (order otherwise unchanged)`);

      if (APPLY) {
        await seq.query(
          `INSERT INTO homepage_sections
             (id, sectionKey, title, type, maxProducts, enabled, sortOrder, config, createdAt, updatedAt)
           VALUES (?, ?, 'Featured Surgical Collections', 'custom', 0, 1, 0, ?, NOW(), NOW())`,
          { replacements: [id, SECTION_KEY, normalizeFeaturedConfig(STARTER_CONFIG)], transaction: t },
        );
        for (let i = 0; i < order.length; i++) {
          await seq.query('UPDATE homepage_sections SET sortOrder = ? WHERE id = ?', { replacements: [i, order[i]], transaction: t });
        }
      }
    }

    /* 2 ── certification rows for Trusted Globally */
    for (let i = 0; i < CERTS.length; i++) {
      const key = `cert_${i + 1}`;
      const [row] = await seq.query(
        "SELECT id FROM page_contents WHERE page = 'home' AND section = 'trustedBy' AND `key` = ?",
        { replacements: [key], type: QueryTypes.SELECT, transaction: t },
      );
      if (row) { plan.push(`page_contents: home.trustedBy.${key} already exists — left unchanged`); continue; }
      plan.push(`page_contents: add home.trustedBy.${key} = ${JSON.stringify(CERTS[i])}`);
      if (APPLY) {
        await seq.query(
          "INSERT INTO page_contents (id, page, section, `key`, value, type, sortOrder, createdAt, updatedAt) VALUES (?, 'home', 'trustedBy', ?, ?, 'text', ?, NOW(), NOW())",
          { replacements: [randomUUID(), key, CERTS[i], 20 + i], transaction: t },
        );
      }
    }

    plan.forEach((l) => console.log('•', l));
    if (APPLY) { await t.commit(); console.log('\n✔ Applied.'); }
    else       { await t.rollback(); console.log('\nDry run — nothing written. Re-run with --apply to write.'); }
  } catch (err) {
    await t.rollback();
    console.error('✖', err.message);
    process.exitCode = 1;
  } finally {
    await seq.close();
  }
}

main();
