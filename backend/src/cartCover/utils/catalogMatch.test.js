const assert = require('node:assert/strict');
const test = require('node:test');
const { buildMatcher } = require('./catalogMatch');

const group = { id: 'group:cover', name: 'Universal Enclosure', sku: '', brand: '', model: '', color: '' };
const variants = [
  { id: 'black', name: 'Universal Enclosure', sku: 'CC-100-B', brand: '', model: '', color: 'Black' },
  { id: 'tan', name: 'Universal Enclosure', sku: 'CC-100-T', brand: '', model: '', color: 'Tan' },
];

test('matches a variant SKU before falling back to the grouped name match', () => {
  const match = buildMatcher([group], variants);

  assert.deepEqual(match({ name: 'Any title', sku: 'CC-100-T' }), { remote: variants[1], reason: 'sku' });
  assert.deepEqual(match({ name: 'Universal Enclosure', sku: '' }), { remote: group, reason: 'name' });
});

test('does not fall back to a name when the SKU is ambiguous', () => {
  const duplicateSku = [{ ...variants[0] }, { ...variants[1], id: 'tan-duplicate', sku: variants[0].sku }];
  const match = buildMatcher([group], duplicateSku);

  assert.equal(match({ name: 'Universal Enclosure', sku: 'CC-100-B' }), null);
});
