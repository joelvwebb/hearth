/* Hearth views: each returns an HTML string. Behavior is wired up in ui.js through data-act attributes. */
(() => {
const e = H.esc, V = H.V = {}, P = H.prefs;
H.ui = { open:{}, taskFilter:'', txFilter:'' };

const IC = {
  today:'<path d="M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  hours:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  tasks:'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  money:'<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h3"/>',
  groceries:'<path d="M3 4h2l2.2 11h10.1L19 8H6"/><circle cx="9" cy="19.5" r="1.3"/><circle cx="17" cy="19.5" r="1.3"/>',
  goals:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  household:'<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16 5.2a3 3 0 0 1 0 5.6M18 14.3c1.8.8 3 2.6 3 4.7"/>',
  chat:'<path d="M4 5h16v11H9l-5 4z"/>', ideas:'<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  more:'<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
  plus:'<path d="M12 5v14M5 12h14"/>', left:'<path d="m15 5-7 7 7 7"/>', right:'<path d="m9 5 7 7-7 7"/>',
  sync:'<path d="M20 11a8 8 0 0 0-14-4M4 5v3h3M4 13a8 8 0 0 0 14 4m2 2v-3h-3"/>',
  meals:'<path d="M7 3v8a2 2 0 0 0 2 2v8M11 3v8M7 7h4M17 3c-2 1.5-3 4-3 7 0 1.7 1 3 3 3v8"/>',
  trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', play:'<path d="M7 5v14l12-7z"/>', stop:'<rect x="6" y="6" width="12" height="12" rx="2"/>',
};
const ico = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n] || ''}</svg>`;
H.ico = ico;
H.logo = () => '<svg viewBox="0 0 64 64" aria-hidden="true"><path fill="currentColor" d="M10 10h44a4 4 0 0 1 0 8H10a4 4 0 0 1 0-8zM8 50h48a3 3 0 0 1 0 6H8a3 3 0 0 1 0-6z"/><path fill="currentColor" fill-rule="evenodd" d="M14 18h36v32H14zM22 50V37.5a10 10 0 0 1 20 0V50z"/><path fill="#8E8E9A" fill-opacity=".42" d="M14 23.2h8v.7h-8zM42 23.2h8v.7h-8zM14 28.6h8v.7h-8zM42 28.6h8v.7h-8zM14 34h8v.7h-8zM42 34h8v.7h-8zM14 39.4h8v.7h-8zM42 39.4h8v.7h-8zM14 44.8h8v.7h-8zM42 44.8h8v.7h-8zM18 18.7v4.7h.7v-4.7zM46 18.7v4.7h.7v-4.7zM16.4 24.599999999999998v4.7h.7v-4.7zM47.6 24.599999999999998v4.7h.7v-4.7zM18 30.0v4.7h.7v-4.7zM46 30.0v4.7h.7v-4.7zM16.4 35.400000000000006v4.7h.7v-4.7zM47.6 35.400000000000006v4.7h.7v-4.7zM18 40.800000000000004v4.7h.7v-4.7zM46 40.800000000000004v4.7h.7v-4.7zM16.4 46.2v3.8h.7v-3.8zM47.6 46.2v3.8h.7v-3.8z"/><path fill="#17171A" d="M22 50V37.5a10 10 0 0 1 20 0V50z"/><path fill="#FF8A3D" d="M25.4 38.6C25.6 41.7 27.6 42.9 27.6 45.3C27.6 47.4 26.5 48.6 25 48.6C23.5 48.6 22.8 47.4 22.8 45.9C22.8 43.7 25 41.9 25.4 38.6Z"/><path fill="#FF8A3D" d="M 38.6 38.6 C 38.4 41.7 36.4 42.9 36.4 45.3 C 36.4 47.4 37.5 48.6 39 48.6 C 40.5 48.6 41.2 47.4 41.2 45.9 C 41.2 43.7 39 41.9 38.6 38.6 Z"/><path fill="#FF8A3D" d="M32 30C33.2 35 37.6 37.4 37.6 43.2C37.6 46.8 35.3 48.6 32 48.6C28.7 48.6 26.4 46.8 26.4 43.2C26.4 40.2 28.2 38.4 29.6 36.6C29.9 38.2 30.5 39.1 31.3 39.6C30.9 36 31 33 32 30Z"/><path fill="#FFD166" d="M32 38.5C32.7 41.2 35 42.6 35 45.6C35 47.5 33.7 48.6 32 48.6C30.3 48.6 29 47.5 29 45.6C29 44.2 29.8 43.3 30.6 42.4C30.8 43.3 31.2 43.7 31.6 43.9C31.4 42 31.5 40.3 32 38.5Z"/><path fill="#7A4A2B" d="M25.57 44.50L38.87 46.13A1.8 1.8 0 0 1 38.43 49.70L25.13 48.07A1.8 1.8 0 0 1 25.57 44.50Z"/><path fill="#A5683A" d="M25.13 47.33L38.43 45.70A1.8 1.8 0 0 1 38.87 49.27L25.57 50.90A1.8 1.8 0 0 1 25.13 47.33Z"/></svg>';

H.NAV = [['today','Today'],['calendar','Calendar'],['hours','Hours'],['tasks','Tasks'],['money','Money'],['groceries','Groceries'],['meals','Meals'],['goals','Goals & projects'],['chat','Chat'],['ideas','Suggestions'],['household','Household']];

const who = id => { const m = H.member(id); return m ? `<span class="who" style="--c:${m.color}">${e(m.name)}</span>` : ''; };
const whos = ids => (ids || []).map(who).join(' ');
const catName = id => (H.get('categories', id) || {}).name || '';
/** Holidays and church-year days for a date: one short label, or every name when there is room. */
const obsTag = (ds, all) => { const l = H.obs ? H.obs(ds) : []; if (!l.length) return ''; const names = l.map(o => o.name);
  return `<i class="obs r${l[0].rank}" title="${e(names.join('; '))}">${all ? names.map(e).join('<br>') : e(names[0])}</i>`; };
const btn = (act, label, cls = '', data = '') => `<button class="btn ${cls}" data-act="${act}" ${data}>${label}</button>`;
const head = (title, sub, tools = '') => `<div class="head"><div><h1>${title}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}</div><div class="tools">${tools}</div></div>`;
const bar = (pct, c, over) => `<div class="bar" style="--c:${c || 'var(--accent)'}"><i class="${over ? 'over' : ''}" style="width:${Math.min(100, Math.max(0, pct))}%"></i></div>`;
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const noMembers = () => `<div class="empty"><p>Add the people in your household first. Everything else is colored by person.</p><p style="margin-top:12px">${btn('member-new', 'Add a family member', 'primary')}</p></div>`;
const memberOpts = (sel, any) => (any !== undefined ? `<option value="">${any}</option>` : '') + H.list('members').map(m => `<option value="${m.id}" ${m.id === sel ? 'selected' : ''}>${e(m.name)}</option>`).join('');
H.memberOpts = memberOpts;
const dueLabel = (d, done) => {
  if (!d) return '';
  const t = H.today(), diff = Math.round((H.pd(d) - H.pd(t)) / 864e5);
  if (diff < 0 && !done) return `<span class="bad">Overdue, ${H.fmtDate(d)}</span>`;
  if (diff === 0) return 'Today'; if (diff === 1) return 'Tomorrow';
  return H.fmtDate(d);
};
const navRange = (act, label) => `<div class="tools">${btn(act + '-prev', ico('left'), 'icon', 'aria-label="Previous"')}<strong style="min-width:150px;text-align:center">${label}</strong>${btn(act + '-next', ico('right'), 'icon', 'aria-label="Next"')}</div>`;
H.navRange = navRange;

/* ================= Today ================= */
const briefCard = (t, occ, due) => {
  const evs = occ.filter(o => !o.ev.allDay).sort((a, b) => H.mins(a.ev.start) - H.mins(b.ev.start)), nx = evs.find(o => H.mins(o.ev.start) >= new Date().getHours() * 60 + new Date().getMinutes()) || evs[0], wx = H.X.weatherLine();
  return `<a class="brief" data-act="goday" data-date="${t}" role="link" tabindex="0"><div><b>Your day</b><span>${occ.length} event${occ.length === 1 ? '' : 's'} · ${due.length} task${due.length === 1 ? '' : 's'} due${nx ? ' · next ' + H.t12(H.mins(nx.ev.start)) + ' ' + e(nx.ev.title) : ''}</span>${wx ? `<span class="muted">${e(wx)}</span>` : ''}</div><span aria-hidden="true">›</span></a>`;
};
V.today = () => {
  const t = H.today(), ms = H.list('members');
  if (!ms.length) return head('Today', '') + noMembers();
  const occ = H.occ(t, t), [mf, mt] = H.monthRange(t);
  const due = H.list('tasks').filter(x => !x.done && x.due && x.due <= t).sort((a, b) => a.due.localeCompare(b.due));
  const risks = H.list('needs').map(n => ({ n, s: H.needStatus(n, t) })).filter(x => x.s.state !== 'covered');
  const tx = H.list('transactions').filter(x => x.date >= mf && x.date <= mt);
  const spent = tx.filter(x => x.type === 'out').reduce((a, x) => a + x.amount, 0), earned = tx.filter(x => x.type === 'in').reduce((a, x) => a + x.amount, 0);
  const limit = H.list('categories').filter(c => c.type === 'out').reduce((a, c) => a + H.catPlanned(c, 'month'), 0);
  const dinner = H.mealOn(t);
  const hr = new Date().getHours(), hello = hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
  const lanes = ms.map(m => {
    const mine = occ.filter(o => H.hasMember(o.ev, m.id)), total = mine.reduce((a, o) => a + o.min, 0);
    return `<section class="panel lane" style="--c:${m.color};--p:${Math.min(100, Math.round(total / 4.8))}"><header><span class="ring" aria-hidden="true"><b>${e(m.name.slice(0, 1))}</b></span><h3>${e(m.name)}</h3><span class="muted small">${mine.length ? H.dur(total) + ' booked' : 'Nothing booked'}</span></header>
      <div class="list">${mine.map(o => `<div class="item" style="padding:7px 0"><span class="muted small num" style="width:128px;flex:none">${whenRange(o)}</span><button class="btn ghost" style="min-height:0;padding:0;font-weight:400;text-align:left;white-space:normal" data-act="ev-edit" data-id="${o.id}" data-kind="${o.kind}" data-date="${o.date}">${e(o.ev.title)}</button></div>`).join('') || '<p class="muted small">Free day.</p>'}</div></section>`;
  }).join('');
  return head(`${hello}`, `${H.fmtDate(t, { weekday:'long', month:'long', day:'numeric' })}${H.cfg.name ? ' · ' + e(H.cfg.name) : ''}${H.obs && H.obs(t).length ? '<br><span class="obsline">' + H.obs(t).map(o => e(o.name)).join(' · ') + '</span>' : ''}`, btn('ev-new', ico('plus') + 'Add to calendar', 'primary', `data-date="${t}"`)) +
    `${briefCard(t, occ, due)}${H.X.alertBar(false)}${H.X.weatherBlock(true) ? `<div class="wxrow">${H.X.weatherBlock(true)}</div>` : ''}<div class="grid g3">${lanes}</div>${H.X.strip(4)}
    <div class="grid g2 sect">
      <section class="panel"><header><h2>Time at risk</h2>${btn('go', 'See hours', 'ghost sm', 'data-v="hours"')}</header>
        ${risks.length ? risks.map(({ n, s }) => `<div class="item"><div class="grow"><div>${who(n.memberId)} <strong>${e(n.title)}</strong></div><div class="muted small">${s.state === 'tight' ? `Needs ${H.dur(s.short)} more and only ${H.dur(s.open)} is open` : `${H.dur(s.short)} still to schedule, ${H.dur(s.open)} open`}</div></div><span class="pill ${s.state === 'tight' ? 'bad' : 'warn'}">${s.state === 'tight' ? 'Not enough time' : 'Needs a slot'}</span></div>`).join('') : '<p class="muted">Every time need has enough scheduled.</p>'}</section>
      <section class="panel"><header><h2>Due now</h2>${btn('go', 'All tasks', 'ghost sm', 'data-v="tasks"')}</header>
        ${due.length ? due.slice(0, 6).map(taskRow).join('') : '<p class="muted">Nothing overdue or due today.</p>'}</section>
      ${H.canSeeMoney() ? `      <section class="panel"><header><h2>This month</h2>${btn('go', 'Open money', 'ghost sm', 'data-v="money"')}</header>
        <div class="row" style="gap:24px"><div class="stat"><div class="muted small">In</div><div class="v good num">${H.money(earned, 1)}</div></div><div class="stat"><div class="muted small">Out</div><div class="v num">${H.money(spent, 1)}</div></div></div>
        ${limit ? `<div style="margin-top:14px">${bar(spent / limit * 100, '', spent > limit)}<p class="muted small" style="margin-top:6px">${H.money(Math.abs(limit - spent), 1)} ${spent > limit ? 'over' : 'left'} of ${H.money(limit, 1)} planned</p></div>` : ''}</section>` : ''}
      <section class="panel"><header><h2>Dinner tonight</h2>${btn('go', 'Groceries', 'ghost sm', 'data-v="groceries"')}</header>
        <p style="font-size:1.2rem">${dinner && H.mealText(dinner) ? e(H.mealText(dinner)) : '<span class="muted">Not planned yet.</span>'}</p></section>
    </div>`;
};

/* ================= Calendar ================= */
const HOUR0 = 5, HOUR1 = 24;
const visible = ev => !(ev.members || []).length || ev.members.some(m => !P.hidden.includes(m));
function packColumns(items) {
  items.sort((a, b) => a.s - b.s || b.e - a.e);
  let cluster = [], cols = [], end = 0;
  const flush = () => { cluster.forEach(i => i.n = cols.length); cluster = []; cols = []; end = 0; };
  for (const it of items) {
    if (cluster.length && it.s >= end) flush();
    let c = cols.findIndex(x => x <= it.s); if (c < 0) { c = cols.length; cols.push(0); }
    cols[c] = it.e; it.c = c; cluster.push(it); end = Math.max(end, it.e);
  }
  flush(); return items;
}
const whenOf = o => o.ev.allDay ? 'All day' : H.t12(H.mins(o.ev.start));
const whenRange = o => o.ev.allDay ? 'All day' : H.t12(H.mins(o.ev.start)) + (o.ev.end ? ' – ' + H.t12(H.mins(o.ev.end)) : '');
const evBlock = (o, it) => {
  const ev = o.ev, ms = ev.members || [], c = ms.length ? H.color(ms[0]) : '#64748B', nc = H.list('comments').filter(x => x.eventId === ev.id).length;
  const top = (it.s - HOUR0 * 60) / 60 * 44, h = Math.max(20, (it.e - it.s) / 60 * 44 - 2);
  const lane = ms.length > 1 ? `<span class="dots">${ms.slice(1, 5).map(m => `<i style="--c:${H.color(m)}" title="${e((H.member(m) || {}).name)}"></i>`).join('')}</span>` : '';
  return `<button class="ev" data-act="ev-edit" data-id="${ev.id}" data-date="${o.date}" style="--c:${c};top:${top}px;height:${h}px;left:calc(${it.c / it.n * 100}% + 1px);width:calc(${100 / it.n}% - 3px)"><b>${e(ev.title)}</b>${h > 34 ? `<span>${H.t12(it.s)} – ${H.t12(H.mins(ev.start) + o.min)}</span>` : ''}${lane}${nc ? `<span class="cm">${ico('chat')}${nc}</span>` : ''}</button>`;
};
V.calendar = () => {
  const mode = P.calMode, anchor = H.pd(P.anchor), ms = H.list('members'), t = H.today();
  const filters = `<div class="chips">${ms.map(m => `<button class="chip" style="--c:${m.color}" aria-pressed="${!P.hidden.includes(m.id)}" data-act="toggle-member" data-id="${m.id}">${e(m.name)}</button>`).join('')}</div>`;
  let title, body;
  if (mode === 'month') {
    const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1), gs = H.weekStart(first), from = H.ymd(gs), to = H.ymd(H.addDays(gs, 41));
    const all = H.occ(from, to, visible);
    title = anchor.toLocaleDateString('en-US', { month:'long', year:'numeric' });
    let cells = '';
    for (let i = 0; i < 42; i++) {
      const d = H.addDays(gs, i), ds = H.ymd(d), list = all.filter(o => o.date === ds);
      cells += `<div tabindex="0" role="button" aria-label="${H.fmtDate(ds, { weekday:'long', month:'long', day:'numeric' })}, ${list.length} events" class="cell ${d.getMonth() !== anchor.getMonth() ? 'off' : ''} ${ds === t ? 'today' : ''}" data-act="goday" data-date="${ds}"><span class="d">${d.getDate()}</span>${obsTag(ds)}<div class="chips-m">${list.slice(0, 3).map(o => `<span class="mchip" style="--c:${H.color((o.ev.members || [])[0])}">${e(o.ev.title)}</span>`).join('')}</div>${list.length > 3 ? `<span class="more">+${list.length - 3} more</span>` : ''}</div>`;
    }
    const dim = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0).getDate();
    const days = H.obs ? Array.from({ length: dim }, (_, i) => { const ds = H.ymd(new Date(anchor.getFullYear(), anchor.getMonth(), i + 1)); return { ds, l: H.obs(ds) }; }).filter(x => x.l.length) : [];
    const obsList = days.length ? `<section class="panel sect"><header><div><h2>Holidays and feast days</h2><p class="muted small">${anchor.toLocaleDateString('en-US', { month:'long' })}</p></div>${btn('obs-settings', 'Choose', 'sm ghost')}</header><div class="list">${days.map(x => `<div class="item" style="padding:5px 0;align-items:baseline"><span class="muted small num" style="width:64px;flex:none">${H.fmtDate(x.ds, { weekday:'short', day:'numeric' })}</span><span class="grow">${x.l.map(o => `<span class="obs-n r${o.rank}">${e(o.name)}</span>`).join('<br>')}</span></div>`).join('')}</div></section>` : '';
    body = `<div class="month">${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d => `<div class="dow">${d}</div>`).join('')}${cells}</div>${obsList}`;
  } else {
    const n = mode === 'day' ? 1 : 7, start = mode === 'day' ? anchor : H.weekStart(anchor), days = Array.from({ length:n }, (_, i) => H.ymd(H.addDays(start, i)));
    const all = H.occ(days[0], days[n - 1], visible);
    title = n === 1 ? H.fmtDate(days[0], { weekday:'long', month:'long', day:'numeric' }) : `${H.fmtDate(days[0], { month:'short', day:'numeric' })} – ${H.fmtDate(days[6], { month:'short', day:'numeric', year:'numeric' })}`;
    const hours = Array.from({ length: HOUR1 - HOUR0 }, (_, i) => `<div>${H.t12((HOUR0 + i) * 60)}</div>`).join('');
    const cols = days.map(ds => {
      const items = all.filter(o => o.date === ds && !o.ev.allDay).map(o => { const s = Math.max(H.mins(o.ev.start), HOUR0 * 60); return { o, s, e: Math.min(Math.max(H.mins(o.ev.start) + o.min, s + 25), HOUR1 * 60) }; });
      return `<div class="col ${ds === t ? 'today' : ''}" data-date="${ds}" data-act="slot" style="height:${(HOUR1 - HOUR0) * 44}px">${packColumns(items).map(it => evBlock(it.o, it)).join('')}${ds === t ? `<div class="nowline" id="nowline"></div>` : ''}</div>`;
    }).join('');
    const heads = days.map(ds => { const d = H.pd(ds); return `<div tabindex="0" role="button" class="${ds === t ? 'today' : ''}" data-act="goday" data-date="${ds}">${d.toLocaleDateString('en-US', { weekday:'short' })}<b>${d.getDate()}</b>${obsTag(ds, n === 1)}</div>`; }).join('');
    const adRow = all.some(o => o.ev.allDay) ? `<div class="cal-allday"><div class="adl">all day</div>${days.map(ds => `<div class="adc">${all.filter(o => o.date === ds && o.ev.allDay).map(o => `<button class="adchip" style="--c:${(o.ev.members || []).length ? H.color(o.ev.members[0]) : '#64748B'}" data-act="ev-edit" data-id="${o.ev.id}" data-date="${ds}" title="${e(o.ev.title)}">${e(o.ev.title)}</button>`).join('')}</div>`).join('')}</div>` : '';
    body = `<div class="cal"><div class="cal-body" id="calbody" style="--n:${n};--colw:${n > 1 ? '112px' : '0px'}"><div class="cal-inner"><div class="cal-top"><div class="cal-head"><div></div>${heads}</div>${adRow}</div><div class="cal-grid"><div class="gutter">${hours}</div>${cols}</div></div></div></div>`;
  }
  return head('Calendar', '', `<div class="seg" role="group" aria-label="View">${['day','week','month'].map(m => `<button data-act="cal-mode" data-m="${m}" aria-pressed="${mode === m}">${m[0].toUpperCase() + m.slice(1)}</button>`).join('')}</div>${btn('obs-settings', 'Holidays', 'ghost')}${btn('import-ics', 'Import calendar', '', 'title="Import events from a Google, Apple or Outlook calendar file"')}${btn('ev-new', ico('plus') + 'Add', 'primary', `data-date="${P.anchor}"`)}`) +
    `<div class="tools" style="justify-content:space-between;margin-bottom:14px">${navRange('cal', title)}${btn('cal-today', 'Today', 'sm')}</div><div style="margin-bottom:14px">${filters}</div>${ms.length ? body : noMembers()}`;
};

/* ================= Hours ================= */
const STATE = { covered:['good', 'Covered'], room:['warn', 'Needs a slot'], tight:['bad', 'Not enough time'] };
function needCard(n, anchor) {
  const s = H.needStatus(n, anchor), [cls, label] = STATE[s.state], m = H.member(n.memberId);
  const per = n.period === 'week' ? 'per week' : n.period === 'month' ? 'per month' : `by ${H.fmtDate(n.due)}`;
  const msg = s.state === 'covered' ? `All ${H.dur(s.want)} are on the calendar.`
    : s.state === 'room' ? `${H.dur(s.short)} still to place. ${H.dur(s.open)} is open${n.period === 'date' ? ' before the deadline' : ''}.`
    : `${H.dur(s.short)} still to place but only ${H.dur(s.open)} is open. Free up time or lower the target.`;
  const sug = H.ui.open[n.id] ? H.suggest(n, anchor) : null;
  return `<section class="panel"><header><div>${m ? who(n.memberId) : ''}<h3 style="margin-top:2px">${e(n.title)}</h3></div><span class="pill ${cls}">${label}</span></header>
    ${bar(s.planned / s.want * 100, m ? m.color : '')}
    <p style="margin-top:8px"><span class="num"><strong>${H.dur(s.planned)}</strong> of ${H.dur(s.want)}</span> <span class="muted">${per}</span>${s.logged ? ` <span class="muted">· ${H.dur(s.logged)} tracked</span>` : ''}</p>
    <p class="muted small" style="margin-top:2px">${msg}</p>
    ${sug ? `<div class="list" style="margin-top:10px">${sug.length ? sug.map((x, i) => `<div class="item"><div class="grow">${H.fmtDate(x.date)}<span class="muted num"> · ${H.t12(x.start)} – ${H.t12(x.end)}</span></div>${btn('need-add', 'Add', 'sm', `data-id="${n.id}" data-date="${x.date}" data-s="${x.start}" data-e="${x.end}"`)}</div>`).join('') + `<div style="padding-top:10px">${btn('need-add-all', 'Add all ' + sug.length, 'sm primary', `data-id="${n.id}"`)}</div>` : '<p class="muted small">No open stretch long enough in this period.</p>'}</div>` : ''}
    <div class="tools" style="margin-top:12px">${s.short ? btn('need-find', H.ui.open[n.id] ? 'Hide options' : 'Find time', 'sm', `data-id="${n.id}"`) : ''}${btn('log-new', 'Log time', 'sm ghost', `data-need="${n.id}"`)}${btn('need-edit', 'Edit', 'sm ghost', `data-id="${n.id}"`)}</div></section>`;
}
V.hours = () => {
  const a = P.hoursAnchor, [wf, wt] = H.weekRange(a), [mf, mt] = H.monthRange(a), ms = H.list('members'), needs = H.list('needs');
  if (!ms.length) return head('Hours', '') + noMembers();
  const people = ms.map(m => {
    const occ = H.occ(wf, wt, ev => H.hasMember(ev, m.id)), by = {};
    occ.forEach(o => by[o.ev.kind || 'other'] = (by[o.ev.kind || 'other'] || 0) + o.min);
    const booked = occ.reduce((x, o) => x + o.min, 0), free = H.freeSlots(m.id, wf, wt).reduce((x, s) => x + s.end - s.start, 0), awake = (P.wake[1] - P.wake[0]) * 7;
    return `<div class="item"><div style="width:96px;flex:none">${who(m.id)}</div><div class="grow">${bar(booked / awake * 100, m.color)}<div class="muted small" style="margin-top:5px">${Object.entries(by).map(([k, v]) => `${H.KINDS[k] || k} ${H.dur(v)}`).join(' · ') || 'Nothing booked'}</div></div><div class="num" style="text-align:right;width:92px;flex:none"><strong>${H.dur(free)}</strong><div class="muted small">open</div></div></div>`;
  }).join('');
  const jobs = H.list('jobs').map(j => {
    const wk = H.occ(wf, wt, ev => ev.jobId === j.id).reduce((x, o) => x + o.min, 0), mo = H.occ(mf, mt, ev => ev.jobId === j.id);
    const mins = mo.reduce((x, o) => x + o.min, 0), inc = mo.reduce((x, o) => x + H.evIncome(o.ev), 0);
    return `<div class="item"><div class="grow">${who(j.memberId)} <strong>${e(j.name)}</strong><div class="muted small">${H.money(j.rate)} an hour</div></div><div class="num" style="text-align:right"><div>${H.dur(wk)} this week</div><div class="muted small">${H.dur(mins)} · ${H.money(inc, 1)} this month</div></div>${btn('job-edit', 'Edit', 'sm ghost', `data-id="${j.id}"`)}</div>`;
  }).join('');
  const tm = P.timer, logs = H.list('logs').sort((x, y) => y.date.localeCompare(x.date) || y.u - x.u).slice(0, 8);
  const timer = tm ? `<div class="row" style="align-items:center"><div><div class="muted small">${who(tm.memberId)} · ${e(tm.label || 'Working')}</div><div class="code" style="font-size:2rem;letter-spacing:.05em;padding:0" data-elapsed="${tm.start}">0:00:00</div></div><div style="flex:0 0 auto">${btn('timer-stop', ico('stop') + 'Stop and save', 'primary')}</div></div>`
    : `<div class="row"><label class="f"><span>Who</span><select id="tm-who">${memberOpts()}</select></label><label class="f"><span>Working on</span><select id="tm-what">${needs.map(n => `<option value="n:${n.id}">${e(n.title)}</option>`).join('')}${H.list('jobs').map(j => `<option value="j:${j.id}">${e(j.name)} (job)</option>`).join('')}<option value="x:">Something else</option></select></label></div><div style="margin-top:12px">${btn('timer-start', ico('play') + 'Start timer', 'primary')} ${btn('log-new', 'Add time by hand', 'ghost')}</div>`;
  const label = `${H.fmtDate(wf, { month:'short', day:'numeric' })} – ${H.fmtDate(wt, { month:'short', day:'numeric' })}`;
  return head('Hours', 'Say how much time things need. Hearth shows whether the week has room.', btn('need-new', ico('plus') + 'Time need', 'primary')) +
    `<div style="margin-bottom:18px">${navRange('hrs', label)}</div>
    <div class="grid g2">${needs.map(n => needCard(n, a)).join('') || `<div class="empty">No time needs yet. Add one, like "Side work, 8 hours a week" or "Science project, 10 hours by Jan 4".</div>`}</div>
    <div class="grid g2 sect"><section class="panel"><header><h2>Who is booked</h2><span class="muted small">Open = awake hours (${H.t12(P.wake[0])} – ${H.t12(P.wake[1])}) with nothing scheduled</span></header>${people}</section>
    <div class="stack"><section class="panel"><header><h2>Track time</h2></header>${timer}</section>
    <section class="panel"><header><h2>Jobs</h2>${btn('job-new', ico('plus') + 'Job', 'sm')}</header>${jobs || '<p class="muted">Add a job with an hourly rate and calendar shifts will fill in expected pay.</p>'}</section></div></div>
    <section class="panel sect"><header><h2>Tracked time</h2></header>${logs.map(l => `<div class="item"><div class="grow">${who(l.memberId)} <strong>${e(l.label || (H.get('needs', l.needId) || {}).title || (H.get('jobs', l.jobId) || {}).name || 'Time')}</strong><div class="muted small">${H.fmtDate(l.date)}${l.note ? ' · ' + e(l.note) : ''}</div></div><strong class="num">${H.dur(l.min)}</strong>${btn('log-del', ico('trash'), 'icon ghost', `data-id="${l.id}" aria-label="Delete"`)}</div>`).join('') || '<p class="muted">Nothing tracked yet.</p>'}</section>`;
};

/* ================= Tasks ================= */
function taskRow(t) {
  const proj = t.projectId && H.get('projects', t.projectId);
  return `<div class="item ${t.done ? 'done' : ''}"><input type="checkbox" class="check" data-act="task-toggle" data-id="${t.id}" ${t.done ? 'checked' : ''} aria-label="Done"><div class="grow"><button class="btn ghost t" style="min-height:0;padding:0;font-weight:400;text-align:left;white-space:normal" data-act="task-edit" data-id="${t.id}">${e(t.title)}</button><div class="muted small">${H.taskWho(t).length ? H.taskWho(t).map(who).join(' ') + ' ' : '<span class="muted">Anyone</span> · '}${t.due ? dueLabel(t.due, t.done) : ''}${t.repeat ? ` · repeats ${t.repeat}` : ''}${proj ? ` · ${e(proj.title)}` : ''}${H.filesOf(t.id).length ? ` · 📎 ${H.filesOf(t.id).length}` : ''}</div></div></div>`;
}
V.tasks = () => {
  const f = H.ui.taskFilter, all = H.list('tasks').filter(t => !f || !H.taskWho(t).length || H.taskWho(t).includes(f)), t0 = H.today(), wk = H.addDaysS(t0, 7);
  const open = all.filter(t => !t.done).sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));
  const groups = [['Overdue', open.filter(t => t.due && t.due < t0)], ['Today', open.filter(t => t.due === t0)], ['This week', open.filter(t => t.due > t0 && t.due <= wk)], ['Later', open.filter(t => t.due > wk)], ['No date', open.filter(t => !t.due)]];
  const done = all.filter(t => t.done).sort((a, b) => b.u - a.u).slice(0, 12);
  return head('Tasks', 'Errands, chores and to-dos for everyone.', btn('task-new', ico('plus') + 'Task', 'primary')) +
    `<div class="tools" style="margin-bottom:18px"><div class="chips"><button class="chip plain" aria-pressed="${!f}" data-act="task-filter" data-id="">Everyone</button>${H.list('members').map(m => `<button class="chip" style="--c:${m.color}" aria-pressed="${f === m.id}" data-act="task-filter" data-id="${m.id}">${e(m.name)}</button>`).join('')}</div></div>
    <form data-form="task-quick" class="row" style="margin-bottom:18px;align-items:end"><label class="f" style="flex:3 1 240px"><span>Add a task</span><input type="text" name="title" placeholder="Pick up prescription" required></label><div class="f" style="flex:2 1 260px"><span>For (anyone, one person or several)</span><div class="chips" data-qwho style="margin-top:6px"><button type="button" class="chip" data-tog data-any aria-pressed="${!f}">Anyone</button>${H.list('members').map(m => `<button type="button" class="chip" style="--c:${m.color}" data-tog data-id="${m.id}" aria-pressed="${f === m.id}">${e(m.name)}</button>`).join('')}</div></div><label class="f"><span>Due</span><input type="date" name="due"></label><div style="flex:0 0 auto">${btn('', 'Add', 'primary', 'type="submit"')}</div></form>
    ${groups.filter(g => g[1].length).map(([n, l]) => `<section class="panel" style="margin-bottom:14px"><header><h3 class="${n === 'Overdue' ? 'bad' : ''}">${n}</h3><span class="muted small">${l.length}</span></header>${l.map(taskRow).join('')}</section>`).join('') || '<div class="empty">All clear. Add a task above.</div>'}
    ${done.length ? `<section class="panel"><header><h3>Recently done</h3></header>${done.map(taskRow).join('')}</section>` : ''}`;
};

/* ================= Money ================= */
V.money = () => {
  const a = P.moneyMonth, kind = P.budgetPeriod, [mf, mt] = H.periodRange(kind, a), t0 = H.today(), cats = H.list('categories');
  const tx = H.list('transactions').filter(x => x.date >= mf && x.date <= mt).sort((x, y) => y.date.localeCompare(x.date) || y.u - x.u);
  const f = H.ui.txFilter, shown = f ? tx.filter(x => x.memberId === f) : tx;
  const inn = tx.filter(x => x.type === 'in').reduce((s, x) => s + x.amount, 0), out = tx.filter(x => x.type === 'out').reduce((s, x) => s + x.amount, 0);
  const un = H.unloggedMoney(mf, mt).map(o => ({ ...o, kind:'ev', title:o.ev.title, who:(o.ev.members || [])[0], cat:o.ev.cat, id:o.ev.id })).concat(H.unloggedRec(mf, mt).map(o => ({ ...o, kind:'rec', title:o.rec.name, who:o.rec.memberId, cat:o.rec.cat, id:o.rec.id }))).sort((a, b) => a.date.localeCompare(b.date)), past = un.filter(o => o.date <= t0), fut = un.filter(o => o.date > t0);
  const expIn = fut.reduce((s, o) => s + o.inc, 0), expOut = fut.reduce((s, o) => s + o.exp, 0);
  const catRows = cats.filter(c => c.type === 'out').map(c => {
    const spent = tx.filter(x => x.type === 'out' && x.cat === c.id).reduce((s, x) => s + x.amount, 0), plan = fut.filter(o => o.cat === c.id).reduce((s, o) => s + o.exp, 0), lim = H.catPlanned(c, kind);
    return `<div class="item" style="display:block"><div style="display:flex;justify-content:space-between;gap:8px"><strong>${e(c.name)}</strong><span class="num"><strong>${H.money(spent, 1)}</strong>${lim ? ` <span class="muted">of ${H.money(lim, 1)}</span>` : ''}</span></div>${lim ? bar(spent / lim * 100, '', spent > lim) : ''}<div class="muted small" style="margin-top:4px">${lim ? (spent > lim ? `<span class="bad">${H.money(spent - lim, 1)} over</span>` : `${H.money(lim - spent, 1)} left`) : 'No budget set'}${plan ? ` · ${H.money(plan, 1)} more expected from the calendar` : ''}</div></div>`;
  }).join('');
  const nocat = tx.filter(x => x.type === 'out' && !H.get('categories', x.cat)).reduce((s, x) => s + x.amount, 0);
  const byPerson = H.list('members').map(m => ({ m, v: tx.filter(x => x.type === 'in' && x.memberId === m.id).reduce((s, x) => s + x.amount, 0) })).filter(x => x.v);
  const recPlan = H.list('recurring').reduce((a, r) => { const n = H.recDates(r, mf, mt).length; r.type === 'in' ? a.i += n * r.amount : a.o += n * r.amount; return a; }, { i:0, o:0 });
  const label = kind === 'month' ? H.pd(mf).toLocaleDateString('en-US', { month:'long', year:'numeric' }) : `${H.fmtDate(mf, { month:'short', day:'numeric' })} – ${H.fmtDate(mt, { month:'short', day:'numeric' })}`;
  const incRows = cats.filter(c => c.type === 'in' && H.catPlanned(c, kind)).map(c => { const got = tx.filter(x => x.type === 'in' && x.cat === c.id).reduce((s, x) => s + x.amount, 0), plan = H.catPlanned(c, kind); return `<div class="item" style="display:block"><div style="display:flex;justify-content:space-between;gap:8px"><strong>${e(c.name)}</strong><span class="num"><strong>${H.money(got, 1)}</strong> <span class="muted">of ${H.money(plan, 1)} planned</span></span></div>${bar(got / plan * 100, 'var(--good)')}</div>`; }).join('');
  const planOut = cats.filter(c => c.type === 'out').reduce((s, c) => s + H.catPlanned(c, kind), 0), planIn = cats.filter(c => c.type === 'in').reduce((s, c) => s + H.catPlanned(c, kind), 0);
  return head('Money', 'Income and costs come from calendar events and from what you log.', `${btn('import-budget', 'Import budget', '', 'title="Import a budget from an Excel or CSV file"')}${btn('tx-new', ico('plus') + 'Income', '', 'data-type="in"')}${btn('tx-new', ico('plus') + 'Expense', 'primary', 'data-type="out"')}`) +
    `<div class="tools" style="margin-bottom:18px;justify-content:space-between">${navRange('mon', label)}<div class="tools"><div class="seg" role="group" aria-label="Budget period">${Object.entries(H.PERIODS).map(([k, l]) => `<button data-act="pay-period" data-k="${k}" aria-pressed="${kind === k}">${l}</button>`).join('')}</div>${kind === 'week' || kind === 'biweek' ? `<label class="f" style="flex-direction:row;align-items:center;gap:8px"><span>Payday</span><input type="date" style="width:auto" data-change="pay-anchor" value="${P.payAnchor}"></label>` : ''}</div></div>
    <div class="grid g3 stats"><section class="panel stat"><div class="muted small">Money in</div><div class="v num good">${H.money(inn, 1)}</div>${expIn ? `<div class="muted small">${H.money(expIn, 1)} more expected</div>` : ''}</section>
    <section class="panel stat"><div class="muted small">Money out</div><div class="v num">${H.money(out, 1)}</div>${expOut ? `<div class="muted small">${H.money(expOut, 1)} more expected</div>` : ''}</section>
    <section class="panel stat"><div class="muted small">Left this period</div><div class="v num ${inn - out < 0 ? 'bad' : ''}">${H.money(inn - out, 1)}</div><div class="muted small">${H.money(inn + expIn - out - expOut, 1)} if the calendar plays out</div></section></div>
    ${past.length ? `<section class="panel sect"><header><div><h2>Confirm from the calendar</h2><p class="muted small">These events have pay or costs that are not in your records yet.</p></div>${btn('log-all', 'Log all ' + past.length, 'primary sm')}</header>${past.slice(-8).map(o => `<div class="item"><div class="grow">${who(o.who)} <strong>${e(o.title)}</strong><div class="muted small">${H.fmtDate(o.date)}</div></div><div class="num" style="text-align:right">${o.inc ? `<div class="good">+${H.money(o.inc)}</div>` : ''}${o.exp ? `<div>−${H.money(o.exp)}</div>` : ''}</div>${btn('log-occ', 'Log', 'sm', `data-id="${o.id}" data-kind="${o.kind}" data-date="${o.date}"`)}</div>`).join('')}</section>` : ''}
    <section class="panel sect"><header><div><h2>Automatic income and bills</h2><p class="muted small">Paychecks, rent, subscriptions. They feed the forecast and can log themselves on the day.${recPlan.i || recPlan.o ? ` This period: <span class="good">+${H.money(recPlan.i, 1)}</span> in, −${H.money(recPlan.o, 1)} out.` : ''}</p></div>${btn('rec-new', ico('plus') + 'Add', 'sm')}</header>
      ${H.list('recurring').map(r => { const nx = H.recDates(r, t0, H.addDaysS(t0, 400))[0]; return `<div class="item"><div class="grow"><button class="btn ghost t" style="min-height:0;padding:0;font-weight:600;text-align:left;white-space:normal" data-act="rec-edit" data-id="${r.id}">${e(r.name)}</button><div class="muted small">${H.REC_FREQ[r.freq]}${nx ? ' · next ' + H.fmtDate(nx) : ''}${r.auto ? ' · logs itself' : ' · you confirm'}${r.goalId ? ' · goal saving' : ''}</div></div><strong class="num ${r.type === 'in' ? 'good' : ''}">${r.type === 'in' ? '+' : '−'}${H.money(r.amount)}</strong></div>`; }).join('') || '<p class="muted">Add your paycheck, rent and regular bills once and they appear in every period.</p>'}</section>
    <div class="grid g2 sect"><section class="panel"><header><div><h2>Budget by category</h2>${planOut || planIn ? `<p class="muted small">Planned ${H.money(planOut, 1)} out${planIn ? `, ${H.money(planIn, 1)} in` : ''} this period</p>` : ''}</div>${btn('cat-edit', 'Categories and budget', 'sm')}</header>${catRows || '<p class="muted">Add categories and set what you plan to spend on each.</p>'}${nocat ? `<p class="muted small" style="margin-top:8px">${H.money(nocat, 1)} spent with no category.</p>` : ''}</section>
    <div class="stack"><section class="panel"><header><h2>Income</h2></header>${incRows}<div class="muted small" style="margin:10px 0 4px">By person</div>${byPerson.map(x => `<div class="item"><div class="grow">${who(x.m.id)}</div><strong class="num">${H.money(x.v, 1)}</strong></div>`).join('') || '<p class="muted">No income logged this period.</p>'}</section></div></div>
    <section class="panel sect"><header><h2>Transactions</h2><select style="width:auto" data-change="tx-filter"><option value="">Everyone</option>${memberOpts(f)}</select></header>
    ${shown.map(x => `<div class="item"><div class="muted small num" style="width:62px;flex:none">${H.fmtDate(x.date, { month:'short', day:'numeric' })}</div><div class="grow"><button class="btn ghost t" style="min-height:0;padding:0;font-weight:600;text-align:left;white-space:normal" data-act="tx-edit" data-id="${x.id}">${e(x.note || catName(x.cat) || (x.type === 'in' ? 'Income' : 'Expense'))}</button><div class="muted small">${e(catName(x.cat))} ${x.memberId ? who(x.memberId) : ''}${x.eventId ? ' · from calendar' : ''}</div></div><strong class="num ${x.type === 'in' ? 'good' : ''}">${x.type === 'in' ? '+' : '−'}${H.money(x.amount)}</strong></div>`).join('') || '<p class="muted">No transactions this period.</p>'}</section>`;
};

/* ================= Groceries ================= */
V.groceries = () => {
  const items = H.list('groceries'), open = items.filter(i => !i.done), t0 = H.today();
  const est = open.reduce((s, i) => s + (+i.price || 0) * (+i.qty || 1), 0), picked = items.filter(i => i.done);
  const group = H.AISLES.map(a => [a, items.filter(i => (i.aisle || 'Other') === a).sort((x, y) => x.done - y.done)]).filter(g => g[1].length);
  const days = Array.from({ length:7 }, (_, i) => H.addDaysS(t0, i));
  return head('Groceries', `${plural(open.length, 'item')} to buy${est ? ', about ' + H.money(est) : ''}`, picked.length ? btn('trip-finish', `Finish trip (${picked.length})`, 'primary') : '') +
    `<div class="grid g2"><div class="stack"><form data-form="grocery" class="panel"><div class="row" style="align-items:end"><label class="f" style="flex:3 1 160px"><span>Item</span><input type="text" name="name" required placeholder="Oat milk"></label><label class="f" style="flex:0 1 70px"><span>Qty</span><input type="number" name="qty" min="1" value="1"></label><label class="f"><span>Aisle</span><select name="aisle">${H.AISLES.map(a => `<option>${a}</option>`).join('')}</select></label><label class="f" style="flex:0 1 90px"><span>Price</span><input type="number" name="price" step="0.01" min="0" placeholder="0.00"></label><div style="flex:0 0 auto">${btn('', 'Add', 'primary', 'type="submit"')}</div></div></form>
      ${group.map(([a, l]) => `<section class="panel"><header><h3>${a}</h3></header>${l.map(i => `<div class="item ${i.done ? 'done' : ''}"><input type="checkbox" class="check" data-act="g-toggle" data-id="${i.id}" ${i.done ? 'checked' : ''} aria-label="In the cart"><div class="grow t">${e(i.name)}${+i.qty > 1 ? ` <span class="muted">×${i.qty}</span>` : ''}</div>${+i.price ? `<span class="muted num small">${H.money(i.price * (i.qty || 1))}</span>` : ''}${btn('g-del', ico('trash'), 'icon ghost', `data-id="${i.id}" aria-label="Remove"`)}</div>`).join('')}</section>`).join('') || '<div class="empty">The list is empty.</div>'}</div>
    <section class="panel"><header><h2>Dinners this week</h2></header>${days.map(d => { const m = H.mealOn(d); return `<label class="item" style="display:flex"><span style="width:84px;flex:none" class="${d === t0 ? '' : 'muted'}"><strong>${H.fmtDate(d, { weekday:'short' })}</strong> <span class="small">${H.pd(d).getDate()}</span></span><input type="text" data-change="meal" data-date="${d}" value="${e(H.mealText(m))}" placeholder="Nothing planned" aria-label="Dinner on ${d}"></label>`; }).join('')}</section></div>`;
};

/* ================= Goals & projects ================= */
const gcat = g => g.category || (g.kind === 'money' ? 'financial' : 'family');
H.gcat = gcat;
const addMonths = (ds, n) => { const d = H.pd(ds); return H.ymd(new Date(d.getFullYear(), d.getMonth() + n, d.getDate())); };
V.goals = () => {
  const goals = H.list('goals'), projects = H.list('projects'), t0 = H.today(), adult = H.canSeeMoney();
  const gCard = g => {
    const isMoney = g.kind === 'money', steps = g.steps || [];
    const cur = steps.length ? steps.filter(s => s.done).length : +g.current || 0, tgt = steps.length || +g.target || 0, pct = tgt ? cur / tgt * 100 : 0, left = Math.max(0, tgt - cur);
    const fmt = v => isMoney ? H.money(v, 1) : v;
    let status = '', pill = '';
    if (isMoney && left > 0) {
      const months = g.due ? Math.max(1, (H.pd(g.due) - H.pd(t0)) / 864e5 / 30.4) : 0, need = months ? left / months : 0, m = +g.monthly || 0;
      if (m) { const fin = addMonths(t0, Math.ceil(left / m)); status = `Saving ${H.money(m, 1)} a month finishes around ${H.fmtDate(fin, { month:'short', year:'numeric' })}.`; if (g.due) pill = fin <= g.due ? '<span class="pill good">On track</span>' : `<span class="pill warn">Needs ${H.money(need, 1)} a month</span>`; }
      else if (need) status = `Save ${H.money(need, 1)} a month to finish by ${H.fmtDate(g.due, { month:'short', day:'numeric', year:'numeric' })}.`;
    } else if (!isMoney && g.due && left > 0) status = `${steps.length ? left + ' steps' : left} to go by ${H.fmtDate(g.due, { month:'short', day:'numeric' })}.`;
    if (tgt && pct >= 100) pill = '<span class="pill good">Reached</span>';
    const last = isMoney ? H.list('contribs').filter(c => c.goalId === g.id).sort((a, b) => b.date.localeCompare(a.date))[0] : null;
    return `<section class="panel"><header><div>${g.memberId ? who(g.memberId) : ''}<h3>${e(g.title)}</h3>${g.note ? `<p class="muted small">${e(g.note)}</p>` : ''}</div>${pill}</header>
      ${tgt ? bar(pct, '', false) + `<p style="margin-top:8px" class="num"><strong>${fmt(cur)}</strong> <span class="muted">of ${fmt(tgt)}</span></p>` : ''}
      ${status ? `<p class="muted small">${status}</p>` : ''}
      ${steps.map((s, i) => `<div class="item ${s.done ? 'done' : ''}" style="padding:6px 0"><input type="checkbox" class="check" data-act="goal-step" data-id="${g.id}" data-i="${i}" ${s.done ? 'checked' : ''} aria-label="${e(s.text)}"><span class="t grow">${e(s.text)}</span></div>`).join('')}
      ${last ? `<p class="muted small" style="margin-top:6px">Last added ${H.money(last.amount, 1)} on ${H.fmtDate(last.date, { month:'short', day:'numeric' })}</p>` : ''}
      <div class="tools" style="margin-top:12px">${!steps.length ? btn('goal-add', isMoney ? 'Add money' : 'Add progress', 'sm', `data-id="${g.id}"`) : ''}${isMoney ? btn('goal-history', 'History', 'sm ghost', `data-id="${g.id}"`) : ''}${btn('goal-edit', 'Edit', 'sm ghost', `data-id="${g.id}"`)}</div></section>`;
  };
  const pCard = p => {
    const ts = H.list('tasks').filter(t => t.projectId === p.id), d = ts.filter(t => t.done).length;
    return `<section class="panel"><header><div>${p.memberId ? who(p.memberId) : ''}<h3>${e(p.title)}</h3>${p.due ? `<div class="muted small">Due ${H.fmtDate(p.due, { month:'short', day:'numeric' })}</div>` : ''}</div>${btn('proj-edit', 'Edit', 'sm ghost', `data-id="${p.id}"`)}</header>
      ${p.note ? `<p class="muted small" style="margin-bottom:8px">${e(p.note)}</p>` : ''}${ts.length ? bar(d / ts.length * 100) + `<p class="muted small" style="margin:6px 0">${d} of ${ts.length} steps done</p>` : ''}${ts.map(taskRow).join('')}<div style="margin-top:8px">${btn('task-new', ico('plus') + 'Add step', 'sm ghost', `data-project="${p.id}"`)}</div></section>`;
  };
  const groups = [['financial', 'Financial goals', 'Build a cushion, pay off debt, save for the future.', 'Add a financial goal'], ['purchase', 'Big purchases', 'Things worth saving up for, with a date to buy by.', 'Plan a big purchase'], ['family', 'Family goals', 'Things to do or build together.', 'Add a family goal']];
  const total = goals.filter(g => g.kind === 'money').reduce((a, g) => a + (+g.current || 0), 0), plan = goals.reduce((a, g) => a + (+g.monthly || 0), 0);
  return head('Goals & projects', adult && (total || plan) ? `${H.money(total, 1)} saved toward goals${plan ? `, ${H.money(plan, 1)} a month planned` : ''}` : 'What the household is working toward.', btn('proj-new', ico('plus') + 'Project')) +
    groups.filter(([k]) => adult || k === 'family').map(([k, t, sub, add], i) => `<div class="sect" style="${i ? '' : 'margin-top:0'}"><header><div><h2>${t}</h2><p class="muted small">${sub}</p></div>${btn('goal-new', ico('plus') + 'Add', 'sm', `data-cat="${k}"`)}</header><div class="grid g3">${goals.filter(g => gcat(g) === k).map(gCard).join('') || `<div class="empty">${add}.</div>`}</div></div>`).join('') +
    `<div class="sect"><header><h2>Projects</h2></header><div class="grid g3">${projects.map(pCard).join('') || '<div class="empty">Projects group tasks, like "Fix the fence" or "Plan the birthday party".</div>'}</div></div>`;
};

/* ================= Household ================= */
V.household = () => {
  const ms = H.list('members'), c = H.cfg, s = H.sync;
  const stateText = { off:'Not connected', idle:'Connecting', ok:'Up to date', busy:'Syncing', err:'Cannot reach the server', gone:'This account cannot open that household', auth:'Signed out. Sign in again' }[s.state];
  const connected = !!c.code;
  const needUrl = location.protocol === 'file:' || location.protocol === 'capacitor:';
  return head('Household', e(c.name || 'Your family')) +
    `<div class="grid g2"><section class="panel"><header><div><h2>Family members</h2><p class="muted small">Everyone who gets a color on the calendar, including kids without a login.</p></div>${btn('member-new', ico('plus') + 'Add', 'sm')}</header>
      ${ms.map(m => `<div class="item"><div class="grow">${who(m.id)} <span class="muted small">· ${m.role === 'kid' ? 'Kid' : 'Adult'}${m.birthday ? ' · 🎂 ' + H.fmtDate(m.birthday, { month:'short', day:'numeric' }) : ''}</span></div>${btn('member-edit', 'Edit', 'sm ghost', `data-id="${m.id}"`)}</div>`).join('') || '<p class="muted">No one yet.</p>'}</section>
    ${H.X.panel()}${H.X.weatherPanel()}
    <section class="panel"><header><h2>Shared household</h2></header>
      ${!c.token ? `<p class="muted">Sign in to share this household between phones and computers. Passwords are stored only as salted hashes, and household data is encrypted on the server.</p><div class="tools" style="margin-top:12px">${btn('account-open', 'Sign in or create an account', 'primary')}</div>`
      : `<p class="small">Signed in as <strong>${e(c.user.name)}</strong> <span class="muted">${e(c.user.email)} · ${H.ROLE_LABEL[H.role()]}</span></p>
        ${connected ? `<p class="muted small" style="margin-top:12px">Share this code. A family member enters it when they create their account or choose “Join with a code”.</p><div class="code" style="margin:12px 0" aria-label="Household code ${c.code.split('').join(' ')}">${c.code}</div><p class="small"><span class="syncdot" style="padding:0"><i class="${s.state}"></i>${stateText}${s.error ? ': ' + e(s.error) : ''}${s.last ? ' · ' + new Date(s.last).toLocaleTimeString([], { hour:'numeric', minute:'2-digit' }) : ''}</span></p>
          <div class="tools" style="margin-top:12px">${btn('sync-now', ico('sync') + 'Sync now', 'sm')}${btn('leave', 'Stop syncing this device', 'sm danger ghost')}</div>`
        : `<p class="muted" style="margin-top:8px">This device is not in a shared household yet.</p><div class="tools" style="margin-top:12px">${btn('create-code', 'Create a household code', 'primary')}${btn('join', 'Join with a code')}</div>`}
        <div class="tools" style="margin-top:16px">${btn('password', 'Change password', 'sm')}${btn('signout', 'Sign out', 'sm')}</div>`}
      <label class="f" style="margin-top:16px"><span>Server address ${needUrl ? '' : '(leave blank to use this page’s server)'}</span><input type="text" data-change="cfg-url" value="${e(c.url || '')}" placeholder="https://family.example.com" autocapitalize="off" autocomplete="off"></label></section></div>
    ${c.token && c.code && H.role() === 'admin' ? `<section class="panel sect"><header><div><h2>Accounts</h2><p class="muted small">Who can sign in to this household, and what each person can do.</p></div>${btn('pair-tv', 'Pair a TV', 'sm')}${btn('acct-add', ico('plus') + 'Add account', 'sm')}</header>
      ${H.ui.people ? H.ui.people.map(p => `<div class="item"><div class="grow"><strong>${e(p.name)}</strong><div class="muted small">${e(p.email)}</div></div><select data-change="acct-role" data-uid="${e(p.uid)}" style="width:auto" aria-label="Role for ${e(p.name)}">${Object.entries(H.ROLE_LABEL).map(([k, l]) => `<option value="${k}" ${p.role === k ? 'selected' : ''}>${l}</option>`).join('')}</select>${btn('acct-remove', ico('trash'), 'icon ghost', `data-uid="${e(p.uid)}" aria-label="Remove ${e(p.name)}"`)}</div>`).join('') : '<p class="muted">Loading accounts.</p>'}
      <p class="muted small" style="margin-top:12px">Admins manage everything. Adults use every part of the app except managing people. Kids see the calendar, tasks, groceries, chat and suggestions, but not money. Display accounts can only look, which suits the TV.</p></section>` : ''}
    <div class="grid g2 sect"><section class="panel"><header><h2>Look and times</h2></header><div class="stack">
      <div><div class="muted small" style="margin-bottom:6px">Theme</div><div class="seg">${[['auto','Auto'],['light','Light'],['dark','Dark']].map(([k, l]) => `<button data-act="theme" data-t="${k}" aria-pressed="${P.theme === k}">${l}</button>`).join('')}</div></div>
      <div class="row"><label class="f"><span>Day starts</span><input type="time" data-change="wake0" value="${H.hhmm(P.wake[0])}"></label><label class="f"><span>Day ends</span><input type="time" data-change="wake1" value="${H.hhmm(P.wake[1])}"></label></div>
      <p class="muted small">Open time is counted between these hours, so sleep never looks like free time.</p></div></section>
    <section class="panel"><header><h2>Your data</h2></header><div class="tools">${btn('export', 'Download a backup', 'sm')}${btn('import', 'Restore backup', 'sm')}${btn('sample', 'Load sample family', 'sm ghost')}${btn('wipe', 'Erase this device', 'sm danger ghost')}</div></section></div>`;
};

const syncPanel = () => {
  const on = !!H.cfg.code, st = H.sync.state, last = H.sync.last;
  const msg = !on ? 'Not connected to a household.' : st === 'busy' ? 'Syncing now…' : st === 'ok' ? 'Last synced ' + H.when(last) + '.' : st === 'auth' ? 'Signed out. Sign in again to sync.' : st === 'err' ? 'Last try failed: ' + e(H.sync.error || 'no connection') : 'Ready to sync.';
  return `<section class="panel sect"><header><div><h2>Sync</h2><p class="muted small">${msg} Hearth syncs by itself every few seconds while it is open. Use this to make sure this device has everything, now.</p></div>${btn('sync-now', 'Sync now', 'primary sm')}</header></section>`;
};
const notifyPanel = () => {
  if (!H.notifyOK()) return '';
  const n = H.prefs.notify || {}, on = !!n.on, allowed = !HearthWidgets.notifyAllowed || HearthWidgets.notifyAllowed();
  const chk = (k, label) => `<label style="display:flex;gap:10px;align-items:center;min-height:44px"><input type="checkbox" data-act="notify-kind" data-k="${k}" ${n[k] !== false ? 'checked' : ''}><span>${label}</span></label>`;
  const lead = n.ev == null ? 30 : n.ev;
  return `<section class="panel sect"><header><div><h2>Notifications</h2><p class="muted small">${on ? 'Hearth checks your server every few minutes and tells you what is new. Alerts can arrive up to about ten minutes late.' : 'Get an alert for family chat, upcoming events, suggestions and tasks due. Hearth checks your own server every few minutes; nothing goes through anyone else.'}</p></div>${btn('notify-toggle', on ? 'Turn off' : 'Turn on', on ? 'sm' : 'primary sm')}</header>
    ${on && !allowed ? `<p class="bad small" role="alert">Android is blocking Hearth notifications. ${btn('notify-allow', 'Allow in Android settings', 'sm')}</p>` : ''}
    ${on ? `<div class="tools" style="flex-direction:column;align-items:flex-start;gap:10px">${chk('chat', 'Family chat messages')}${chk('sug', 'Suggestions and replies')}${chk('brief', 'Daily briefing (events, tasks and weather at 7 am)')}${chk('tasks', 'Tasks due today (a note at 8 am)')}
      <div><div class="muted small" style="margin-bottom:6px">Remind me before an event</div><div class="seg">${[[0, 'Off'], [15, '15 min'], [30, '30 min'], [60, '1 hour']].map(([v, l]) => `<button data-act="notify-lead" data-v="${v}" aria-pressed="${lead === v}">${l}</button>`).join('')}</div></div></div>` : ''}</section>`;
};
V.more = () => `${head('More', '')}<div class="menu tiles">${['money','groceries','meals','goals','chat','ideas','household'].filter(k => k !== 'money' || H.canSeeMoney()).map(k => `<a data-act="go" data-v="${k}">${ico(k)}${H.NAV.find(n => n[0] === k)[1]}</a>`).join('')}</div>`+ notifyPanel() + syncPanel();

/* ================= Chat ================= */
const when = u => { const d = new Date(u), same = H.ymd(d) === H.today(); return same ? d.toLocaleTimeString([], { hour:'numeric', minute:'2-digit' }) : d.toLocaleDateString('en-US', { month:'short', day:'numeric' }) + ', ' + d.toLocaleTimeString([], { hour:'numeric', minute:'2-digit' }); };
H.when = when;
const multi = t => e(t).replace(/\n/g, '<br>');
V.chat = () => {
  const me = H.me(), msgs = H.list('chat').sort((a, b) => a.u - b.u).slice(-200), mod = H.allowed('chat-del');
  return head('Chat', 'Messages for everyone in the household.') +
    `<div class="chatbox"><div class="chatlog" id="chatlog" aria-live="polite">${msgs.map(m => { const mine = m.by === me.id || (!m.by && me.id === 'local');
      return `<div class="msg ${mine ? 'mine' : ''}"><div class="bub"><div class="small muted"><strong>${e(m.byName || m.by || 'Someone')}</strong> · ${when(m.u)}${mod ? ` <button class="btn ghost sm" style="min-height:0;padding:0 6px" data-act="chat-del" data-id="${m.id}" aria-label="Delete message">${ico('trash')}</button>` : ''}</div>${multi(m.text)}</div></div>`; }).join('') || '<div class="empty">No messages yet. Say hello.</div>'}</div>
    ${H.allowed('chat-send') ? `<form data-form="chat" class="chatform"><input type="text" name="text" placeholder="Write a message" autocomplete="off" required aria-label="Message">${btn('', 'Send', 'primary', 'type="submit"')}</form>` : '<p class="muted small">This account can read the chat but not post.</p>'}</div>`;
};
H.unreadChat = () => { const me = H.me(); return H.list('chat').filter(m => m.by !== me.id && m.u > (P.chatSeen || 0)).length; };

/* ================= Suggestions ================= */
const KINDS = ['Dinner idea', 'Outing or activity', 'Request', 'Other'];
V.ideas = () => {
  const list = H.list('suggestions').sort((a, b) => (a.status === 'open' ? 0 : 1) - (b.status === 'open' ? 0 : 1) || b.u - a.u), mod = H.allowed('idea-approve');
  const pill = s => `<span class="pill ${s === 'approved' ? 'good' : s === 'declined' ? 'bad' : ''}">${{ open:'Waiting', approved:'Approved', declined:'Not now' }[s] || 'Waiting'}</span>`;
  return head('Suggestions', 'Ideas and requests for the family. Parents can approve or decline them.') +
    (H.allowed('idea-send') ? `<form data-form="idea" class="row panel" style="align-items:end;margin-bottom:18px"><label class="f" style="flex:0 1 190px"><span>Kind</span><select name="kind">${KINDS.map(k => `<option>${k}</option>`).join('')}</select></label><label class="f" style="flex:3 1 240px"><span>What do you suggest?</span><input type="text" name="text" required placeholder="Taco night on Friday"></label><div style="flex:0 0 auto">${btn('', 'Send', 'primary', 'type="submit"')}</div></form>` : '') +
    (list.map(x => `<section class="panel" style="margin-bottom:12px"><header><div><div class="small muted">${e(x.kind || 'Idea')} · ${e(x.byName || 'Someone')} · ${when(x.u)}</div></div>${pill(x.status)}</header><p>${multi(x.text)}</p>${x.reply ? `<p class="small" style="margin-top:8px;padding-left:10px;border-left:3px solid var(--accent)"><strong>Reply:</strong> ${multi(x.reply)}</p>` : ''}
      ${mod ? `<div class="tools" style="margin-top:12px">${x.status !== 'approved' ? btn('idea-approve', 'Approve', 'sm primary', `data-id="${x.id}"`) : ''}${x.status !== 'declined' ? btn('idea-decline', 'Not now', 'sm', `data-id="${x.id}"`) : ''}${btn('idea-task', 'Make it a task', 'sm ghost', `data-id="${x.id}"`)}${btn('idea-del', ico('trash'), 'icon ghost', `data-id="${x.id}" aria-label="Delete"`)}</div>` : ''}</section>`).join('') || '<div class="empty">No suggestions yet. Have an idea? Add the first one.</div>');
};

/* ================= TV board ================= */
V.tv = () => {
  const t = H.today(), now = new Date(), nowMin = now.getHours() * 60 + now.getMinutes(), ms = H.list('members'), week = P.tvWeek;
  const clock = now.toLocaleTimeString([], { hour:'numeric', minute:'2-digit' });
  const dinner = H.mealOn(t);
  let body;
  if (!week) {
    const occ = H.occ(t, t);
    body = `<div class="tvgrid" style="--n:${Math.max(1, Math.min(ms.length, 6))}">${ms.map(m => {
      const mine = occ.filter(o => H.hasMember(o.ev, m.id)), tasks = H.list('tasks').filter(x => !x.done && H.taskWho(x).includes(m.id) && x.due && x.due <= t);
      const nextId = (mine.find(o => !o.ev.allDay && H.mins(o.ev.start) > nowMin) || { ev: {} }).ev.id, party = H.specials().some(s => s.days === 0 && s.mid === m.id);
      const evHtml = o => { const st = H.mins(o.ev.start), en = st + o.min, live = !o.ev.allDay && st <= nowMin && nowMin < en, past = !o.ev.allDay && en <= nowMin, soon = !!nextId && o.ev.id === nextId && st - nowMin <= 90;
        return `<div class="tvev ${past ? 'past' : ''} ${live ? 'now' : ''} ${soon ? 'soon' : ''}"><span>${live ? 'Now · ' : ''}${whenRange(o)}${soon ? ` · in ${H.dur(st - nowMin)}` : ''}</span> ${e(o.ev.title)}${live ? `<i class="tvprog" style="--p:${Math.round((nowMin - st) / Math.max(1, o.min) * 100)}%"></i>` : ''}</div>`; };
      return `<section class="tvcol ${party ? 'party' : ''}" style="--c:${m.color}"><h2>${party ? '🎂 ' : ''}${e(m.name)}</h2>${mine.map(evHtml).join('') || '<p class="tvmute">Nothing scheduled</p>'}${tasks.length ? `<h3>To do</h3>${tasks.map(x => `<div class="tvev"><span>${x.due < t ? 'Late' : 'Today'}</span> ${e(x.title)}</div>`).join('')}` : ''}</section>`;
    }).join('')}</div>`;
  } else {
    const days = Array.from({ length:7 }, (_, i) => H.addDaysS(t, i)), occ = H.occ(days[0], days[6]);
    body = `<div class="tvgrid" style="--n:7">${days.map(d => `<section class="tvcol day"><h2>${d === t ? 'Today' : H.fmtDate(d, { weekday:'short' })} <small>${H.pd(d).getDate()}</small></h2>${occ.filter(o => o.date === d).map(o => `<div class="tvev" style="--c:${H.color((o.ev.members || [])[0])}"><span>${whenRange(o)}</span> ${e(o.ev.title)}</div>`).join('') || '<p class="tvmute">Free</p>'}${H.mealText(H.mealOn(d)) ? `<h3>Dinner</h3><div class="tvev">${e(H.mealText(H.mealOn(d)))}</div>` : ''}</section>`).join('')}</div>`;
  }
  const party = H.specials().filter(x => x.days === 0), sp = H.specials().filter(x => x.days > 0 && x.days <= 60).slice(0, 3), wxk = H.X.weatherKind(), wxb = H.X.weatherBlock('tv');
  const slides = [];
  if (sp.length) slides.push(`<div class="tvs cdrow">${sp.map(x => H.X.card(x, true)).join('')}</div>`);
  if (!week && dinner && H.mealText(dinner)) slides.push(`<div class="tvs"><span class="tvk">Dinner tonight</span><strong class="tvbig">${e(H.mealText(dinner))}</strong></div>`);
  const fc = H.X.forecast(); if (fc) slides.push(`<div class="tvs"><span class="tvk">Forecast</span>${fc}</div>`);
  const wxd = H.X.weatherDetail && H.X.weatherDetail(); if (wxd) slides.push(`<div class="tvs"><span class="tvk">Today's sky</span>${wxd}</div>`);
  const gro = H.list('groceries').filter(g => !g.done).length; if (gro) slides.push(`<div class="tvs"><span class="tvk">Groceries</span><strong class="tvbig">${plural(gro, 'item')} to buy</strong></div>`);
  const chip = (c, t1, t2) => `<div class="tvchip" style="--c:${c || 'var(--line)'}"><span>${t1}</span>${t2}</div>`;
  // Tomorrow's first few events, then what is open on the to-do list, projects in progress and the next dinners.
  const tm = H.addDaysS(t, 1), tmEv = H.occ(tm, tm).sort((x, y) => (y.ev.allDay ? 1 : 0) - (x.ev.allDay ? 1 : 0) || H.mins(x.ev.start) - H.mins(y.ev.start)).slice(0, 4);
  if (!week && tmEv.length) slides.push(`<div class="tvs"><span class="tvk">Tomorrow</span><div class="tvchips">${tmEv.map(o => chip(H.color((o.ev.members || [])[0]), o.ev.allDay ? 'All day' : H.t12(H.mins(o.ev.start)), e(o.ev.title))).join('')}</div></div>`);
  const open = H.list('tasks').filter(x => !x.done), late = open.filter(x => x.due && x.due < t), dueSoon = open.filter(x => x.due && x.due >= t && x.due <= H.addDaysS(t, 3)).sort((x, y) => x.due.localeCompare(y.due));
  if (open.length) { const top = late.concat(dueSoon).slice(0, 3); slides.push(`<div class="tvs"><span class="tvk">To do</span><strong class="tvbig">${open.length} open${late.length ? ` <span class="tvlate">${late.length} late</span>` : ''}</strong><div class="tvchips">${top.map(x => chip(H.color(H.taskWho(x)[0]), x.due < t ? 'Late' : x.due === t ? 'Today' : H.fmtDate(x.due, { weekday: 'short' }), e(x.title))).join('')}</div></div>`); }
  const pr = H.list('projects').map(p => { const ts = H.list('tasks').filter(x => x.projectId === p.id), d = ts.filter(x => x.done).length; return { p, pct: ts.length ? Math.round(d / ts.length * 100) : 0, n: ts.length }; }).filter(x => x.n && x.pct < 100).slice(0, 3);
  if (pr.length) slides.push(`<div class="tvs"><span class="tvk">Projects</span><div class="tvchips">${pr.map(x => `<div class="tvchip prj" style="--c:${H.color(x.p.memberId) || 'var(--line)'}"><span>${x.pct}%</span>${e(x.p.title)}<i class="tvprog" style="--p:${x.pct}%"></i></div>`).join('')}</div></div>`);
  const dn = [1, 2, 3, 4, 5].map(i => H.addDaysS(t, i)).map(d => [d, H.mealText(H.mealOn(d))]).filter(x => x[1]).slice(0, 3);
  if (!week && dn.length) slides.push(`<div class="tvs"><span class="tvk">Dinners ahead</span><div class="tvchips">${dn.map(([d, m]) => chip('', H.fmtDate(d, { weekday: 'short' }), e(m))).join('')}</div></div>`);
  const si = (H.ui.tvSlide || 0) % Math.max(1, slides.length);
  return `<div class="tvboard" data-wx="${wxk}" data-alert="${H.X.alertLevel()}"><div class="wxfx" aria-hidden="true"></div><header class="tvh"><div><div class="tvclock">${clock}</div><div class="tvdate">${H.fmtDate(t, { weekday:'long', month:'long', day:'numeric' })}</div>${H.obs && H.obs(t).length ? `<div class="tvobs">${H.obs(t).slice(0, 2).map(o => e(o.name)).join(' · ')}</div>` : ''}</div>${wxb ? `<div class="tvwx">${wxb}</div>` : ''}<button class="btn tvmb" data-act="tv-menu" aria-label="Menu" aria-haspopup="true" aria-expanded="${!!H.ui.tvMenu}"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>${H.ui.tvMenu ? `<div class="tvmenu tools" role="menu">${btn('tv-mode', week ? 'Show today' : 'Show the week', 'primary')}${btn('tv-refresh', 'Refresh', 'ghost')}${btn('tv-theme', 'Theme: ' + ({ dark:'Dark', light:'Light', auto:'Auto' }[P.theme] || 'Dark'), 'ghost')}${btn('tv-idle', 'Dim after: ' + (+P.tvIdle ? P.tvIdle + ' min' : 'Off'), 'ghost')}${window.HearthNative && HearthNative.openScreensaverSettings ? btn('tv-saver', 'TV screen saver', 'ghost') : ''}${btn('signout', 'Sign out', 'ghost')}</div>` : ''}</header>${H.X.alertBar(true)}${party.length ? `<div class="tvparty" role="status">${party.map(x => `<span>${x.emoji}</span> ${x.kind === 'birthday' ? `Happy birthday, ${e(x.name)}!${x.age ? ` Turning ${x.age} today` : ''}` : e(x.title)} <span>${x.emoji}</span>`).join(' &nbsp; ')}</div>` : ''}${body}<footer class="tvf" data-n="${slides.length}">${slides.map((x, i) => x.replace('class="tvs', `class="tvs${i === si ? ' on' : ''}`)).join('')}</footer></div>`;
};

H.taskRow = taskRow;
H.vh = { head, btn, who, bar, plural };
})();
