'use strict';
/* What should this person's phone tell them about right now? The Android app polls this every few minutes
   and shows each item once (it remembers the ids). Stateless: nothing is stored on the server. */
const { matches } = require('./board');

const pad = n => String(n).padStart(2, '0');
const mins = s => { const [h, m] = String(s || '0:0').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
const t12 = m => { let h = Math.floor(m / 60) % 24; const mm = m % 60, ap = h >= 12 ? 'pm' : 'am'; h = h % 12 || 12; return mm ? `${h}:${pad(mm)} ${ap}` : `${h} ${ap}`; };
const live = list => (list || []).filter(x => x && !x.del);
const goodZone = tz => { try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return tz; } catch { return undefined; } };
const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const HOUR = 36e5;

/** db is already role-filtered (view()). opts: tz, now, chat, sug, ev (lead minutes, 0 = off), tasks. */
function build(db, role, user, opts = {}) {
  const tz = goodZone(opts.tz || process.env.TZ), now = opts.now ? new Date(opts.now) : new Date(), t = +now;
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now).map(p => [p.type, p.value]));
  const today = `${parts.year}-${parts.month}-${parts.day}`, nowMin = +parts.hour * 60 + +parts.minute;
  const items = [];

  if (opts.chat) {
    live(db.chat).filter(m => m.by !== user.id && t - m.u < 12 * HOUR).sort((a, b) => a.u - b.u).slice(-10)
      .forEach(m => items.push({ id: 'chat:' + m.id, kind: 'chat', title: clip(m.byName || 'Family chat', 40), text: clip(m.text, 300), act: 'go:chat' }));
  }

  if (opts.sug) {
    const sugs = live(db.suggestions);
    if (role === 'admin' || role === 'adult') {
      sugs.filter(s => s.by !== user.id && (s.status || 'open') === 'open' && t - s.u < 24 * HOUR)
        .forEach(s => items.push({ id: 'sug:' + s.id, kind: 'ideas', title: 'New suggestion from ' + clip(s.byName || 'someone', 30), text: clip(s.text, 300), act: 'go:ideas' }));
    }
    sugs.filter(s => s.by === user.id && ((s.status && s.status !== 'open') || s.reply) && t - s.u < 48 * HOUR)
      .forEach(s => items.push({ id: `sugr:${s.id}:${s.status}`, kind: 'ideas', title: 'Your suggestion was ' + (s.status === 'open' ? 'answered' : s.status), text: clip(s.reply || s.text, 300), act: 'go:ideas' }));
  }

  // Location: a child is asked to check in; parents hear when someone has.
  const answered = new Set(live(db.checkins).filter(c => c.by === user.id && c.re).map(c => c.re));
  live(db.pings).filter(p => p.to === user.id && !answered.has(p.id) && t - p.u < 24 * HOUR)
    .forEach(p => items.push({ id: 'ping:' + p.id, kind: 'ping', title: clip((p.byName || 'A parent') + ' wants to know where you are', 80), text: 'Tap to check in', act: 'go:checkin', force: !!p.force, from: p.byName || '' }));
  if (role === 'admin' || role === 'adult') {
    live(db.checkins).filter(c => c.by !== user.id && t - c.u < 6 * HOUR)
      .forEach(c => items.push({ id: 'ci:' + c.id, kind: 'checkin', title: clip((c.byName || 'Someone') + ' checked in', 80), text: clip([c.place, c.note].filter(Boolean).join(' · ') || 'Tap to see where', 200), act: 'go:checkin' }));
  }

  const lead = Math.max(0, Math.min(180, +opts.ev || 0));
  if (lead) {
    const names = id => (live(db.members).find(m => m.id === id) || {}).name;
    live(db.events).filter(ev => !ev.allDay && ev.start && matches(ev, today)).forEach(ev => {
      const s = mins(ev.start), away = s - nowMin;
      if (away < 0 || away > lead) return;
      const who = (ev.members || []).map(names).filter(Boolean).join(', ');
      items.push({ id: `ev:${ev.id}:${today}`, kind: 'event', title: clip(ev.title, 80), text: `${away <= 1 ? 'Starting now' : 'In ' + away + ' min'}, ${t12(s)}${ev.end ? ' to ' + t12(mins(ev.end)) : ''}${who ? ' · ' + who : ''}`, act: 'cal:' + today });
    });
  }

  if (opts.tasks && nowMin >= 8 * 60) {
    const due = live(db.tasks).filter(x => !x.done && x.due && x.due <= today);
    if (due.length) items.push({ id: 'tasks:' + today, kind: 'tasks', title: due.length === 1 ? '1 task due today' : due.length + ' tasks due today', text: clip(due.slice(0, 4).map(x => x.title).join(', ') + (due.length > 4 ? ` and ${due.length - 4} more` : ''), 300), act: 'go:tasks' });
  }
  if (opts.brief && nowMin >= 7 * 60) {   // one morning briefing: today's events, tasks due and the weather the phone last saw
    const evs = live(db.events).filter(ev => matches(ev, today)).sort((a, b) => (a.allDay ? 0 : 1) - (b.allDay ? 0 : 1) || mins(a.start) - mins(b.start));
    const due = live(db.tasks).filter(x => !x.done && x.due && x.due <= today);
    const lines = [evs.length ? evs.slice(0, 5).map(ev => (ev.allDay || !ev.start ? '' : t12(mins(ev.start)) + ' ') + ev.title).join(', ') + (evs.length > 5 ? ` and ${evs.length - 5} more` : '') : 'Nothing on the calendar',
      due.length ? `${due.length} task${due.length > 1 ? 's' : ''} due: ` + due.slice(0, 3).map(x => x.title).join(', ') + (due.length > 3 ? '…' : '') : '', clip(opts.wx, 120)].filter(Boolean);
    items.push({ id: 'brief:' + today, kind: 'brief', title: `Today: ${evs.length} event${evs.length === 1 ? '' : 's'}, ${due.length} task${due.length === 1 ? '' : 's'} due`, text: lines.join('\n').slice(0, 400), act: 'go:today' });
  }
  let next = null;
  if (opts.next) {   // shown as a standing notification, so it also reaches phones that cannot put widgets on the lock screen
    const names = id => (live(db.members).find(m => m.id === id) || {}).name;
    const ev = live(db.events).filter(e => !e.allDay && e.start && matches(e, today) && mins(e.start) >= nowMin).sort((a, b) => mins(a.start) - mins(b.start))[0];
    if (ev) { const who = (ev.members || []).map(names).filter(Boolean).join(', '); next = { title: clip(ev.title, 80), text: `${t12(mins(ev.start))}${ev.end ? ' to ' + t12(mins(ev.end)) : ''}${who ? ' · ' + who : ''}` }; }
  }
  return { now: t, items, next };
}

module.exports = { build };
