'use strict';
/* Server-rendered family board: one plain HTML page, no JavaScript, for tiny displays
   (a Raspberry Pi Zero, an e-ink frame, an old tablet). Mirrors the TV screen in the web app. */

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const mins = s => { const [h, m] = String(s || '0:0').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
const t12 = m => { m = ((m % 1440) + 1440) % 1440; let h = Math.floor(m / 60); const mm = m % 60, ap = h >= 12 ? 'pm' : 'am'; h = h % 12 || 12; return mm ? `${h}:${pad(mm)} ${ap}` : `${h} ${ap}`; };
const pd = s => { const [a, b, c] = s.split('-').map(Number); return new Date(a, b - 1, c); };
const live = list => (list || []).filter(x => x && !x.del);

const goodZone = tz => { try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return tz; } catch { return undefined; } };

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

function render(db, houseName, opts = {}) {
  const tz = goodZone(opts.tz || process.env.TZ);
  const now = opts.now ? new Date(opts.now) : new Date();
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now).map(p => [p.type, p.value]));
  const today = `${parts.year}-${parts.month}-${parts.day}`, nowMin = +parts.hour * 60 + +parts.minute;
  const clock = t12(nowMin), dateLine = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'long', month: 'long', day: 'numeric' }).format(now);
  const refresh = Math.max(30, Math.min(600, +opts.refresh || 60));

  const members = live(db.members), events = live(db.events), tasks = live(db.tasks);
  const todays = events.filter(ev => matches(ev, today)).sort((a, b) => (b.allDay ? 1 : 0) - (a.allDay ? 1 : 0) || String(a.start).localeCompare(String(b.start)));
  const dm = live(db.meals).find(m => m.date === today && (m.slot || 'dinner') === 'dinner'), dr = dm && dm.recipeId && live(db.recipes).find(r => r.id === dm.recipeId);
  const dinner = dm && { text: dr ? dr.title : dm.text };
  /* birthdays and special days: today's are celebrated, the next one within two weeks gets a countdown line */
  const dayN = ds => Math.round((pd(ds) - pd(today)) / 864e5);
  const next = (ds, rep) => { const [y, mo, d] = ds.split('-').map(Number), ty = +today.slice(0, 4); if (rep === 'once') return ds >= today ? ds : null; for (const yr of [ty, ty + 1]) { const c = `${yr}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`; if (c >= today) return c; } };
  const specials = [];
  for (const m of members) if (/^\d{4}-\d\d-\d\d$/.test(m.birthday || '')) { const c = next(m.birthday, 'yearly'); if (c) specials.push({ t: m.name + "'s birthday", n: dayN(c), e: '🎂', b: m.name }); }
  for (const o of live(db.occasions)) if (/^\d{4}-\d\d-\d\d$/.test(o.date || '')) { const c = next(o.date, o.repeat); if (c) specials.push({ t: o.title, n: dayN(c), e: o.emoji || '🎉' }); }
  specials.sort((a, b) => a.n - b.n);
  const party = specials.filter(x => x.n === 0), soon = specials.find(x => x.n > 0 && x.n <= 14);
  const banner = party.length ? party.map(x => x.b ? `Happy birthday, ${x.b}!` : x.t).join(' · ') : '';
  const sooner = soon ? `${soon.e} ${soon.t} ${soon.n === 1 ? 'is tomorrow' : 'in ' + soon.n + ' days'}` : '';

  const cols = members.map(m => {
    const mine = todays.filter(ev => (ev.members || []).includes(m.id));
    const due = tasks.filter(x => !x.done && (x.memberIds && x.memberIds.length ? x.memberIds : [x.memberId]).includes(m.id) && x.due && x.due <= today);
    const evs = mine.map(ev => {
      const range = ev.allDay ? 'All day' : t12(mins(ev.start)) + (ev.end ? ' &ndash; ' + t12(mins(ev.end)) : '');
      const past = !ev.allDay && ev.end && mins(ev.end) > mins(ev.start) && mins(ev.end) < nowMin;
      return `<div class="ev${past ? ' past' : ''}"><span>${range}</span>${esc(ev.title)}</div>`;
    }).join('') || '<p class="mute">Nothing scheduled</p>';
    const td = due.length ? `<h3>To do</h3>${due.map(x => `<div class="ev"><span>${x.due < today ? 'Late' : 'Today'}</span>${esc(x.title)}</div>`).join('')}` : '';
    return `<section class="col" style="border-top-color:${esc(m.color || '#64748B')}"><h2>${esc(m.name)}</h2>${evs}${td}</section>`;
  }).join('') || '<p class="mute">Add family members in Hearth to see them here.</p>';

  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta http-equiv="refresh" content="${refresh}">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(houseName || 'Hearth')}</title>
<style>
*{box-sizing:border-box}html,body{height:100%;margin:0}
body{background:#050506;color:#F5F5F7;font-family:"Atkinson Hyperlegible",Verdana,Arial,sans-serif;padding:2.2vh 2.5vw;overflow:hidden}
.head{display:flex;justify-content:space-between;align-items:flex-end;height:15vh}
.clock{font-size:11vh;font-weight:400;letter-spacing:-.03em;line-height:1}.date{font-size:3.4vh;color:#8D8D96;margin-top:.8vh}
.name{font-size:3vh;color:#F5F5F7;font-weight:700}
.cols{display:flex;gap:1.2vw;height:75vh}
.col{flex:1 1 0;min-width:0;background:#121214;border:1px solid #25252A;border-top:.9vh solid #64748B;border-radius:3vh;padding:2vh 1.2vw;overflow:hidden}
h2{font-size:4vh;margin:0 0 1.6vh}h3{font-size:2.6vh;color:#8D8D96;margin:2vh 0 .8vh}
.ev{border-left:.7vh solid #3A3A40;background:#1A1A1D;border-radius:2vh;padding:1vh 1vw;margin-bottom:1vh;font-size:3vh;line-height:1.2}
.ev span{display:block;color:#8D8D96;font-size:2.4vh}.past{opacity:.45}.mute{color:#6E6E77;font-size:2.8vh}
.party{color:#F2B84B;font-weight:600}.dinner{height:6vh;line-height:6vh;font-size:3.4vh;color:#8D8D96}.dinner b{color:#F5F5F7}
</style></head><body>
<div class="head"><div><div class="clock">${esc(clock)}</div><div class="date">${esc(dateLine)}</div></div><div class="name">${esc(houseName || 'Hearth')}</div></div>
<div class="cols">${cols}</div>
<div class="dinner">${banner ? `<span class="party">🎉 ${esc(banner)} 🎂</span>` : dinner && dinner.text ? `Dinner tonight: <b>${esc(dinner.text)}</b>` : ''}${sooner ? ` &nbsp;·&nbsp; ${esc(sooner)}` : ''}</div>
</body></html>`;
}

module.exports = { render, matches };
