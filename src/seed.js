/**
 * Seed — populates DB with:
 *  • 1 admin user
 *  • 6 categories
 *  • 3 collections
 *  • 12 products (with images)
 *  • 8 reviews
 *  • Full page content for all pages
 *  • 6 FAQ entries (via page content)
 *  • 3 testimonials (via page content)
 *
 * Run: node src/seed.js
 */
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const bcrypt = require('bcryptjs');
const {
  sequelize, User, Category, Collection, Product, ProductImage,
  Review, PageContent, NewsletterSubscriber, StoreSetting, HomepageSection,
} = require('./models');

const slugify = require('./utils/slugify');

async function run() {
  await sequelize.authenticate();
  console.log('✔ Connected');
  await sequelize.sync({ force: true });
  console.log('✔ Tables recreated');

  /* ── Admin ── */
  const adminPass = await bcrypt.hash(process.env.ADMIN_PASSWORD || 'Admin@123456', 12);
  await User.create({
    name: 'Admin', email: process.env.ADMIN_EMAIL || 'admin@surgipro.com',
    password: adminPass, role: 'admin',
  });
  console.log('✔ Admin user created');

  /* ── Categories ── */
  const catData = [
    { name: 'Scissors & Shears',    img: 'https://images.unsplash.com/photo-1668453598237-27098d2575ac?w=900&auto=format', sortOrder: 1 },
    { name: 'Forceps & Clamps',     img: 'https://images.unsplash.com/photo-1771442873038-dda05b6ca447?w=900&auto=format', sortOrder: 2 },
    { name: 'Retractors',           img: 'https://images.unsplash.com/photo-1728102197400-0648e058fddd?w=900&auto=format', sortOrder: 3 },
    { name: 'Scalpels & Blades',    img: 'https://images.unsplash.com/photo-1786840084791-dc9d60a75489?w=900&auto=format', sortOrder: 4 },
    { name: 'Needle Holders',       img: 'https://images.unsplash.com/photo-1688565631957-0306970fdd74?w=900&auto=format', sortOrder: 5 },
    { name: 'Diagnostic Tools',     img: 'https://images.unsplash.com/photo-1584982751601-97dcc096659c?w=900&auto=format', sortOrder: 6 },
  ];
  const categories = {};
  for (const d of catData) {
    const c = await Category.create({ name: d.name, slug: slugify(d.name), image: d.img, sortOrder: d.sortOrder });
    categories[d.name] = c;
  }
  console.log('✔ Categories created');

  /* ── Collections ── */
  const colData = [
    { name: 'General Surgery Set', note: 'Essential instruments for general surgical procedures. Precision-crafted from German stainless steel.',
      img: 'https://images.unsplash.com/photo-1643660527072-47bd5735f721?w=1100&auto=format', sortOrder: 1 },
    { name: 'Orthopedic Collection', note: 'Specialized instruments for bone and joint procedures. Built for strength and accuracy.',
      img: 'https://images.unsplash.com/photo-1727830968495-ea2798aaee35?w=1100&auto=format', sortOrder: 2 },
    { name: 'Microsurgery Kit', note: 'Ultra-fine instruments for delicate procedures requiring magnification and steady precision.',
      img: 'https://images.unsplash.com/photo-1690306815542-3c0e7b85e996?w=1100&auto=format', sortOrder: 3 },
  ];
  const collections = {};
  for (const d of colData) {
    const c = await Collection.create({ name: d.name, slug: slugify(d.name), note: d.note, image: d.img, sortOrder: d.sortOrder });
    collections[d.name] = c;
  }
  console.log('✔ Collections created');

  /* ── Products ── */
  const products = [
    {
      name: 'Mayo Dissecting Scissors — Straight', category: 'Scissors & Shears', collection: 'General Surgery Set',
      price: 45, compareAtPrice: null,
      shortDescription: 'Heavy-duty straight dissecting scissors, 17 cm, German stainless steel.',
      description: 'The Mayo Dissecting Scissors are designed for cutting heavy fascia, sutures, and tissues. Manufactured from AISI 420 German stainless steel, these scissors feature precision-ground blades with a satin finish for reduced glare under operating lights. Fully autoclavable at 134°C.',
      material: 'AISI 420 German Stainless Steel', dimensions: 'Length: 17 cm', finish: 'Satin / Matte anti-glare', care: 'Autoclave at 134°C. Lubricate hinge after each cycle. Store dry in instrument tray.',
      badge: 'Bestseller', featured: true, stock: 150, sortOrder: 1,
      images: [
        'https://images.unsplash.com/photo-1514416309827-bfb0cf433a2d?w=1200&auto=format',
        'https://images.unsplash.com/photo-1668453598237-27098d2575ac?w=1200&auto=format',
      ],
      rating: 4.9, reviewCount: 87,
    },
    {
      name: 'Kelly Hemostatic Forceps — Curved', category: 'Forceps & Clamps', collection: 'General Surgery Set',
      price: 38, compareAtPrice: null,
      shortDescription: 'Curved hemostatic forceps with serrated jaws, 14 cm.',
      description: 'Kelly Hemostatic Forceps are essential for clamping blood vessels during surgery. The curved design allows access to deeper tissue planes. Serrated jaws ensure a secure grip. Each pair is individually inspected for jaw alignment and locking mechanism reliability.',
      material: 'AISI 410 Stainless Steel', dimensions: 'Length: 14 cm', finish: 'Satin finish', care: 'Rinse immediately after use. Autoclave at 134°C. Check ratchet mechanism monthly.',
      badge: 'Bestseller', featured: true, stock: 200, sortOrder: 2,
      images: [
        'https://images.unsplash.com/photo-1685997179880-6449203a053e?w=1200&auto=format',
        'https://images.unsplash.com/photo-1771442873038-dda05b6ca447?w=1200&auto=format',
      ],
      rating: 4.8, reviewCount: 64,
    },
    {
      name: 'Weitlaner Self-Retaining Retractor', category: 'Retractors', collection: 'General Surgery Set',
      price: 62, compareAtPrice: 75,
      shortDescription: 'Self-retaining retractor with sharp prongs, 16 cm.',
      description: 'The Weitlaner retractor holds incisions open hands-free, allowing the surgeon to work with both hands. Features 3×4 sharp prongs and a reliable ratchet mechanism. Ideal for superficial procedures and wound exploration.',
      material: 'AISI 420 Stainless Steel', dimensions: 'Length: 16 cm, Spread: 7.5 cm', finish: 'Mirror polish', care: 'Clean prongs thoroughly. Autoclave at 134°C. Oil ratchet mechanism regularly.',
      badge: 'Sale', featured: false, stock: 80, sortOrder: 3,
      images: [
        'https://images.unsplash.com/photo-1728102197400-0648e058fddd?w=1200&auto=format',
      ],
      rating: 4.7, reviewCount: 32,
    },
    {
      name: 'Scalpel Handle #3 with Blade #10', category: 'Scalpels & Blades', collection: 'General Surgery Set',
      price: 18, compareAtPrice: null,
      shortDescription: 'Standard scalpel handle #3 with 10 sterile carbon steel blades.',
      description: 'The #3 scalpel handle accepts blades #10–15 and is the workhorse of any surgical tray. This set includes 10 individually foil-wrapped sterile #10 blades made from high-carbon steel for exceptional sharpness. The handle features a knurled grip for precise control.',
      material: 'Stainless Steel Handle, Carbon Steel Blades', dimensions: 'Handle: 12.5 cm', finish: 'Brushed steel handle, polished blade edge', care: 'Dispose blades in sharps container. Handle is autoclavable at 134°C.',
      badge: 'New', featured: true, stock: 300, sortOrder: 4,
      images: [
        'https://images.unsplash.com/photo-1786840084791-dc9d60a75489?w=1200&auto=format',
        'https://images.unsplash.com/photo-1643660527072-47bd5735f721?w=1200&auto=format',
      ],
      rating: 4.9, reviewCount: 112,
    },
    {
      name: 'Mayo-Hegar Needle Holder — 18 cm', category: 'Needle Holders', collection: 'General Surgery Set',
      price: 52, compareAtPrice: null,
      shortDescription: 'Heavy-duty needle holder with tungsten carbide inserts.',
      description: 'The Mayo-Hegar needle holder features tungsten carbide jaw inserts that provide superior grip on suture needles and last significantly longer than standard jaws. The cross-hatched pattern prevents needle rotation. Gold-plated handles identify TC inserts.',
      material: 'Stainless Steel with Tungsten Carbide Inserts', dimensions: 'Length: 18 cm', finish: 'Gold-plated handles (TC identifier)', care: 'Avoid clamping on wire. Autoclave at 134°C. Replace when TC inserts show wear.',
      badge: null, featured: true, stock: 120, sortOrder: 5,
      images: [
        'https://images.unsplash.com/photo-1688565631957-0306970fdd74?w=1200&auto=format',
      ],
      rating: 4.8, reviewCount: 48,
    },
    {
      name: 'Diagnostic Penlight — LED', category: 'Diagnostic Tools', collection: null,
      price: 12, compareAtPrice: null,
      shortDescription: 'Reusable aluminium penlight with focused LED beam.',
      description: 'A lightweight aluminium penlight designed for pupil assessment, oral examination, and general diagnostic use. Features a focused white LED beam with consistent brightness. Includes a pocket clip and replaceable AAA batteries.',
      material: 'Anodized Aluminium', dimensions: 'Length: 13.5 cm, Ø 1.2 cm', finish: 'Black anodized', care: 'Wipe with alcohol. Replace batteries when dim. Do not autoclave.',
      badge: 'Bestseller', featured: false, stock: 500, sortOrder: 6,
      images: [
        'https://images.unsplash.com/photo-1584982751601-97dcc096659c?w=1200&auto=format',
      ],
      rating: 4.6, reviewCount: 156,
    },
    {
      name: 'Metzenbaum Scissors — Curved 18 cm', category: 'Scissors & Shears', collection: 'Microsurgery Kit',
      price: 55, compareAtPrice: 68,
      shortDescription: 'Delicate curved dissecting scissors for fine tissue work.',
      description: 'Metzenbaum scissors are the instrument of choice for delicate tissue dissection. The long shanks and short blades provide excellent control in deep cavities. The curved version follows tissue planes naturally. Super-cut edge on one blade for clean cuts.',
      material: 'AISI 420 Surgical Stainless Steel', dimensions: 'Length: 18 cm', finish: 'Satin anti-glare', care: 'Handle with care — tips are delicate. Autoclave at 134°C.',
      badge: 'Sale', featured: false, stock: 90, sortOrder: 7,
      images: [
        'https://images.unsplash.com/photo-1727830968636-3a1b507bd601?w=1200&auto=format',
      ],
      rating: 4.7, reviewCount: 41,
    },
    {
      name: 'Adson Tissue Forceps — 1×2 Teeth', category: 'Forceps & Clamps', collection: 'Microsurgery Kit',
      price: 22, compareAtPrice: null,
      shortDescription: 'Fine-tipped tissue forceps with 1×2 teeth for delicate handling.',
      description: 'Adson forceps are designed for handling delicate tissues during wound closure and plastic surgery procedures. The 1×2 teeth configuration provides a secure grip without crushing tissue. The slim profile and light spring tension allow precise manipulation.',
      material: 'AISI 420 Stainless Steel', dimensions: 'Length: 12 cm', finish: 'Satin finish', care: 'Clean teeth thoroughly after use. Autoclave at 134°C.',
      badge: 'New', featured: true, stock: 180, sortOrder: 8,
      images: [
        'https://images.unsplash.com/photo-1690306815542-3c0e7b85e996?w=1200&auto=format',
        'https://images.unsplash.com/photo-1746842421936-461e16dd8238?w=1200&auto=format',
      ],
      rating: 4.8, reviewCount: 29,
    },
    {
      name: 'Army-Navy Retractor — Double Ended', category: 'Retractors', collection: 'Orthopedic Collection',
      price: 28, compareAtPrice: null,
      shortDescription: 'Versatile double-ended retractor for shallow wound retraction.',
      description: 'The Army-Navy retractor is one of the most versatile instruments in surgery. Each end features a different-sized blade for various wound depths. The smooth, rounded edges minimize tissue trauma. Essential for both general and orthopedic procedures.',
      material: 'AISI 410 Stainless Steel', dimensions: 'Length: 21.5 cm', finish: 'Mirror polish', care: 'Inspect for burrs before use. Autoclave at 134°C.',
      badge: null, featured: true, stock: 160, sortOrder: 9,
      images: [
        'https://images.unsplash.com/photo-1643660527076-bc51aa842f7b?w=1200&auto=format',
      ],
      rating: 4.7, reviewCount: 55,
    },
    {
      name: 'Castroviejo Needle Holder — Curved', category: 'Needle Holders', collection: 'Microsurgery Kit',
      price: 85, compareAtPrice: null,
      shortDescription: 'Microsurgery needle holder with lock, 14 cm, TC jaws.',
      description: 'The Castroviejo needle holder is designed for microsurgical and ophthalmic suturing. Features a smooth lock mechanism, tungsten carbide jaw inserts, and a round handle for rotational control. The curved jaws provide excellent visibility of the suture site.',
      material: 'Stainless Steel with TC Inserts', dimensions: 'Length: 14 cm', finish: 'Gold-plated handles', care: 'Use only with microsurgical needles. Autoclave at 134°C. Handle with extreme care.',
      badge: null, featured: false, stock: 40, sortOrder: 10,
      images: [
        'https://images.unsplash.com/photo-1526814642650-e274fe637fe7?w=1200&auto=format',
      ],
      rating: 4.9, reviewCount: 18,
    },
    {
      name: 'Bone Rongeur — Double Action', category: 'Retractors', collection: 'Orthopedic Collection',
      price: 120, compareAtPrice: null,
      shortDescription: 'Heavy-duty bone rongeur for orthopedic procedures.',
      description: 'This double-action bone rongeur provides powerful bone-cutting capability with minimal hand effort. The compound-action mechanism multiplies applied force. Jaws are precision-ground for clean bone cuts. Essential for orthopedic, spinal, and neurosurgical procedures.',
      material: 'AISI 420 Hardened Stainless Steel', dimensions: 'Length: 18 cm, Jaw: 4 mm', finish: 'Satin finish', care: 'Clean jaws immediately. Autoclave at 134°C. Check jaw alignment regularly.',
      badge: 'New', featured: false, stock: 35, sortOrder: 11,
      images: [
        'https://images.unsplash.com/photo-1685997178488-704476a80ef2?w=1200&auto=format',
      ],
      rating: 4.6, reviewCount: 14,
    },
    {
      name: 'Stethoscope — Dual Head Professional', category: 'Diagnostic Tools', collection: null,
      price: 95, compareAtPrice: null,
      shortDescription: 'Professional-grade dual-head stethoscope with stainless steel chest piece.',
      description: 'A professional dual-head stethoscope featuring a stainless steel chest piece with tunable diaphragm and open bell. The acoustic tubing provides excellent sound transmission. Includes interchangeable ear tips in three sizes for a comfortable seal.',
      material: 'Stainless Steel Chest Piece, PVC-Free Tubing', dimensions: 'Tube Length: 69 cm', finish: 'Polished stainless', care: 'Wipe with alcohol after each patient. Do not immerse in liquid. Store flat or hanging.',
      badge: null, featured: false, stock: 70, sortOrder: 12,
      images: [
        'https://images.unsplash.com/photo-1763070282903-cbe9922ab7ab?w=1200&auto=format',
      ],
      rating: 4.5, reviewCount: 38,
    },
  ];

  const createdProducts = {};
  for (const d of products) {
    const p = await Product.create({
      slug: slugify(d.name), name: d.name,
      categoryId: categories[d.category].id,
      collectionId: d.collection ? collections[d.collection]?.id || null : null,
      price: d.price, compareAtPrice: d.compareAtPrice,
      shortDescription: d.shortDescription, description: d.description,
      material: d.material, dimensions: d.dimensions, finish: d.finish, care: d.care,
      badge: d.badge, rating: d.rating, reviewCount: d.reviewCount,
      featured: d.featured, stock: d.stock, sortOrder: d.sortOrder, status: 'active',
    });
    for (let i = 0; i < d.images.length; i++) {
      await ProductImage.create({ productId: p.id, url: d.images[i], isPrimary: i === 0, sortOrder: i });
    }
    createdProducts[d.name] = p;
  }
  console.log('✔ Products created');

  /* ── Reviews ── */
  const reviewData = [
    { product: 'Mayo Dissecting Scissors — Straight', author: 'Dr. Ahmed R.', rating: 5, title: 'Best scissors in this price range', body: 'Sharp out of the box and holds the edge through dozens of autoclave cycles. We ordered 20 more for the department.' },
    { product: 'Mayo Dissecting Scissors — Straight', author: 'Sarah K., RN', rating: 5, title: null, body: 'The satin finish really makes a difference under OR lights. No glare at all. Excellent quality.' },
    { product: 'Kelly Hemostatic Forceps — Curved', author: 'Dr. Patel M.', rating: 5, title: 'Reliable ratchet', body: 'The locking mechanism is solid — no slipping even on larger vessels. We use these daily.' },
    { product: 'Scalpel Handle #3 with Blade #10', author: 'Dr. Chen W.', rating: 5, title: 'Sharp and consistent', body: 'Every blade in the pack was perfectly sharp. The handle balance is excellent for long procedures.' },
    { product: 'Weitlaner Self-Retaining Retractor', author: 'Dr. Nguyen T.', rating: 5, title: null, body: 'The self-retaining mechanism works flawlessly. Saves having an assistant hold retractors during minor procedures.' },
    { product: 'Adson Tissue Forceps — 1×2 Teeth', author: 'Dr. Fischer L.', rating: 5, title: 'Perfect for wound closure', body: 'Delicate enough for skin work but still grips securely. The spring tension is just right.' },
    { product: 'Metzenbaum Scissors — Curved 18 cm', author: 'Dr. Osman A.', rating: 4, title: null, body: 'Excellent for fine dissection. The super-cut edge makes a noticeable difference on delicate tissues.' },
    { product: 'Castroviejo Needle Holder — Curved', author: 'Dr. Kim J.', rating: 5, title: null, body: 'Smooth lock action, excellent jaw grip. Perfect for microsurgical suturing. Worth every dollar.' },
  ];
  for (const d of reviewData) {
    if (!createdProducts[d.product]) continue;
    await Review.create({
      productId: createdProducts[d.product].id,
      author: d.author, rating: d.rating, title: d.title, body: d.body, approved: true,
    });
  }
  console.log('✔ Reviews created');

  /* ── Page Content ── */
  const content = [
    // HOME — Hero
    { page: 'home', section: 'hero', key: 'eyebrow',   value: 'Professional Surgical Instruments · Est. 2014', type: 'text', sortOrder: 1 },
    { page: 'home', section: 'hero', key: 'line1',     value: 'Precision,', type: 'text', sortOrder: 2 },
    { page: 'home', section: 'hero', key: 'line2',     value: 'in every cut.', type: 'text', sortOrder: 3 },
    { page: 'home', section: 'hero', key: 'subtitle',  value: 'Surgical instruments crafted from premium German stainless steel — precision-ground, rigorously tested, trusted by surgeons worldwide.', type: 'text', sortOrder: 4 },
    { page: 'home', section: 'hero', key: 'cta1',      value: 'Shop Instruments', type: 'text', sortOrder: 5 },
    { page: 'home', section: 'hero', key: 'cta2',      value: 'Our Quality', type: 'text', sortOrder: 6 },
    { page: 'home', section: 'hero', key: 'image',     value: 'https://images.unsplash.com/photo-1643660527072-47bd5735f721?w=1920&auto=format', type: 'image', sortOrder: 7 },

    // HOME — Craft Story
    { page: 'home', section: 'craftStory', key: 'eyebrow',   value: 'Our Quality', type: 'text', sortOrder: 1 },
    { page: 'home', section: 'craftStory', key: 'title',     value: 'Precision made, for precision work.', type: 'text', sortOrder: 2 },
    { page: 'home', section: 'craftStory', key: 'body',      value: 'Every SurgiPro instrument begins as premium German stainless steel, forged and precision-ground by experienced craftsmen. Each piece undergoes rigorous quality inspection — hardness testing, jaw alignment verification, and functional testing — before it earns our mark. We believe surgeons deserve instruments as dedicated as they are.', type: 'text', sortOrder: 3 },
    { page: 'home', section: 'craftStory', key: 'image',     value: 'https://images.unsplash.com/photo-1688565631957-0306970fdd74?w=1000&auto=format', type: 'image', sortOrder: 4 },
    { page: 'home', section: 'craftStory', key: 'floatImage',value: 'https://images.unsplash.com/photo-1668453598237-27098d2575ac?w=600&auto=format', type: 'image', sortOrder: 5 },
    { page: 'home', section: 'craftStory', key: 'cta',       value: 'Inside Our Process', type: 'text', sortOrder: 6 },

    // HOME — Process steps
    { page: 'home', section: 'process', key: 'step01_number', value: '01', type: 'text', sortOrder: 1 },
    { page: 'home', section: 'process', key: 'step01_title',  value: 'Material Selection', type: 'text', sortOrder: 2 },
    { page: 'home', section: 'process', key: 'step01_text',   value: 'Only certified medical-grade stainless steel alloys pass our intake inspection for hardness, corrosion resistance and grain structure.', type: 'text', sortOrder: 3 },
    { page: 'home', section: 'process', key: 'step01_image',  value: 'https://images.unsplash.com/photo-1727830968495-ea2798aaee35?w=1000&auto=format', type: 'image', sortOrder: 4 },
    { page: 'home', section: 'process', key: 'step02_number', value: '02', type: 'text', sortOrder: 5 },
    { page: 'home', section: 'process', key: 'step02_title',  value: 'Forging & Grinding', type: 'text', sortOrder: 6 },
    { page: 'home', section: 'process', key: 'step02_text',   value: 'Drop-forged blanks are CNC-ground to exact tolerances, then hand-finished to remove micro-burrs invisible to the naked eye.', type: 'text', sortOrder: 7 },
    { page: 'home', section: 'process', key: 'step02_image',  value: 'https://images.unsplash.com/photo-1685997178488-704476a80ef2?w=1000&auto=format', type: 'image', sortOrder: 8 },
    { page: 'home', section: 'process', key: 'step03_number', value: '03', type: 'text', sortOrder: 9 },
    { page: 'home', section: 'process', key: 'step03_title',  value: 'Quality Assurance', type: 'text', sortOrder: 10 },
    { page: 'home', section: 'process', key: 'step03_text',   value: 'Every instrument is individually tested for hardness, jaw alignment, cutting edge, and autoclave resistance before packaging.', type: 'text', sortOrder: 11 },
    { page: 'home', section: 'process', key: 'step03_image',  value: 'https://images.unsplash.com/photo-1518015272815-38d797b67619?w=1000&auto=format', type: 'image', sortOrder: 12 },

    // HOME — Testimonials
    { page: 'home', section: 'testimonial_1', key: 'quote',    value: 'We switched our entire department to SurgiPro instruments last year. The consistency and edge retention are outstanding.', type: 'text', sortOrder: 1 },
    { page: 'home', section: 'testimonial_1', key: 'name',     value: 'Dr. Ahmed R.', type: 'text', sortOrder: 2 },
    { page: 'home', section: 'testimonial_1', key: 'location', value: 'Karachi', type: 'text', sortOrder: 3 },
    { page: 'home', section: 'testimonial_2', key: 'quote',    value: 'The tungsten carbide needle holders are a game changer. They grip perfectly every time, even after hundreds of autoclave cycles.', type: 'text', sortOrder: 1 },
    { page: 'home', section: 'testimonial_2', key: 'name',     value: 'Dr. Patel M.', type: 'text', sortOrder: 2 },
    { page: 'home', section: 'testimonial_2', key: 'location', value: 'Dubai', type: 'text', sortOrder: 3 },
    { page: 'home', section: 'testimonial_3', key: 'quote',    value: 'As a resident, finding affordable instruments that actually perform was hard — until I found SurgiPro. Professional quality without the premium markup.', type: 'text', sortOrder: 1 },
    { page: 'home', section: 'testimonial_3', key: 'name',     value: 'Dr. Fischer L.', type: 'text', sortOrder: 2 },
    { page: 'home', section: 'testimonial_3', key: 'location', value: 'London', type: 'text', sortOrder: 3 },

    // HOME — Newsletter
    { page: 'home', section: 'newsletter', key: 'eyebrow',  value: 'The Scalpel Edge — Our Newsletter', type: 'text', sortOrder: 1 },
    { page: 'home', section: 'newsletter', key: 'title',    value: 'Stay sharp. Stay informed.', type: 'text', sortOrder: 2 },
    { page: 'home', section: 'newsletter', key: 'subtitle', value: 'New instrument launches, surgical technique insights, and exclusive offers for healthcare professionals. Unsubscribe anytime.', type: 'text', sortOrder: 3 },

    // HOME — Promises
    { page: 'home', section: 'promises', key: 'promise1_title', value: 'Free Shipping', type: 'text', sortOrder: 1 },
    { page: 'home', section: 'promises', key: 'promise1_text',  value: 'On all orders over $100. Express delivery for urgent needs.', type: 'text', sortOrder: 2 },
    { page: 'home', section: 'promises', key: 'promise2_title', value: 'Lifetime Warranty', type: 'text', sortOrder: 3 },
    { page: 'home', section: 'promises', key: 'promise2_text',  value: 'Manufacturing defects covered for life. Free sharpening service included.', type: 'text', sortOrder: 4 },
    { page: 'home', section: 'promises', key: 'promise3_title', value: '30-Day Returns', type: 'text', sortOrder: 5 },
    { page: 'home', section: 'promises', key: 'promise3_text',  value: 'Not satisfied? Return within 30 days for a full refund.', type: 'text', sortOrder: 6 },
    { page: 'home', section: 'promises', key: 'promise4_title', value: 'CE & ISO Certified', type: 'text', sortOrder: 7 },
    { page: 'home', section: 'promises', key: 'promise4_text',  value: 'All instruments meet CE marking and ISO 13485 quality standards.', type: 'text', sortOrder: 8 },

    // ABOUT — Hero
    { page: 'about', section: 'hero', key: 'eyebrow',  value: 'About SurgiPro', type: 'text', sortOrder: 1 },
    { page: 'about', section: 'hero', key: 'title',    value: 'A forge before it was a brand.', type: 'text', sortOrder: 2 },
    { page: 'about', section: 'hero', key: 'subtitle', value: 'SurgiPro began in 2014 as a small workshop in Sialkot, Pakistan — the world capital of surgical instrument manufacturing. Today we serve hospitals and clinics in over 40 countries, with the same commitment: precision instruments that surgeons can trust with their patients\' lives.', type: 'text', sortOrder: 3 },

    // ABOUT — Pillars
    { page: 'about', section: 'pillar_1', key: 'title', value: 'Medical-Grade Steel', type: 'text', sortOrder: 1 },
    { page: 'about', section: 'pillar_1', key: 'text',  value: 'Every instrument is forged from certified AISI 420 German stainless steel for superior hardness and corrosion resistance.', type: 'text', sortOrder: 2 },
    { page: 'about', section: 'pillar_1', key: 'image', value: 'https://images.unsplash.com/photo-1727830968495-ea2798aaee35?w=900&auto=format', type: 'image', sortOrder: 3 },
    { page: 'about', section: 'pillar_2', key: 'title', value: 'Precision Crafted', type: 'text', sortOrder: 1 },
    { page: 'about', section: 'pillar_2', key: 'text',  value: 'A team of skilled craftsmen forges, grinds, and finishes every instrument in our facility.', type: 'text', sortOrder: 2 },
    { page: 'about', section: 'pillar_2', key: 'image', value: 'https://images.unsplash.com/photo-1685997179880-6449203a053e?w=900&auto=format', type: 'image', sortOrder: 3 },
    { page: 'about', section: 'pillar_3', key: 'title', value: 'Built to Last', type: 'text', sortOrder: 1 },
    { page: 'about', section: 'pillar_3', key: 'text',  value: 'Rigorous quality testing and lifetime warranty — because surgical instruments must never fail.', type: 'text', sortOrder: 2 },
    { page: 'about', section: 'pillar_3', key: 'image', value: 'https://images.unsplash.com/photo-1526814642650-e274fe637fe7?w=900&auto=format', type: 'image', sortOrder: 3 },

    // ABOUT — Stats
    { page: 'about', section: 'stats', key: 'stat1_number', value: '40+', type: 'text', sortOrder: 1 },
    { page: 'about', section: 'stats', key: 'stat1_label',  value: 'Countries served worldwide', type: 'text', sortOrder: 2 },
    { page: 'about', section: 'stats', key: 'stat2_number', value: '500+', type: 'text', sortOrder: 3 },
    { page: 'about', section: 'stats', key: 'stat2_label',  value: 'Instrument types in catalog', type: 'text', sortOrder: 4 },
    { page: 'about', section: 'stats', key: 'stat3_number', value: '10K+', type: 'text', sortOrder: 5 },
    { page: 'about', section: 'stats', key: 'stat3_label',  value: 'Instruments shipped monthly', type: 'text', sortOrder: 6 },

    // ABOUT — Quote
    { page: 'about', section: 'quote', key: 'text',   value: '"We don\'t count what we make. We count the surgeries our instruments help succeed."', type: 'text', sortOrder: 1 },
    { page: 'about', section: 'quote', key: 'author', value: 'Uzair Ahmad — Founder', type: 'text', sortOrder: 2 },

    // CRAFTSMANSHIP — Hero
    { page: 'craftsmanship', section: 'hero', key: 'eyebrow',  value: 'Our Process', type: 'text', sortOrder: 1 },
    { page: 'craftsmanship', section: 'hero', key: 'title',    value: 'Six steps. Zero compromise.', type: 'text', sortOrder: 2 },
    { page: 'craftsmanship', section: 'hero', key: 'subtitle', value: 'From raw steel to sterile packaging, every SurgiPro instrument passes through the same rigorous process. This is how.', type: 'text', sortOrder: 3 },

    // CRAFTSMANSHIP — Steps
    { page: 'craftsmanship', section: 'step_01', key: 'number', value: '01', type: 'text', sortOrder: 1 },
    { page: 'craftsmanship', section: 'step_01', key: 'title',  value: 'Steel Selection', type: 'text', sortOrder: 2 },
    { page: 'craftsmanship', section: 'step_01', key: 'text',   value: 'We source certified medical-grade stainless steel from approved European mills. Each batch is tested for chemical composition and hardness before entering production.', type: 'text', sortOrder: 3 },
    { page: 'craftsmanship', section: 'step_02', key: 'number', value: '02', type: 'text', sortOrder: 1 },
    { page: 'craftsmanship', section: 'step_02', key: 'title',  value: 'Die Forging', type: 'text', sortOrder: 2 },
    { page: 'craftsmanship', section: 'step_02', key: 'text',   value: 'Steel blanks are heated to precise temperatures and drop-forged into shape. This aligns the grain structure for maximum strength and fatigue resistance.', type: 'text', sortOrder: 3 },
    { page: 'craftsmanship', section: 'step_03', key: 'number', value: '03', type: 'text', sortOrder: 1 },
    { page: 'craftsmanship', section: 'step_03', key: 'title',  value: 'Grinding & Filing', type: 'text', sortOrder: 2 },
    { page: 'craftsmanship', section: 'step_03', key: 'text',   value: 'CNC and hand grinding bring each instrument to its final dimensions. Skilled craftsmen remove micro-burrs that machines can miss.', type: 'text', sortOrder: 3 },
    { page: 'craftsmanship', section: 'step_04', key: 'number', value: '04', type: 'text', sortOrder: 1 },
    { page: 'craftsmanship', section: 'step_04', key: 'title',  value: 'Heat Treatment', type: 'text', sortOrder: 2 },
    { page: 'craftsmanship', section: 'step_04', key: 'text',   value: 'Instruments are hardened and tempered to achieve the exact Rockwell hardness required — hard enough to hold an edge, flexible enough not to snap.', type: 'text', sortOrder: 3 },
    { page: 'craftsmanship', section: 'step_05', key: 'number', value: '05', type: 'text', sortOrder: 1 },
    { page: 'craftsmanship', section: 'step_05', key: 'title',  value: 'Assembly & Finishing', type: 'text', sortOrder: 2 },
    { page: 'craftsmanship', section: 'step_05', key: 'text',   value: 'Components are assembled, hinges set, and surfaces polished to a satin or mirror finish that resists corrosion and reduces glare.', type: 'text', sortOrder: 3 },
    { page: 'craftsmanship', section: 'step_06', key: 'number', value: '06', type: 'text', sortOrder: 1 },
    { page: 'craftsmanship', section: 'step_06', key: 'title',  value: 'Quality Testing', type: 'text', sortOrder: 2 },
    { page: 'craftsmanship', section: 'step_06', key: 'text',   value: 'Every instrument is tested individually — jaw alignment, cutting performance, ratchet reliability, and autoclave endurance. Only then does it earn the SurgiPro mark.', type: 'text', sortOrder: 3 },

    // CRAFTSMANSHIP — Workshop/Facility
    { page: 'craftsmanship', section: 'workshop', key: 'image',    value: 'https://images.unsplash.com/photo-1746842421936-461e16dd8238?w=1100&auto=format', type: 'image', sortOrder: 1 },
    { page: 'craftsmanship', section: 'workshop', key: 'eyebrow',  value: 'Our Facility', type: 'text', sortOrder: 2 },
    { page: 'craftsmanship', section: 'workshop', key: 'title',    value: 'Visit our manufacturing facility.', type: 'text', sortOrder: 3 },
    { page: 'craftsmanship', section: 'workshop', key: 'text',     value: 'We welcome healthcare professionals and distributors to tour our facility. See the forging, grinding, and quality testing processes firsthand. Schedule a visit — we are proud of every step.', type: 'text', sortOrder: 4 },
    { page: 'craftsmanship', section: 'workshop', key: 'address',  value: 'Industrial Area, Sialkot, Pakistan', type: 'text', sortOrder: 5 },

    // CONTACT
    { page: 'contact', section: 'hero', key: 'eyebrow',  value: 'Contact', type: 'text', sortOrder: 1 },
    { page: 'contact', section: 'hero', key: 'title',    value: "Let's talk precision.", type: 'text', sortOrder: 2 },
    { page: 'contact', section: 'hero', key: 'subtitle', value: 'Questions about an instrument, a bulk order, or custom manufacturing? Write to us — a product specialist, not a bot, answers within one working day.', type: 'text', sortOrder: 3 },
    { page: 'contact', section: 'info', key: 'address',  value: 'Industrial Area, Sialkot 51310, Pakistan', type: 'text', sortOrder: 1 },
    { page: 'contact', section: 'info', key: 'email',    value: 'info@surgipro.com', type: 'text', sortOrder: 2 },
    { page: 'contact', section: 'info', key: 'phone',    value: '+92 52 123 4567', type: 'text', sortOrder: 3 },
    { page: 'contact', section: 'info', key: 'mapImage', value: 'https://images.unsplash.com/photo-1584982751601-97dcc096659c?w=800&auto=format', type: 'image', sortOrder: 4 },

    // FAQ
    { page: 'faq', section: 'hero', key: 'eyebrow',  value: 'Questions', type: 'text', sortOrder: 1 },
    { page: 'faq', section: 'hero', key: 'title',    value: 'Frequently asked', type: 'text', sortOrder: 2 },
    { page: 'faq', section: 'hero', key: 'subtitle', value: 'Everything you need to know about ordering, shipping, instrument care, and certifications.', type: 'text', sortOrder: 3 },
    { page: 'faq', section: 'faq_1', key: 'question', value: 'What materials are your instruments made from?', type: 'text', sortOrder: 1 },
    { page: 'faq', section: 'faq_1', key: 'answer',   value: 'All our instruments are made from AISI 420 or AISI 410 medical-grade German stainless steel, with tungsten carbide inserts on premium needle holders and scissors.', type: 'text', sortOrder: 2 },
    { page: 'faq', section: 'faq_2', key: 'question', value: 'Where do you ship?', type: 'text', sortOrder: 1 },
    { page: 'faq', section: 'faq_2', key: 'answer',   value: 'We ship worldwide to over 40 countries. Orders over $100 ship free. Express and air freight options are available for urgent orders.', type: 'text', sortOrder: 2 },
    { page: 'faq', section: 'faq_3', key: 'question', value: 'Are your instruments autoclavable?', type: 'text', sortOrder: 1 },
    { page: 'faq', section: 'faq_3', key: 'answer',   value: 'Yes. All our stainless steel instruments are fully autoclavable at 134°C (273°F). We recommend lubricating hinged instruments after each autoclave cycle.', type: 'text', sortOrder: 2 },
    { page: 'faq', section: 'faq_4', key: 'question', value: 'Do you offer bulk/institutional pricing?', type: 'text', sortOrder: 1 },
    { page: 'faq', section: 'faq_4', key: 'answer',   value: 'Yes. We offer tiered pricing for hospitals, clinics, and distributors. Contact us with your requirements for a custom quote.', type: 'text', sortOrder: 2 },
    { page: 'faq', section: 'faq_5', key: 'question', value: 'What certifications do you have?', type: 'text', sortOrder: 1 },
    { page: 'faq', section: 'faq_5', key: 'answer',   value: 'All instruments carry CE marking and are manufactured under ISO 13485 quality management. We also comply with FDA registration requirements for US distribution.', type: 'text', sortOrder: 2 },
    { page: 'faq', section: 'faq_6', key: 'question', value: 'What is your warranty policy?', type: 'text', sortOrder: 1 },
    { page: 'faq', section: 'faq_6', key: 'answer',   value: 'All instruments come with a lifetime warranty against manufacturing defects. Normal wear from professional use is not covered. We also offer a free sharpening service for the first year.', type: 'text', sortOrder: 2 },

    // SHOP banner
    { page: 'shop', section: 'hero', key: 'eyebrow',  value: 'The Catalog', type: 'text', sortOrder: 1 },
    { page: 'shop', section: 'hero', key: 'subtitle', value: 'Professional surgical instruments crafted from premium German stainless steel.', type: 'text', sortOrder: 2 },

    // Header announcement bar
    { page: 'global', section: 'announcement', key: 'text', value: 'Free shipping on orders over $100  ·  CE & ISO 13485 certified instruments  ·  Lifetime warranty on all products', type: 'text', sortOrder: 1 },

    // Footer
    { page: 'global', section: 'footer', key: 'tagline', value: 'Professional surgical instruments crafted from premium stainless steel. Precision-ground, rigorously tested, trusted worldwide.', type: 'text', sortOrder: 1 },
    { page: 'global', section: 'footer', key: 'copy',    value: 'Precision crafted. Surgeon approved.', type: 'text', sortOrder: 2 },

    // HOME — Hero (badge + stats + imageAlt)
    { page: 'home', section: 'hero', key: 'badgeTitle',    value: 'ISO 13485 Certified', type: 'text', sortOrder: 8 },
    { page: 'home', section: 'hero', key: 'badgeSub',      value: 'Medical device quality', type: 'text', sortOrder: 9 },
    { page: 'home', section: 'hero', key: 'stat1_number',  value: '40+', type: 'text', sortOrder: 10 },
    { page: 'home', section: 'hero', key: 'stat1_label',   value: 'Countries served', type: 'text', sortOrder: 11 },
    { page: 'home', section: 'hero', key: 'stat2_number',  value: '1,200+', type: 'text', sortOrder: 12 },
    { page: 'home', section: 'hero', key: 'stat2_label',   value: 'Instruments', type: 'text', sortOrder: 13 },
    { page: 'home', section: 'hero', key: 'stat3_number',  value: '25yr', type: 'text', sortOrder: 14 },
    { page: 'home', section: 'hero', key: 'stat3_label',   value: 'Warranty', type: 'text', sortOrder: 15 },
    { page: 'home', section: 'hero', key: 'imageAlt',      value: 'Surgical instruments on sterile tray', type: 'text', sortOrder: 16 },

    // HOME — Categories
    { page: 'home', section: 'categories', key: 'eyebrow',  value: 'Shop by Specialty', type: 'text', sortOrder: 1 },
    { page: 'home', section: 'categories', key: 'title',    value: 'Every procedure. Every instrument.', type: 'text', sortOrder: 2 },
    { page: 'home', section: 'categories', key: 'subtitle', value: 'From general surgery to microsurgery — precision instruments for every discipline.', type: 'text', sortOrder: 3 },

    // HOME — Product section headings
    { page: 'home', section: 'bestsellers', key: 'eyebrow',  value: 'Most Trusted', type: 'text', sortOrder: 1 },
    { page: 'home', section: 'bestsellers', key: 'title',    value: 'Bestselling instruments', type: 'text', sortOrder: 2 },
    { page: 'home', section: 'bestsellers', key: 'subtitle', value: 'The instruments our customers return to, procedure after procedure.', type: 'text', sortOrder: 3 },
    { page: 'home', section: 'featured', key: 'eyebrow',  value: 'Signature', type: 'text', sortOrder: 1 },
    { page: 'home', section: 'featured', key: 'title',    value: 'The featured collection', type: 'text', sortOrder: 2 },
    { page: 'home', section: 'featured', key: 'subtitle', value: 'Hand-selected from our catalogue — tested by chief surgeons worldwide.', type: 'text', sortOrder: 3 },
    { page: 'home', section: 'newArrivals', key: 'eyebrow',  value: 'Fresh From the Bench', type: 'text', sortOrder: 1 },
    { page: 'home', section: 'newArrivals', key: 'title',    value: 'New this season', type: 'text', sortOrder: 2 },
    { page: 'home', section: 'newArrivals', key: 'subtitle', value: 'Latest additions to our precision surgical catalogue.', type: 'text', sortOrder: 3 },

    // HOME — TrustedBy
    { page: 'home', section: 'trustedBy', key: 'eyebrow', value: 'Trusted globally', type: 'text', sortOrder: 1 },
    { page: 'home', section: 'trustedBy', key: 'title',   value: 'Our instruments are used daily in hospitals across 40+ countries.', type: 'text', sortOrder: 2 },
    { page: 'home', section: 'trustedBy', key: 'name_1',  value: 'Charité Berlin', type: 'text', sortOrder: 3 },
    { page: 'home', section: 'trustedBy', key: 'name_2',  value: 'Mount Sinai', type: 'text', sortOrder: 4 },
    { page: 'home', section: 'trustedBy', key: 'name_3',  value: 'Apollo Hospitals', type: 'text', sortOrder: 5 },
    { page: 'home', section: 'trustedBy', key: 'name_4',  value: 'Kokilaben', type: 'text', sortOrder: 6 },
    { page: 'home', section: 'trustedBy', key: 'name_5',  value: 'Hospital Clínic', type: 'text', sortOrder: 7 },
    { page: 'home', section: 'trustedBy', key: 'name_6',  value: 'Aga Khan Univ.', type: 'text', sortOrder: 8 },
    { page: 'home', section: 'trustedBy', key: 'logo_1',  value: '', type: 'image', sortOrder: 9 },
    { page: 'home', section: 'trustedBy', key: 'logo_2',  value: '', type: 'image', sortOrder: 10 },
    { page: 'home', section: 'trustedBy', key: 'logo_3',  value: '', type: 'image', sortOrder: 11 },
    { page: 'home', section: 'trustedBy', key: 'logo_4',  value: '', type: 'image', sortOrder: 12 },
    { page: 'home', section: 'trustedBy', key: 'logo_5',  value: '', type: 'image', sortOrder: 13 },
    { page: 'home', section: 'trustedBy', key: 'logo_6',  value: '', type: 'image', sortOrder: 14 },

    // HOME — StatsBand
    { page: 'home', section: 'statsBand', key: 'eyebrow',       value: 'By the numbers', type: 'text', sortOrder: 1 },
    { page: 'home', section: 'statsBand', key: 'title',         value: 'A measure of our standards.', type: 'text', sortOrder: 2 },
    { page: 'home', section: 'statsBand', key: 'stat_1_number', value: '40', type: 'text', sortOrder: 3 },
    { page: 'home', section: 'statsBand', key: 'stat_1_suffix', value: '+', type: 'text', sortOrder: 4 },
    { page: 'home', section: 'statsBand', key: 'stat_1_label',  value: 'Countries served worldwide', type: 'text', sortOrder: 5 },
    { page: 'home', section: 'statsBand', key: 'stat_2_number', value: '1,200', type: 'text', sortOrder: 6 },
    { page: 'home', section: 'statsBand', key: 'stat_2_suffix', value: '+', type: 'text', sortOrder: 7 },
    { page: 'home', section: 'statsBand', key: 'stat_2_label',  value: 'Instrument types in catalogue', type: 'text', sortOrder: 8 },
    { page: 'home', section: 'statsBand', key: 'stat_3_number', value: '10k', type: 'text', sortOrder: 9 },
    { page: 'home', section: 'statsBand', key: 'stat_3_suffix', value: '/mo', type: 'text', sortOrder: 10 },
    { page: 'home', section: 'statsBand', key: 'stat_3_label',  value: 'Instruments shipped', type: 'text', sortOrder: 11 },
    { page: 'home', section: 'statsBand', key: 'stat_4_number', value: '25', type: 'text', sortOrder: 12 },
    { page: 'home', section: 'statsBand', key: 'stat_4_suffix', value: 'yr', type: 'text', sortOrder: 13 },
    { page: 'home', section: 'statsBand', key: 'stat_4_label',  value: 'Warranty on every instrument', type: 'text', sortOrder: 14 },

    // HOME — Testimonials heading
    { page: 'home', section: 'testimonials', key: 'eyebrow',  value: 'Surgeon Testimonials', type: 'text', sortOrder: 1 },
    { page: 'home', section: 'testimonials', key: 'title',    value: 'Trusted by professionals', type: 'text', sortOrder: 2 },
    { page: 'home', section: 'testimonials', key: 'subtitle', value: 'Hear from the surgeons who choose SurgiPro for critical procedures.', type: 'text', sortOrder: 3 },

    // SHOP — Hero image
    { page: 'shop', section: 'hero', key: 'image', value: 'https://images.unsplash.com/photo-1666214280557-f1b5022eb634?w=1600&auto=format&fit=crop&q=80', type: 'image', sortOrder: 3 },

    // GLOBAL — Topbar
    { page: 'global', section: 'topbar', key: 'phone',         value: '+92 52 123 4567', type: 'text', sortOrder: 1 },
    { page: 'global', section: 'topbar', key: 'shippingShort', value: 'Free worldwide shipping $500+', type: 'text', sortOrder: 2 },

    // GLOBAL — Mega menu
    { page: 'global', section: 'megaMenu', key: 'featuredImage',    value: 'https://images.unsplash.com/photo-1631815587646-b85a1bb027e1?w=800&auto=format&fit=crop&q=80', type: 'image', sortOrder: 1 },
    { page: 'global', section: 'megaMenu', key: 'featuredAlt',      value: 'Featured collection', type: 'text', sortOrder: 2 },
    { page: 'global', section: 'megaMenu', key: 'featuredEyebrow',  value: 'Featured', type: 'text', sortOrder: 3 },
    { page: 'global', section: 'megaMenu', key: 'featuredTitle',    value: 'General Surgery Collection', type: 'text', sortOrder: 4 },
    { page: 'global', section: 'megaMenu', key: 'featuredSubtitle', value: 'The essentials every OR relies on.', type: 'text', sortOrder: 5 },

    // GLOBAL — Mobile nav
    { page: 'global', section: 'mobileNav', key: 'footerText',   value: 'Precision surgical instruments.', type: 'text', sortOrder: 1 },
    { page: 'global', section: 'mobileNav', key: 'footerAccent', value: 'Est. 2014  ·  ISO 13485', type: 'text', sortOrder: 2 },

    // GLOBAL — Footer (additional keys)
    { page: 'global', section: 'footer', key: 'address',        value: 'Industrial Area, Sialkot 51310, Pakistan', type: 'text', sortOrder: 3 },
    { page: 'global', section: 'footer', key: 'phone',          value: '+92 52 123 4567', type: 'text', sortOrder: 4 },
    { page: 'global', section: 'footer', key: 'email',          value: 'info@surgipro.com', type: 'text', sortOrder: 5 },
    { page: 'global', section: 'footer', key: 'newsletterText', value: 'Monthly updates — new instruments, technique guides, offers.', type: 'text', sortOrder: 6 },

    // GLOBAL — Socials
    { page: 'global', section: 'socials', key: 'instagram_url', value: '#', type: 'text', sortOrder: 1 },
    { page: 'global', section: 'socials', key: 'facebook_url',  value: '#', type: 'text', sortOrder: 2 },
    { page: 'global', section: 'socials', key: 'linkedin_url',  value: '#', type: 'text', sortOrder: 3 },
    { page: 'global', section: 'socials', key: 'youtube_url',   value: '#', type: 'text', sortOrder: 4 },

    // Gallery images for home page
    { page: 'home', section: 'gallery_1', key: 'image', value: 'https://images.unsplash.com/photo-1688565631957-0306970fdd74?w=600&auto=format', type: 'image', sortOrder: 1 },
    { page: 'home', section: 'gallery_1', key: 'alt',   value: 'Surgical instruments on sterile tray', type: 'text', sortOrder: 2 },
    { page: 'home', section: 'gallery_2', key: 'image', value: 'https://images.unsplash.com/photo-1690306815542-3c0e7b85e996?w=600&auto=format', type: 'image', sortOrder: 1 },
    { page: 'home', section: 'gallery_2', key: 'alt',   value: 'Precision forceps close-up', type: 'text', sortOrder: 2 },
    { page: 'home', section: 'gallery_3', key: 'image', value: 'https://images.unsplash.com/photo-1668453598237-27098d2575ac?w=600&auto=format', type: 'image', sortOrder: 1 },
    { page: 'home', section: 'gallery_3', key: 'alt',   value: 'Scissors and clamps arrangement', type: 'text', sortOrder: 2 },
    { page: 'home', section: 'gallery_4', key: 'image', value: 'https://images.unsplash.com/photo-1786840084791-dc9d60a75489?w=600&auto=format', type: 'image', sortOrder: 1 },
    { page: 'home', section: 'gallery_4', key: 'alt',   value: 'Scalpel handles and blades', type: 'text', sortOrder: 2 },
  ];

  await PageContent.bulkCreate(content);
  console.log('✔ Page content created');

  /* ── Store Settings ── */
  const storeSettings = [
    { key: 'storeName', value: 'SurgiPro', type: 'text' },
    { key: 'storeTagline', value: 'Professional Surgical Instruments', type: 'text' },
    { key: 'storeLogo', value: '', type: 'image' },
    { key: 'storeFavicon', value: '', type: 'text' },
    { key: 'storeEmail', value: 'info@surgipro.com', type: 'text' },
    { key: 'storePhone', value: '+92 52 123 4567', type: 'text' },
    { key: 'storeAddress', value: 'Industrial Area, Sialkot 51310, Pakistan', type: 'text' },
    { key: 'storeCurrency', value: 'USD', type: 'text' },
    { key: 'storeCurrencySymbol', value: '$', type: 'text' },
    { key: 'freeShippingThreshold', value: '100', type: 'text' },
    { key: 'returnPolicy', value: 'Not satisfied? Return within 30 days for a full refund. Items must be unused and in original packaging.', type: 'text' },
    { key: 'shippingPolicy', value: 'Free worldwide shipping on orders over $100. Express delivery available. Orders processed within 1-2 business days.', type: 'text' },
    { key: 'warrantyPolicy', value: 'All instruments come with a lifetime warranty against manufacturing defects. Free sharpening service included for the first year.', type: 'text' },
    { key: 'privacyPolicy', value: 'We respect your privacy. Personal information collected during checkout is used solely to process and deliver your order. We do not sell or share your data with third parties. For questions, contact our support team.', type: 'text' },
    { key: 'termsAndConditions', value: 'By placing an order, you agree to our terms. All products are subject to availability. Prices may change without notice. We reserve the right to cancel orders due to pricing errors or stock issues. See our return and warranty policies for post-purchase terms.', type: 'text' },
    { key: 'socialInstagram', value: '#', type: 'text' },
    { key: 'socialFacebook', value: '#', type: 'text' },
    { key: 'socialLinkedin', value: '#', type: 'text' },
    { key: 'socialYoutube', value: '#', type: 'text' },
    { key: 'loginRequiredForCart', value: 'true', type: 'boolean' },
    { key: 'primaryColor', value: '#0d4f4f', type: 'text' },
    { key: 'accentColor', value: '#c8a97e', type: 'text' },
  ];
  await StoreSetting.bulkCreate(storeSettings);
  console.log('✔ Store settings created');

  /* ── Homepage Sections ── */
  const homepageSections = [
    { sectionKey: 'hero', title: 'Hero Banner', type: 'hero', sortOrder: 0, enabled: true },
    { sectionKey: 'trusted_by', title: 'Trusted By', type: 'trusted_by', sortOrder: 1, enabled: true },
    { sectionKey: 'categories', title: 'Shop by Category', type: 'category_products', sortOrder: 2, enabled: true, config: JSON.stringify({ showCategoryGrid: true }) },
    { sectionKey: 'bestsellers', title: 'Bestselling Instruments', type: 'featured', filterBadge: 'Bestseller', sortOrder: 3, enabled: true, maxProducts: 12 },
    { sectionKey: 'scissors_shears', title: 'Scissors & Shears', type: 'category_products', categoryId: categories['Scissors & Shears'].id, sortOrder: 4, enabled: true, maxProducts: 12 },
    { sectionKey: 'craft_story', title: 'Our Quality', type: 'craft_story', sortOrder: 5, enabled: true },
    { sectionKey: 'forceps_clamps', title: 'Forceps & Clamps', type: 'category_products', categoryId: categories['Forceps & Clamps'].id, sortOrder: 6, enabled: true, maxProducts: 12 },
    { sectionKey: 'stats_band', title: 'By The Numbers', type: 'stats', sortOrder: 7, enabled: true },
    { sectionKey: 'featured_collection', title: 'Featured Collection', type: 'featured', filterFeatured: true, sortOrder: 8, enabled: true, maxProducts: 12 },
    { sectionKey: 'retractors', title: 'Retractors', type: 'category_products', categoryId: categories['Retractors'].id, sortOrder: 9, enabled: true, maxProducts: 12 },
    { sectionKey: 'scalpels_blades', title: 'Scalpels & Blades', type: 'category_products', categoryId: categories['Scalpels & Blades'].id, sortOrder: 10, enabled: true, maxProducts: 12 },
    { sectionKey: 'process', title: 'Our Process', type: 'process', sortOrder: 11, enabled: true },
    { sectionKey: 'needle_holders', title: 'Needle Holders', type: 'category_products', categoryId: categories['Needle Holders'].id, sortOrder: 12, enabled: true, maxProducts: 12 },
    { sectionKey: 'diagnostic_tools', title: 'Diagnostic Tools', type: 'category_products', categoryId: categories['Diagnostic Tools'].id, sortOrder: 13, enabled: true, maxProducts: 12 },
    { sectionKey: 'general_surgery', title: 'General Surgery Set', type: 'collection', collectionId: collections['General Surgery Set'].id, sortOrder: 14, enabled: true, maxProducts: 12 },
    { sectionKey: 'microsurgery', title: 'Microsurgery Kit', type: 'collection', collectionId: collections['Microsurgery Kit'].id, sortOrder: 15, enabled: true, maxProducts: 12 },
    { sectionKey: 'new_arrivals', title: 'New Arrivals', type: 'featured', filterBadge: 'New', sortOrder: 16, enabled: true, maxProducts: 12 },
    { sectionKey: 'testimonials', title: 'Surgeon Testimonials', type: 'testimonials', sortOrder: 17, enabled: true },
    { sectionKey: 'sale_items', title: 'On Sale', type: 'featured', filterBadge: 'Sale', sortOrder: 18, enabled: true, maxProducts: 12 },
    { sectionKey: 'gallery', title: 'Lifestyle Gallery', type: 'gallery', sortOrder: 19, enabled: true },
    { sectionKey: 'promises', title: 'Our Promises', type: 'promises', sortOrder: 20, enabled: true },
    { sectionKey: 'newsletter', title: 'Newsletter', type: 'newsletter', sortOrder: 21, enabled: true },
  ];
  await HomepageSection.bulkCreate(homepageSections);
  console.log('✔ Homepage sections created');

  /* ── Newsletter sample ── */
  await NewsletterSubscriber.bulkCreate([
    { email: 'dr.ahmed@example.com' },
    { email: 'clinic.orders@example.com' },
  ]);
  console.log('✔ Sample newsletter subscribers created');

  console.log('\n🌱 Seed complete!');
  console.log(`   Admin: ${process.env.ADMIN_EMAIL || 'admin@surgipro.com'}`);
  console.log(`   Pass:  ${process.env.ADMIN_PASSWORD || 'Admin@123456'}`);
  process.exit(0);
}

run().catch((err) => {
  console.error('✖ Seed failed:', err);
  process.exit(1);
});
