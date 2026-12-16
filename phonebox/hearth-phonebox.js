#!/usr/bin/env node
'use strict';
/* Pushes your Hearth household to a PhoneBox panel running on this computer (https://github.com/ersinkoc/phonebox).
   First run:  node hearth-phonebox.js setup     (asks for the server address and household code, then shows a 6-digit pairing code
                                                    to approve in Hearth: Household > Accounts > Pair a TV)
   Hub only (no PhoneBox on that computer): PHONEBOX=off node hearth-phonebox.js
   Then:       node hearth-phonebox.js           (pushes every minute; stop it with Ctrl+C or run it as a service)
   Values appear in PhoneBox "Pushed value" widgets with these keys:
     hearth-today (today's schedule, then the next 5 days; HEARTH_DAYS changes it, list style) · hearth-tasks (due tasks) · hearth-groceries (shopping list) · hearth-next (next event)
     hearth-<name> for each family member (their day).
   The Hearth sign-in is stored in ~/.config/hearth-phonebox/conf.json (readable only by you). It is a view-only account. */
const fs = require('fs'), os = require('os'), path = require('path'), readline = require('readline');
const pd = s => { const [a, b, c] = s.split('-').map(Number); return new Date(a, b - 1, c); };
/* copied from server/board.js so this folder works on its own */
function matches(ev, ds) {
  if (ds < ev.date) return false;
  if (ev.until && ds > ev.until) return false;
  if (ev.skip && ev.skip.includes(ds)) return false;
  const d = pd(ds), dow = d.getDay();
  switch (ev.repeat || 'none') {
    case 'none': return ds === ev.date;
    case 'daily': return true;
    case 'weekdays': return dow >= 1 && dow <= 5;
    case 'weekly': return ((ev.days && ev.days.length) ? ev.days : [pd(ev.date).getDay()]).includes(dow);
    case 'monthly': return d.getDate() === pd(ev.date).getDate();
  }
  return false;
}

const DIR = path.join(os.homedir(), '.config', 'hearth-phonebox'), CONF = path.join(DIR, 'conf.json');
const PB = process.env.PHONEBOX || 'http://127.0.0.1:8765';
const pad = n => String(n).padStart(2, '0');
const mins = s => { const [h, m] = String(s || '0:0').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
const t12 = m => { let h = Math.floor(m / 60) % 24; const mm = m % 60, ap = h >= 12 ? 'pm' : 'am'; h = h % 12 || 12; return mm ? `${h}:${pad(mm)} ${ap}` : `${h} ${ap}`; };
const live = l => (l || []).filter(x => x && !x.del);
const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'person';
const ask = q => new Promise(r => { const i = readline.createInterface({ input: process.stdin, output: process.stdout }); i.question(q, a => { i.close(); r(a.trim()); }); });
const post = (url, body, hdr) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...hdr }, body: JSON.stringify(body) });

async function setup() {
  const server = (process.env.HEARTH_SERVER || await ask('Hearth server address (e.g. https://family.example.com): ')).replace(/\/+$/, '');
  const code = process.env.HEARTH_CODE || await ask('6-digit household code: ');
  let r = await post(server + '/api/pair/start', { code }); const s = await r.json();
  if (!r.ok) throw new Error(s.error || s.message || 'Could not start pairing.');
  console.log(`\nIn Hearth, open Household > Accounts > Pair a TV and enter:  ${s.pin}\n(waiting up to 10 minutes)`);
  for (let i = 0; i < 200; i++) {
    await new Promise(r => setTimeout(r, 3000));
    r = await post(server + '/api/pair/poll', { id: s.id, secret: s.secret }); const j = await r.json();
    if (!r.ok) throw new Error(j.error || j.message || 'Pairing expired. Run setup again.');
    if (j.status === 'ok') {
      fs.mkdirSync(DIR, { recursive: true, mode: 0o700 });
      fs.writeFileSync(CONF, JSON.stringify({ server, code, token: j.token }), { mode: 0o600 });
      console.log('Paired. Run: node hearth-phonebox.js'); return;
    }
  }
  throw new Error('Timed out waiting for approval.');
}

let hub = null;
const HUB_PORT = +process.env.HEARTH_HUB_PORT || 8790, HUB_HOST = process.env.HEARTH_HUB_HOST || '127.0.0.1';
const startHub = () => require('http').createServer((req, res) => {
  const u = req.url.split('?')[0];
  if (u === '/data.json') { res.writeHead(hub ? 200 : 503, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); return res.end(JSON.stringify(hub || {})); }
  if (u === '/' || u === '/index.html') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(fs.readFileSync(path.join(__dirname, 'hub.html'))); }
  res.writeHead(404); res.end();
}).on('error', e => console.error('Hub page unavailable:', e.message)).listen(HUB_PORT, HUB_HOST, () => console.log(`Hub page: http://${HUB_HOST}:${HUB_PORT}/`));
const push = (key, o, ttl = 300) => PB === 'off' ? null : fetch(`${PB}/api/push/${key}?ttl=${ttl}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(o) }).catch(() => {});
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function build(db) {
  const now = new Date(), today = ymd(now), nowMin = now.getHours() * 60 + now.getMinutes();
  const members = live(db.members), who = id => (members.find(m => m.id === id) || {}).name || '';
  const evs = live(db.events).filter(e => matches(e, today)).sort((a, b) => (e => e)(a.allDay ? -1 : mins(a.start)) - (b.allDay ? -1 : mins(b.start)));
  const when = e => e.allDay ? 'All day' : t12(mins(e.start));
  const line = e => ({ label: `${when(e)}  ${e.title}`, value: (e.members || []).map(who).filter(Boolean).join(', ') });
  const out = {};
  const DAYS = Math.max(0, Math.min(14, +process.env.HEARTH_DAYS || 5)), ahead = [];
  for (let i = 1; i <= DAYS; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i), ds = ymd(d);
    const list = live(db.events).filter(e => matches(e, ds)).sort((a, b) => (a.allDay ? -1 : mins(a.start)) - (b.allDay ? -1 : mins(b.start)));
    if (!list.length) continue;
    ahead.push({ label: (i === 1 ? 'Tomorrow, ' : '') + d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }), value: '', level: 'ok' }, ...list.map(line));
  }
  out['hearth-today'] = { title: 'Today', value: String(evs.length), unit: evs.length === 1 ? 'event' : 'events',
    items: [...(evs.length ? evs.map(line) : [{ label: 'Nothing scheduled today' }]), ...ahead] };
  const upcoming = evs.find(e => !e.allDay && mins(e.start) >= nowMin);
  out['hearth-next'] = upcoming ? { title: 'Next up', value: t12(mins(upcoming.start)), sub: upcoming.title } : { title: 'Next up', value: 'Nothing more today' };
  const tasks = live(db.tasks).filter(t => !t.done && t.due && t.due <= today);
  const tw = t => (t.memberIds && t.memberIds.length ? t.memberIds : [t.memberId]).filter(Boolean);
  out['hearth-tasks'] = { title: 'To do', value: String(tasks.length), unit: 'due', level: tasks.some(t => t.due < today) ? 'warn' : 'ok',
    items: tasks.map(t => ({ label: t.title, value: tw(t).map(who).join(', ') || 'Anyone', level: t.due < today ? 'warn' : undefined })) };
  const need = live(db.groceries).filter(g => !g.done);
  out['hearth-groceries'] = { title: 'Groceries', value: String(need.length), unit: 'to buy', items: need.map(g => ({ label: g.name, value: g.qty ? String(g.qty) : '' })) };
  // Month calendar for the Custom HTML widget (calendar-widget.html): this month and the next, one entry per event per day.
  const first = new Date(now.getFullYear(), now.getMonth(), 1), last = new Date(now.getFullYear(), now.getMonth() + 2, 0), cal = {};
  for (let d = new Date(first); d <= last; d.setDate(d.getDate() + 1)) {
    const ds = ymd(d), list = live(db.events).filter(e => matches(e, ds)).sort((a, b) => (a.allDay ? -1 : mins(a.start)) - (b.allDay ? -1 : mins(b.start)));
    if (list.length) cal[ds] = list.map(e => ({ t: e.allDay ? '' : t12(mins(e.start)), n: e.title, c: ((e.members || []).map(id => members.find(m => m.id === id)).filter(Boolean)[0] || {}).color || '#8D8D96', w: (e.members || []).map(who).filter(Boolean).join(', ') }));
  }
  out['hearth-cal'] = { value: now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }), sub: evs.length ? `${evs.length} ${evs.length === 1 ? 'event' : 'events'} today` : 'Nothing today', title: 'Calendar', today, cal, members: members.map(m => ({ n: m.name, c: m.color })) };
  for (const m of members) {
    const mine = evs.filter(e => (e.members || []).includes(m.id)), due = tasks.filter(t => tw(t).includes(m.id));
    out['hearth-' + slug(m.name)] = { title: m.name, value: String(mine.length), unit: mine.length === 1 ? 'event' : 'events', color: m.color,
      items: [...mine.map(e => ({ label: `${when(e)}  ${e.title}` })), ...due.map(t => ({ label: 'To do: ' + t.title, level: t.due < today ? 'warn' : undefined }))] };
  }
  out._hub = { cal: out['hearth-cal'], tasks: tasks.map(t => ({ n: t.title, w: tw(t).map(who).join(', ') || 'Anyone', late: t.due < today })), groceries: need.map(g => g.name) };
  return out;
}

async function once(c) {
  const r = await fetch(`${c.server}/api/h/${c.code}`, { headers: { Authorization: 'Bearer ' + c.token } });
  if (r.status === 401 || r.status === 404) { console.error('Hearth signed this display out. Run setup again.'); process.exit(2); }
  if (!r.ok) throw new Error('Hearth answered ' + r.status);
  const { db } = await r.json();
  const all = build(db); hub = all._hub; delete all._hub;
  for (const [k, v] of Object.entries(all)) await push(k, v);
}

(async () => {
  if (process.argv[2] === 'setup') return setup();
  let c; try { c = JSON.parse(fs.readFileSync(CONF, 'utf8')); } catch { console.error('Not set up yet. Run: node hearth-phonebox.js setup'); process.exit(1); }
  if (process.argv[2] !== 'once') startHub();
  for (;;) { try { await once(c); } catch (e) { console.error(new Date().toISOString(), e.message); } if (process.argv[2] === 'once') return; await new Promise(r => setTimeout(r, 60000)); }
})().catch(e => { console.error(e.message); process.exit(1); });
