const PAGE_SLUGS = ['our-mission', 'our-policies'];

// Image shown when a page has never had one saved (admin can replace or remove it).
const DEFAULT_PAGE_IMAGES = {
  'our-mission': 'https://cartcovers.com/wp-content/uploads/2018/10/mission.png',
};

const isEditablePage = (page) => PAGE_SLUGS.includes(page?.slug);

/** Fills `image` for pages saved before the field existed (null/undefined → default; '' = removed by admin). */
const withPageDefaults = (page) => (page ? { ...page, image: page.image ?? DEFAULT_PAGE_IMAGES[page.slug] ?? '' } : page);

module.exports = { PAGE_SLUGS, DEFAULT_PAGE_IMAGES, isEditablePage, withPageDefaults };
