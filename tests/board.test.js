const test = require('node:test'), assert = require('node:assert/strict');
const { render, matches } = require('../server/board');

const db = {
  members: [{ id: 'm1', name: 'Alex', color: '#2F6FED' }],
  events: [
    { id: 'e1', title: 'Shift <b>', date: '2026-12-14', start: '07:30', end: '16:00', members: ['m1'], repeat: 'weekdays' },
    { id: 'e2', title: 'Old', date: '2026-12-14', start: '09:00', end: '10:00', members: ['m1'], del: true },
  ],
  tasks: [], meals: [{ id: 'd', date: '2026-12-14', text: 'Tacos' }],
};

test('weekday repeats match Monday, not Sunday', () => {
  assert.equal(matches(db.events[0], '2026-12-14'), true);  // Monday
  assert.equal(matches(db.events[0], '2026-12-13'), false); // Sunday
});

test('board shows start and end, escapes HTML, hides deleted events', () => {
  const html = render(db, 'Home', { tz: 'UTC', now: '2026-12-14T15:00:00Z' }); // a Monday
  assert.match(html, /7:30 am &ndash; 4 pm/);
  assert.ok(html.includes('Shift &lt;b&gt;') && !html.includes('Shift <b>'));
  assert.ok(!html.includes('Old'));
  assert.match(html, /Tacos/);
});

test('nothing from a weekday event shows on Sunday', () => {
  assert.ok(!render(db, 'Home', { tz: 'UTC', now: '2026-12-13T15:00:00Z' }).includes('Shift'));
});
