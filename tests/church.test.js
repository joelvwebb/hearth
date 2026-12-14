const test = require('node:test'), assert = require('node:assert/strict');
const H = require('./shim')('church.js');
const names = ds => H.obs(ds).map(o => o.name || o.n || String(o.label || ''));
const has = (ds, re) => assert.ok(names(ds).some(n => re.test(n)), `${ds}: expected ${re} in ${JSON.stringify(names(ds))}`);

test('Easter dates (Western computus)', () => {
  const E = y => { const d = H.easter(y); return d instanceof Date ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : String(d); };
  assert.equal(E(2024), '2024-03-31');
  assert.equal(E(2025), '2025-04-20');
  assert.equal(E(2026), '2026-04-05');
  assert.equal(E(2027), '2027-03-28');
  assert.equal(E(2038), '2038-04-25');
});

test('fixed and moveable days land where the Prayer Book puts them', () => {
  has('2026-12-25', /Christmas/i);
  has('2026-11-29', /Advent/i);        // Advent Sunday 2026
  has('2026-04-05', /Easter/i);
  has('2026-05-14', /Ascension/i);     // Easter + 39
  has('2026-05-24', /Whit|Pentecost/i);
  has('2026-05-31', /Trinity/i);
  has('2026-02-18', /Ash Wednesday/i); // Easter - 46
});

test('Sundays are named for their place in the year', () => {
  has('2026-12-13', /Third Sunday of Advent/i);
  has('2027-02-14', /Lent/i);
});
