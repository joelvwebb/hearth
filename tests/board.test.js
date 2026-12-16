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

test('board celebrates a birthday today, counts down to the next one, and shows a recipe as dinner', () => {
  const d2 = {
    members: [{ id: 'm1', name: 'Maya', color: '#2F6FED', birthday: '2014-12-14' }, { id: 'm2', name: 'Sam', color: '#D6336C', birthday: '1990-12-20' }],
    events: [], tasks: [], meals: [{ id: 'd', date: '2026-12-14', slot: 'dinner', text: '', recipeId: 'r1' }, { id: 'b', date: '2026-12-14', slot: 'breakfast', text: 'Oatmeal' }],
    recipes: [{ id: 'r1', title: 'Sheet-pan chicken' }], occasions: [],
  };
  const html = render(d2, 'Home', { tz: 'UTC', now: '2026-12-14T15:00:00Z' });
  assert.match(html, /Happy birthday, Maya!/);
  assert.match(html, /Sam&#39;s birthday in 6 days|Sam's birthday in 6 days/);
  assert.ok(!html.includes('Sheet-pan chicken'));           // the party banner takes the dinner line on the day
  assert.match(render({ ...d2, members: [d2.members[1]] }, 'Home', { tz: 'UTC', now: '2026-12-14T15:00:00Z' }), /Sheet-pan chicken/);  // and a recipe shows by name otherwise
  assert.ok(!html.includes('Oatmeal'));                     // only dinner is shown
});
