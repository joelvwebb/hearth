const test = require('node:test'), assert = require('node:assert/strict');
const H = require('./shim')('lectionary.js');
const title = ds => H.sundayReadings(ds).title;

test('only Sundays have readings', () => {
  assert.equal(H.sundayReadings('2026-12-14'), null); // a Monday
  assert.ok(H.sundayReadings('2026-12-13'));
});

test('Sundays map to the right occasion', () => {
  const cases = [
    ['2026-11-22', 'sunday-before-advent'],
    ['2026-11-29', 'advent-1'],
    ['2026-12-20', 'advent-4'],
    ['2026-12-27', 'christmas-1'],
    ['2027-01-03', 'octave-christmas'],
    ['2027-01-10', 'baptism-of-christ'],
    ['2027-01-17', 'epiphany-1'],
    ['2027-03-28', 'easter-day-1'],
    ['2027-05-16', 'pentecost'],
    ['2027-05-23', 'trinity-sunday'],
    ['2027-05-30', 'trinity-1'],
    ['2027-10-31', 'christ-the-king'],
  ];
  for (const [ds, id] of cases) assert.equal(H.sundayReadings(ds).id, id, ds);
});

test('readings list the five appointed parts', () => {
  const r = H.sundayReadings('2026-12-20');
  for (const part of ['Introit', 'Lesson', 'Gradual', 'Epistle', 'Gospel']) assert.match(r.note, new RegExp(part + ':'));
  assert.match(r.note, /Gospel: John 1:19-29/);
});

test('Easter Day lists both services', () => {
  const r = H.sundayReadings('2027-03-28');
  assert.match(r.note, /First service/); assert.match(r.note, /Second service/);
});

test('a year of Sunday events is one per Sunday with stable ids', () => {
  const ev = H.lectEvents('2026-12-14', '2027-12-12', ['m1']);
  assert.equal(ev.length, 52);
  assert.equal(new Set(ev.map(e => e.uid)).size, 52);
  assert.ok(ev.every(e => e.allDay && e.start === '00:00' && e.end === '23:59'));
  assert.equal(title('2027-03-28'), 'Easter Day');
});
