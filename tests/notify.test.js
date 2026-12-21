const test = require('node:test'), assert = require('node:assert/strict');
const { build } = require('../server/notify');

const NOW = '2026-12-14T15:00:00Z'; // Monday 3:00 pm in UTC
const t = Date.parse(NOW);
const db = {
  members: [{ id: 'm1', name: 'Alex' }],
  events: [
    { id: 'e1', title: 'Soccer', date: '2026-12-14', start: '15:20', end: '16:30', members: ['m1'] },
    { id: 'e2', title: 'Later', date: '2026-12-14', start: '19:00', members: [] },
    { id: 'e3', title: 'Gone', date: '2026-12-14', start: '15:10', del: true },
  ],
  chat: [{ id: 'c1', text: 'Dinner at 6', by: 'sam', byName: 'Sam', u: t - 60e3 }, { id: 'c2', text: 'mine', by: 'me', u: t - 1e3 }, { id: 'c3', text: 'old', by: 'sam', u: t - 30 * 36e5 }],
  suggestions: [{ id: 's1', text: 'Pizza night', by: 'kid', byName: 'Kid', status: 'open', u: t - 1e3 }, { id: 's2', text: 'A pony', by: 'me', status: 'declined', reply: 'Not this year', u: t - 1e3 }],
  tasks: [{ id: 't1', title: 'Trash', due: '2026-12-14', done: false }, { id: 't2', title: 'Done', due: '2026-12-14', done: true }],
};
const ids = r => r.items.map(i => i.id).sort();

test('chat from others only, recent only; reminders only inside the lead time', () => {
  const r = build(db, 'adult', { id: 'me' }, { tz: 'UTC', now: NOW, chat: true, ev: 30 });
  assert.deepEqual(ids(r), ['chat:c1', 'ev:e1:2026-12-14']);
  assert.match(r.items.find(i => i.kind === 'event').text, /In 20 min, 3:20 pm to 4:30 pm · Alex/);
});

test('suggestions: adults see new ones from others, authors see the reply', () => {
  assert.deepEqual(ids(build(db, 'adult', { id: 'me' }, { now: NOW, sug: true })), ['sug:s1', 'sugr:s2:declined']);
  assert.deepEqual(ids(build(db, 'kid', { id: 'kid' }, { now: NOW, sug: true })), []);
});

test('task digest waits until 8 am and is switched off by default', () => {
  assert.deepEqual(ids(build(db, 'adult', { id: 'me' }, { tz: 'UTC', now: NOW, tasks: true })), ['tasks:2026-12-14']);
  assert.deepEqual(ids(build(db, 'adult', { id: 'me' }, { tz: 'UTC', now: '2026-12-14T06:00:00Z', tasks: true })), []);
  assert.deepEqual(build(db, 'adult', { id: 'me' }, { now: NOW }).items, []);
});

test('morning briefing lists today, tasks and the weather, only after 7 am and only when asked', () => {
  const r = build(db, 'adult', { id: 'me' }, { tz: 'UTC', now: NOW, brief: true, wx: '31° Clear' });
  assert.deepEqual(ids(r), ['brief:2026-12-14']);
  assert.match(r.items[0].text, /3:20 pm Soccer, 7 pm Later[\s\S]*1 task due: Trash[\s\S]*31° Clear/);
  assert.deepEqual(ids(build(db, 'adult', { id: 'me' }, { tz: 'UTC', now: '2026-12-14T06:00:00Z', brief: true })), []);
  assert.deepEqual(build(db, 'adult', { id: 'me' }, { tz: 'UTC', now: NOW }).items, []);
});

test('next event: the soonest timed event still ahead today, only when asked', () => {
  assert.deepEqual(build(db, 'adult', { id: 'me' }, { tz: 'UTC', now: NOW, next: true }).next, { title: 'Soccer', text: '3:20 pm to 4:30 pm · Alex' });
  assert.equal(build(db, 'adult', { id: 'me' }, { tz: 'UTC', now: '2026-12-14T20:00:00Z', next: true }).next, null);
  assert.equal(build(db, 'adult', { id: 'me' }, { tz: 'UTC', now: NOW }).next, null);
});

test('check-in: a child is asked until they answer; parents hear about check-ins', () => {
  const loc = { pings: [{ id: 'p1', to: 'kid', by: 'me', byName: 'Mom', u: t - 60e3 }], checkins: [{ id: 'k1', by: 'kid', byName: 'Sam', place: 'School', u: t - 60e3 }] };
  const kid = build({ ...db, ...loc, checkins: [] }, 'kid', { id: 'kid' }, { now: NOW });
  assert.deepEqual(ids(kid), ['ping:p1']);
  assert.match(kid.items[0].title, /Mom wants to know where you are/);
  assert.deepEqual(ids(build({ ...db, ...loc, checkins: [{ id: 'k2', by: 'kid', re: 'p1', u: t }] }, 'kid', { id: 'kid' }, { now: NOW })), []);
  const mom = build({ ...db, ...loc }, 'adult', { id: 'me' }, { now: NOW });
  assert.deepEqual(ids(mom), ['ci:k1']);
  assert.match(mom.items[0].text, /School/);
});

test('a forced ping carries the force flag and who sent it, so the phone can answer by itself', () => {
  const r = build({ ...db, pings: [{ id: 'f1', to: 'kid', by: 'me', byName: 'Mom', force: true, u: t - 1e3 }] }, 'kid', { id: 'kid' }, { now: NOW });
  assert.equal(r.items[0].force, true); assert.equal(r.items[0].from, 'Mom');
});
