const { z } = require('zod');

// Site-wide editable content stored in the `settings` collection/table as { key, value }.
// Defaults live in the storefront (frontend/lib/homeContent.js): a missing key means "use the defaults".

const link = z.string().trim().max(300).refine((v) => v.startsWith('/') || /^https:\/\//i.test(v), 'Use a site path like /shop or an https:// URL');
const image = z.string().trim().min(1, 'Add an image').max(500).refine((v) => v.startsWith('/') || /^https:\/\//i.test(v), 'Must be an uploaded image or an https:// URL');

const homeSchema = z.object({
  videoPoster: image,
  hero: z.object({
    heading: z.string().trim().min(1, 'Heading is required').max(200),
    text: z.string().trim().max(300).default(''),
    buttonLabel: z.string().trim().min(1, 'Button text is required').max(40),
    buttonLink: link,
    slides: z.array(z.object({ image, alt: z.string().trim().max(150).default('') })).min(1, 'Add at least one slide').max(10),
  }),
  steps: z.object({
    title: z.string().trim().min(1, 'Title is required').max(100),
    items: z.array(z.object({
      icon: z.string().trim().max(500).default(''), // an emoji, or an image URL
      title: z.string().trim().min(1, 'Title is required').max(80),
      text: z.string().trim().max(200).default(''),
    })).length(3),
  }),
  tiles: z.array(z.object({
    image,
    title: z.string().trim().min(1, 'Title is required').max(80),
    text: z.string().trim().max(300).default(''),
    buttonLabel: z.string().trim().min(1, 'Button text is required').max(40),
    buttonLink: link,
  })).length(2),
}).strict();

const contactSchema = z.object({
  heading: z.string().trim().min(1, 'Heading is required').max(100),
  phone: z.string().trim().min(1, 'Phone is required').max(40).regex(/^[0-9+()\-.\s]+$/, 'Use digits, spaces and + ( ) - only'),
  email: z.string().trim().toLowerCase().email('Enter a valid email').max(200),
  thankYou: z.string().trim().max(400).default(''),
  image: z.string().trim().max(500).refine((v) => v === '' || v.startsWith('/') || /^https:\/\//i.test(v), 'Must be an uploaded image or an https:// URL').default(''),
  imageAlt: z.string().trim().max(150).default(''),
}).strict();

const oemSchema = z.object({
  groups: z.array(z.object({
    tabs: z.array(z.object({
      title: z.string().trim().min(1, 'Title is required').max(100),
      image: z.string().trim().max(500).refine((v) => v === '' || v.startsWith('/') || /^https:\/\//i.test(v), 'Must be an uploaded image or an https:// URL').default(''),
      body: z.string().trim().max(5000).default(''), // RichText: paragraphs, "- " bullets, [label](url) links
    })).min(1, 'Add at least one tab').max(15),
  })).min(1, 'Add at least one section').max(10),
}).strict();

const SETTINGS = { home: homeSchema, contact: contactSchema, oem: oemSchema };

module.exports = { SETTINGS };
