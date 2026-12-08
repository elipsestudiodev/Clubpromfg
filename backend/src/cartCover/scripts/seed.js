const slugify = require('slugify');
const env = require('../config/env');
const db = require('../db');

const DATA = require('./products-data.json');

const ENCLOSURES = new Set(['e-z-go-txt-cabana-bag-cover','the-golf-car-cooler','3-x-4-yamaha','club-car-precedent-rail-enclosure','3-x-4-universal-enclosure-2','the-hoodie-universal-enclosure-e-z-go','3-x-4-g22-gps-enclosure','3x4-yamaha-drive-drive2-enclosure','hoodie-yamaha-drive-drive2-enclosure','3-x-4-precedent-enclosure','3-sided-enclosure-txt-1996-2013','3-sided-enclosure-txt-2014-present','3-sided-enclosure-rxv','3-sided-yamaha-drive-2006-2016','3-sided-yamaha-drive2-2017-present','3-sided-precedent-enclosure','umax-hoodie-enclosure','carryall-502-hoodie-enclosure','carryall-hoodie-enclosure','4-passenger-txt-shuttle-22','divot-station','ranger-protector','ranger-protector-yamaha']);
const ACCESSORIES = new Set(['e-z-go-txt-cabana-bag-cover','e-z-go-rxv-cabana-bag-cover','club-car-precedent-cabana-bag-cover','yamaha-drive-drive2-cabana-bag-cover','the-golf-car-cooler','divot-station','quiksand-bottle','quiksand-dual-bottle-kit','iron-maid-club-cleaner','e-z-go-glove-box-kit-for-rxv','sand-and-speed-bottle','smart-wheel','storage-cover-2-passenger','ranger-protector','ranger-protector-yamaha','jam-cleats']);
const MODELS = ['Club Car', 'E-Z-GO', 'Universal', 'Yamaha'];
const COLOR_TERMS = ['Beige', 'Black', 'Tan', 'Forest Green', 'Navy', 'Red'];
const attr = (p, re) => (p.attributes.find(([n]) => re.test(n)) || [])[1] || '';
const split = (v) => v.split(',').map((x) => x.trim()).filter(Boolean);

const FAQS = [
  ['How long before I receive my order?', 'Most orders are shipped within 2-3 business days. We ship out of New York and Georgia, so transit time will vary dependent upon your location.'],
  ['How are my orders shipped?', 'We use UPS Ground for the majority of our shipments. Some orders will ship USPS. If an expedited method of delivery is needed, please contact us directly for estimated freight quotes.'],
  ['If I need an order ASAP, like Next Day Air delivery, how do I do that?', 'For Next Day Air or any other expedited service, please contact us directly for a freight quote and to place your order.'],
  ['Do you ship Internationally?', 'Yes, we sure do. Please contact us directly for freight quotes. Be sure to include your shipping address and the product you are interested in. That will help us expedite a freight quote to you.'],
  ['If I need parts for a product, how do I order those?', 'Please contact us directly with a good description of what you need. Be sure to let us know which product you need the part for.'],
  ['If I have a defect in my product, what do I do?', 'Please email us with the product you have and a description of the problem. If you can send pictures of the issue, that will certainly helps us diagnose it. This will result in us either repairing the product or replacing it.'],
  ['My cover is 5 years old, still in great shape, but one of the zippers has gone bad. Can you repair that?', 'Yes, we can replace zippers for you. It is $20 per zipper replacement. Please contact to arrange a Return Authorization.'],
  ['Will I receive tracking information for my order?', 'Yes, once your order is processed for shipment, you’ll receive an automated email from UPS. This will go to the email address provided at checkout.'],
  ['Will the Universal cover fit on a Yamaha? Or will the Yamaha cover fit on an E-Z-GO or Club Car?', 'No, for both questions. The Yamaha top, 2005-Present, is about 10” longer and a little bit wider than the E-Z-GO or Club Car tops. The Universal won’t fit over the Yamaha and the Yamaha will be way too big for the other models.'],
  ['I’m having a tough time deciding which cover I want for my golf cart. Do you have any more info?', 'Please contact us anytime with questions. Our experts are knowledgeable and can help assess your situation and lead down the right cart path!'],
];

const V = 'https://cartcovers.com/wp-content/uploads/2018/11/';
const VIDEOS = [
  ['Yamaha Encompass Enclosure Installation', 'Yamaha-Encompass-Enclosure-Installation-1.mp4'],
  ['Club Car Precedent Encompass Enclosure Installation', 'Club-Car-Precedent-Encompass-Enclosure-Installation.mp4'],
  ['E-Z-GO RXV Encompass Golf Car Enclosure Installation', 'E-Z-GO-RXV-Encompass-Golf-Car-Enclosure-Installation.mp4'],
  ['Encompass Golf Car Enclosure-Door Adjustments and helpful hints', 'Encompass-Golf-Car-Enclosure-Door-Adjustments-and-helpful-hints.mp4'],
  ['Great For Golf And Community Living', 'Encompass-Golf-Car-Cab-Enclosure-Great-for-Golf-and-Community-Living.mp4'],
  ['The Encompass Enclosure in action at Caledonia Golf & Fish Club', 'The-Encompass-Enclosure-in-action-at-Caledonia-Golf-Fish-Club.mp4'],
];

const PAGES = require('./pages-data');

async function run() {
  // Only bootstrap the first admin. Once an admin exists, credentials are managed in Admin → Account,
  // so a changed email/password must not be re-created from ADMIN_EMAIL/ADMIN_PASSWORD on restart.
  if (env.adminEmail && env.adminPassword) {
    if (!(await db.users.count())) {
      await db.users.create({ name: 'Admin', email: env.adminEmail, password: env.adminPassword });
      console.log(`[seed] admin created: ${env.adminEmail}`);
    }
  }
  if ((await db.products.counts()).total) return console.log('[seed] catalog exists - skipping');

  const mk = (name, extra = {}) => db.categories.create({ name, slug: slugify(name, { lower: true, strict: true }), ...extra });
  const enclosures = await mk('Enclosures', { order: 1, description: 'Roll-up door enclosures with our patented roll-away shield, designed to fit almost any cart.' });
  const accessories = await mk('Accessories', { order: 2, description: 'Protect your gear, stay hydrated, and more with our expansive selection of useful accessories.' });
  const sub_ = {};
  for (const [i, n] of ['Club Car', 'E-Z-GO', 'Yamaha'].entries()) sub_[n] = await mk(n, { parent: enclosures._id, order: i });

  let pop = DATA.length;
  await db.products.insertMany(
    DATA.map((p) => {
      const cartModels = split(attr(p, /^model$/i)).filter((x) => MODELS.includes(x));
      const sub = cartModels.length === 1 && sub_[cartModels[0]] ? [sub_[cartModels[0]]._id] : [];
      const cats = [];
      if (ENCLOSURES.has(p.slug)) cats.push(enclosures._id, ...sub);
      if (ACCESSORIES.has(p.slug)) cats.push(accessories._id);
      const colorOptions = split(attr(p, /^color$/i));
      const long = p.paragraphs.filter((t) => t.length > 160);
      return {
        slug: p.slug,
        name: p.name,
        price: p.price,
        regularPrice: p.regularPrice,
        images: p.images,
        categories: cats,
        cartModels,
        colors: colorOptions.filter((c) => COLOR_TERMS.includes(c)),
        colorOptions: p.slug.includes('3-sided-precedent') ? ['Beige', 'Black'] : colorOptions,
        attributes: p.attributes.map(([name, value]) => ({ name, value })),
        salesSheet: p.salesSheet,
        features: p.features.length ? p.features : p.paragraphs.filter((t) => t.length <= 160),
        description: long.join('\n\n'),
        shortDescription: (p.paragraphs[0] || '').slice(0, 300),
        popularity: pop--,
      };
    })
  );
  await db.faqs.insertMany(FAQS.map(([question, answer], order) => ({ group: 'FAQs', question, answer, order })));
  await db.videos.insertMany(VIDEOS.map(([title, file], order) => ({ title, order, url: V + file })));
  await db.pages.insertMany(PAGES);
  console.log(`[seed] catalog seeded: ${DATA.length} products`);
}

module.exports = { run };

if (require.main === module) {
  db.connect()
    .then(run)
    .then(() => process.exit(0))
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}
