/* Hearth UI: shell, onboarding, dialogs, and every action. */
(() => {
const e = H.esc, P = H.prefs, A = {}, C = {}, F = {};
const $ = (s, r = document) => r.querySelector(s);
const ico = H.ico;
let pairTimer;
const pairStop = () => { clearInterval(pairTimer); pairTimer = null; };
const pairPoll = async () => {
  const pr = ob.pair; if (!pr) return pairStop();
  if (Date.now() > pr.until) { pairStop(); ob.pair = null; ob.step = 'pair'; ob.msg = 'That pairing code expired. Enter the household code to get a new one.'; return draw(); }
  try {
    const j = await H.pairPoll(pr.id, pr.secret);
    if (j.status !== 'ok') return;
    pairStop(); ob.pair = null; await H.pairDone(j, pr.code); ob.back = false; ob.step = 'start'; H.render();
  } catch (er) { if (er.status === 410) { pairStop(); ob.pair = null; ob.step = 'pair'; ob.msg = er.message; draw(); } }
};
const ob = { step:'start', msg:'', code:'', email:'', back:false };

/* ---------- theme ---------- */
let dreaming = H.dream, lastInput = Date.now();
const applyTheme = () => { document.documentElement.dataset.theme = dreaming ? 'dark' : P.theme === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : P.theme; };
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

const toast = msg => { const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg; document.body.append(t); setTimeout(() => t.remove(), 2600); };

/* ---------- render ---------- */
let lastView = '', lastCal = 0, lastCalX = null;
let loadingPeople = false;
function draw() {
  const app = $('#app'), cal = $('#calbody'); if (cal) { lastCal = cal.scrollTop; lastCalX = cal.scrollLeft; }
  const y = scrollY, same = lastView === P.view, act = document.activeElement, focusSel = act && act.dataset && act.dataset.act ? `[data-act="${act.dataset.act}"]` + ['id', 'v', 'date', 'm', 'k'].filter(k => act.dataset[k]).map(k => `[data-${k}="${act.dataset[k]}"]`).join('') : '', keep = act && act.form && act.form.dataset.form && act.name ? { f: act.form.dataset.form, n: act.name, v: act.value } : null;
  const gate = H.X.kidsGate(); if (gate) { app.innerHTML = gate; app.style.display = 'block'; lastView = ''; return; }
  if (!H.cfg.setup || (H.tv && !H.cfg.token)) { app.innerHTML = onboarding(); app.style.display = 'block'; lastView = ''; return; }
  app.style.display = '';
  H.autoPost();   // log planned income and bills whose day has come (safe to repeat: ids are fixed per item and day)
  if (H.tv) { app.style.display = 'block'; app.innerHTML = H.V.tv(); lastView = 'tv'; H.X.hydrate(app); H.X.after(); H.X.tvTick && H.X.tvTick(app); fitNames(app); return; }
  if (H.kids && !H.X.kidTabs().some(([k]) => k === P.view)) P.view = 'kapps';
  let view = H.V[P.view] ? P.view : 'today';
  if (view === 'money' && !H.canSeeMoney()) view = 'today';
  const money = H.canSeeMoney(), unread = H.unreadChat(), badge = n => n ? `<span class="badge">${n}</span>` : '';
  const side = (H.kids ? H.X.kidTabs() : H.NAV.filter(([k]) => (k !== 'money' || money) && (k !== 'checkin' || H.role() !== 'viewer') && (k !== 'kids' || money))).map(([k, l]) => `<a data-act="go" data-v="${k}" ${view === k ? 'aria-current="page"' : ''} tabindex="0" role="link">${ico(k)}${l}${k === 'chat' ? badge(unread) : ''}</a>`).join('');
  const moreSet = ['groceries', 'meals', 'photos', 'checkin', 'kids', 'goals', 'chat', 'ideas', 'household', 'more'].concat(money ? ['money'] : []), cur = moreSet.includes(view) ? 'more' : view;
  const tabs = (H.kids ? H.X.kidTabs() : [['today','Today'],['calendar','Calendar'],['hours','Hours'],['tasks','Tasks'],['more','More']]).map(([k, l]) => `<a data-act="go" data-v="${k}" ${cur === k ? 'aria-current="page"' : ''} tabindex="0" role="link">${ico(k)}${l}${k === 'more' ? badge(unread) : ''}</a>`).join('');
  app.innerHTML = `<nav class="side" aria-label="Main"><div class="brand">${H.logo()}<div>Hearth<small>${e(H.cfg.name || 'Your household')}</small></div></div><div class="nav">${side}</div><div class="grow"></div>
    <div class="syncdot" id="syncdot"></div><a class="btn ghost" data-act="theme-cycle" style="justify-content:flex-start" role="button" tabindex="0">${ico('hours')}Theme: ${P.theme}</a></nav>
    <main id="main">${H.V[view]()}</main><nav class="tabbar" aria-label="Main">${tabs}</nav>`;
  lastView = view; H.syncStatus();
  if (H.REPORTS[view] && (view !== 'money' || money)) { const tl = $('#main .head .tools') || (() => { const hd = $('#main .head'); const d = document.createElement('div'); d.className = 'tools'; hd && hd.append(d); return d; })(); tl.insertAdjacentHTML('afterbegin', `<button class="btn" data-act="report" data-s="${view}">Report</button>`); }
  applyRole(app); H.X.hydrate(app); H.X.after();
  if (view === 'chat') { P.chatSeen = Date.now(); H.savePrefs(); app.querySelectorAll('.badge').forEach(b => b.remove()); const lg = $('#chatlog'); if (lg) lg.scrollTop = lg.scrollHeight; }
  if (keep) { const i = $(`form[data-form=${keep.f}] [name=${keep.n}]`); if (i) { i.value = keep.v; i.focus(); } }
  else if (focusSel && same) { const f = $(focusSel, app); if (f && !f.disabled) f.focus({ preventScroll: true }); }
  document.title = (view === 'today' ? 'Hearth' : `${(H.NAV.find(n => n[0] === view) || ['', 'More'])[1]} · Hearth`);
  if (view === 'household' && H.role() === 'admin' && H.cfg.token && H.cfg.code && !H.ui.people && !loadingPeople) { loadingPeople = true; H.people().then(p => { H.ui.people = p; loadingPeople = false; H.render('remote'); }, () => { H.ui.people = []; loadingPeople = false; }); }
  const nb = $('#calbody');
  if (nb && innerWidth < 760 && P.calMode === 'week') { const tc = $('.col.today', nb); nb.scrollLeft = same && lastCalX != null ? lastCalX : (tc ? Math.max(0, tc.offsetLeft - 56) : 0); }
  if (nb) { const now = new Date(), nm = now.getHours() * 60 + now.getMinutes(), nl = $('#nowline'); if (nl) nl.style.top = (nm - 300) / 60 * 44 + 'px'; nb.scrollTop = same && lastCal ? lastCal : Math.max(0, (Math.max(nm - 90, 420) - 300) / 60 * 44 - 10); }
  else if (same && view !== 'chat') scrollTo(0, y);
  tick();
}
/** Hide or disable what this account is not allowed to do. The server enforces the same rules. */
function applyRole(root) {
  if (H.role() === 'admin') return;
  root.querySelectorAll('[data-act]').forEach(el => { const a = el.dataset.act; if (H.allowed(a)) return; if (el.matches('input.check')) el.disabled = true; else if (el.tagName === 'BUTTON' && !el.classList.contains('t') && a !== 'ev-edit' && a !== 'slot') el.style.display = 'none'; });
  root.querySelectorAll('form[data-form]').forEach(f => { if (!H.formAllowed(f.dataset.form)) f.style.display = 'none'; });
  if (!['admin', 'adult'].includes(H.role())) root.querySelectorAll('[data-change=meal]').forEach(i => i.disabled = true);
}
/** A compact snapshot for the Android home-screen widgets. */
function widgetSnapshot() {
  const t = H.today();
  if (!H.cfg.setup) return { day: t, empty: true };
  const money = H.canSeeMoney() ? (() => { const [f, to] = H.monthRange(t), tx = H.list('transactions').filter(x => x.date >= f && x.date <= to), i = tx.filter(x => x.type === 'in').reduce((a, x) => a + x.amount, 0), o = tx.filter(x => x.type === 'out').reduce((a, x) => a + x.amount, 0); const cats = H.list('categories').filter(c => c.type === 'out').map(c => { const sp = tx.filter(x => x.type === 'out' && x.cat === c.id).reduce((a, x) => a + x.amount, 0), lim = H.catPlanned(c, 'month'); return { id: c.id, name: c.name, spent: H.money(sp, 1), plan: lim ? H.money(lim, 1) : '', pct: lim ? Math.round(sp / lim * 100) : 0, over: !!lim && sp > lim, left: lim ? (sp > lim ? H.money(sp - lim, 1) + ' over' : H.money(lim - sp, 1) + ' left') : '' }; }); return { left: H.money(i - o, 1), in: H.money(i, 1), out: H.money(o, 1), neg: i - o < 0, cats }; })() : null;
  const dinner = H.mealOn(t);
  const evOf = o => { const ms = (o.ev.members || []).map(H.member).filter(Boolean); return { m: o.ev.allDay ? -1 : H.mins(o.ev.start), t: o.ev.allDay ? 'All day' : H.t12(H.mins(o.ev.start)) + (o.ev.end ? ' – ' + H.t12(H.mins(o.ev.end)) : ''), title: o.ev.title, c: ms.length ? ms[0].color : '#64748B', cs: ms.map(x => x.color), who: ms.map(x => x.name).join(', ') }; };
  const days = Array.from({ length: 7 }, (_, i) => { const d = H.addDaysS(t, i); return { date: d, label: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : H.fmtDate(d, { weekday: 'long', month: 'short', day: 'numeric' }), events: H.occ(d, d).sort((a, b) => (b.ev.allDay ? 1 : 0) - (a.ev.allDay ? 1 : 0)).slice(0, 20).map(evOf) }; });
  const calFrom = H.ymd(new Date(H.pd(t).getFullYear(), H.pd(t).getMonth() - 1, 1)), calTo = H.ymd(new Date(H.pd(t).getFullYear(), H.pd(t).getMonth() + 5, 0)), cal = {};
  for (const o of H.occ(calFrom, calTo)) { const c = (o.ev.members || []).map(H.color).filter(Boolean), list = cal[o.date] || (cal[o.date] = []); for (const col of (c.length ? c : ['#64748B'])) if (!list.includes(col) && list.length < 4) list.push(col); }
  return { day: t, money, weather: (H.X && H.X.weatherLine ? H.X.weatherLine() : ''), wx: (H.X && H.X.weatherSnap ? H.X.weatherSnap() : null), dinner: dinner ? H.mealText(dinner) : '', days, cal, members: H.list('members').map(m => ({ id: m.id, name: m.name, color: m.color })),
    events: H.occ(t, t).sort((a, b) => (b.ev.allDay ? 1 : 0) - (a.ev.allDay ? 1 : 0)).slice(0, 12).map(o => { const ms = (o.ev.members || []).map(H.member).filter(Boolean); return { m: o.ev.allDay ? -1 : H.mins(o.ev.start), t: o.ev.allDay ? 'All day' : H.t12(H.mins(o.ev.start)) + (o.ev.end ? ' – ' + H.t12(H.mins(o.ev.end)) : ''), title: o.ev.title, c: ms.length ? ms[0].color : '#64748B', cs: ms.map(x => x.color), who: ms.map(x => x.name).join(', ') }; }),
    projects: H.list('projects').map(p => { const ts = H.list('tasks').filter(x => x.projectId === p.id), d = ts.filter(x => x.done).length; return { mid: p.memberId || '', title: p.title, done: d, total: ts.length, pct: ts.length ? Math.round(d / ts.length * 100) : 0, over: !!p.due && p.due < t, due: p.due ? H.fmtDate(p.due, { month: 'short', day: 'numeric' }) : '', who: (H.member(p.memberId) || {}).name || '' }; }).filter(p => !p.total || p.done < p.total).slice(0, 15),
    tasks: H.list('tasks').filter(x => !x.done).sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999')).slice(0, 40).map(x => ({ id: x.id, mid: H.taskWho(x)[0] || '', mids: H.taskWho(x), dd: x.due || '', title: x.title, late: !!x.due && x.due < t, now: !!x.due && x.due <= t, due: x.due ? (x.due === t ? 'today' : H.fmtDate(x.due, { weekday: 'short', month: 'short', day: 'numeric' })) : '', c: H.color(H.taskWho(x)[0]), who: H.taskWho(x).map(i => H.member(i).name).join(', ') })),
    groceries: H.list('groceries').filter(x => !x.done).slice(0, 40).map(x => ({ name: x.name, qty: x.qty })) };
}
/** Called by the Android widgets' Add buttons (through MainActivity) to jump straight to a new-entry screen. */
H.widgetAction = name => {
  if (!H.cfg.setup) return false;
  const map = { 'task-new': () => A['task-new']({ dataset: {} }), 'ev-new': () => A['ev-new']({ dataset: {} }), 'tx-in': () => A['tx-new']({ dataset: { type: 'in' } }), 'tx-out': () => A['tx-new']({ dataset: { type: 'out' } }) };
  const go = /^go:(chat|ideas|tasks|groceries|today|photos|checkin)$/.exec(name);
  if (go) { document.querySelectorAll('dialog[open]').forEach(d => d.close()); H.prefs.view = go[1]; H.savePrefs(); H.render(); return true; }
  const cd = /^cal:(\d{4}-\d{2}-\d{2})$/.exec(name);
  if (cd) {
    document.querySelectorAll('dialog[open]').forEach(d => d.close());
    H.prefs.view = 'calendar'; H.prefs.calMode = 'day'; H.prefs.anchor = cd[1]; H.savePrefs(); H.render(); return true;
  }
  if (name === 'g-add') {
    document.querySelectorAll('dialog[open]').forEach(d => d.close());
    H.prefs.view = 'groceries'; H.savePrefs(); H.render();
    setTimeout(() => { const i = document.querySelector('form[data-form="grocery"] input[name="name"], #main input[name="name"]'); if (i) { i.focus(); i.scrollIntoView({ block: 'center' }); } }, 80);
    return true;
  }
  if (!map[name]) return false;
  if (name !== 'ev-new' && !H.canSeeMoney()) return false;
  document.querySelectorAll('dialog[open]').forEach(d => d.close());
  map[name](); return true;
};
/** Ticks and unticks made on the Android widget wait in the phone until the app is open; apply them here. */
H.applyWidgetPending = () => {
  if (!window.HearthWidgets || !HearthWidgets.takePending) return;
  let m; try { m = JSON.parse(HearthWidgets.takePending() || '{}'); } catch { return; }
  for (const [id, done] of Object.entries(m)) { const t = H.get('tasks', id); if (t && !!t.done !== !!done) { t.done = !!done; H.put('tasks', t); } }
};
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(H.applyWidgetPending, 200); });
setTimeout(H.applyWidgetPending, 1500);
/** Tells the Android app how to check for notifications: server, sign-in and what this person wants to hear about. */
H.notifyOK = () => !!(window.HearthWidgets && HearthWidgets.notifySupported && HearthWidgets.notifySupported());
let lastNotify = '';
H.pushNotify = () => {
  if (!H.notifyOK()) return;
  const n = H.prefs.notify || {}, ready = H.cfg.token && H.cfg.code && (H.cfg.url || '').startsWith('https://');
  const cfg = JSON.stringify({ enabled: !!n.on && !!ready, url: H.cfg.url || '', code: H.cfg.code || '', token: H.cfg.token || '', tz: (Intl.DateTimeFormat().resolvedOptions() || {}).timeZone || '', chat: n.chat !== false, sug: n.sug !== false, ev: n.ev == null ? 30 : n.ev, tasks: n.tasks !== false, brief: n.brief !== false, next: !!n.next, wx: H.X.weatherLine() });
  if (cfg === lastNotify) return; lastNotify = cfg;
  try { HearthWidgets.notifyConfig(cfg); } catch {}
};
setTimeout(H.pushNotify, 2500);
let widgetTimer;
const pushWidgets = () => { if (!window.HearthWidgets) return; clearTimeout(widgetTimer); widgetTimer = setTimeout(() => { try { HearthWidgets.snapshot(JSON.stringify(widgetSnapshot())); } catch {} H.pushNotify(); }, 1500); };
/** TV: a long name shrinks until it fits its card. */
const fitNames = root => root.querySelectorAll('.tvcol h2').forEach(h => { let f = parseFloat(getComputedStyle(h).fontSize); while (h.scrollWidth > h.clientWidth && f > 12) h.style.fontSize = (f -= 1) + 'px'; });
H.render = src => { if (src === 'remote' && document.querySelector('dialog[open]')) return; draw(); pushWidgets(); };
H.syncStatus = () => { const d = $('#syncdot'); if (!d) return; const s = H.sync.state; d.innerHTML = `<i class="${s}"></i>${H.cfg.code ? ({ ok:'Synced', busy:'Syncing', idle:'Connecting', err:'Offline', gone:'No access', auth:'Signed out' }[s] + ' · ' + H.cfg.code) : 'This device only'}`; };
const tick = () => document.querySelectorAll('[data-elapsed]').forEach(el => { const s = Math.max(0, Math.floor((Date.now() - +el.dataset.elapsed) / 1000)); el.textContent = `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; });
setInterval(tick, 1000);
setInterval(() => { const nl = $('#nowline'); if (nl) { const n = new Date(); nl.style.top = (n.getHours() * 60 + n.getMinutes() - 300) / 60 * 44 + 'px'; } }, 60000);

/* ---------- dialogs ---------- */
function modal({ title, body, save = 'Save', onSave, buttons = [], sub = '', noSave = false }) {
  const d = document.createElement('dialog');
  d.innerHTML = `<form method="dialog"><div class="dh"><h2>${title}</h2>${sub ? `<p class="muted small">${sub}</p>` : ''}</div><div class="db">${body}<p class="bad small" data-err hidden role="alert"></p></div><div class="df">${buttons.map((b, i) => `<button type="button" class="btn ${b.cls || ''}" data-btn="${i}">${b.label}</button>`).join('')}<span class="sp"></span><button type="button" class="btn" data-close>${noSave ? 'Close' : 'Cancel'}</button>${noSave ? '' : `<button class="btn primary" type="submit">${save}</button>`}</div></form>`;
  $('#dialogs').append(d);
  const close = () => d.close();
  d.err = m => { const p = $('[data-err]', d); p.textContent = m; p.hidden = !m; };
  d.addEventListener('click', ev => {
    if (ev.target === d || ev.target.closest('[data-close]')) return close();
    const t = ev.target.closest('[data-tog]'); if (t) t.setAttribute('aria-pressed', t.getAttribute('aria-pressed') !== 'true');
    const pk = ev.target.closest('[data-pick]'); if (pk) { pk.parentElement.querySelectorAll('[data-pick]').forEach(b => b.setAttribute('aria-pressed', b === pk)); $('input[name=' + pk.dataset.pick + ']', d).value = pk.dataset.v; }
    const b = ev.target.closest('[data-btn]'); if (b && buttons[b.dataset.btn].fn(d) !== false) close();
  });
  d.addEventListener('change', ev => { if (ev.target.name === 'category') d.querySelectorAll('[data-cat]').forEach(x => { x.hidden = !x.dataset.cat.split(' ').includes(ev.target.value); }); if (ev.target.name === 'repeat') $('[data-days]', d).hidden = ev.target.value !== 'weekly', $('[data-until]', d).hidden = ev.target.value === 'none'; });
  $('form', d).addEventListener('submit', ev => { ev.preventDefault(); if (onSave && onSave(new FormData(ev.target), d) === false) return; close(); });
  d.addEventListener('close', () => d.remove());
  d.showModal();
  const first = $('input:not([type=hidden]),select', d); if (first && !matchMedia('(pointer:coarse)').matches) first.focus();
  return d;
}
const field = (label, input, cls = '') => `<label class="f ${cls}"><span>${label}</span>${input}</label>`;
const opts = (list, sel) => list.map(([v, l]) => `<option value="${v}" ${v === sel ? 'selected' : ''}>${e(l)}</option>`).join('');
const num = v => (v === '' || v == null ? '' : +v);
const pressed = (arr, id) => arr.includes(id);
const tog = (id, label, on, c) => `<button type="button" class="chip" ${c ? `style="--c:${c}"` : ''} data-tog data-id="${id}" aria-pressed="${on}">${e(label)}</button>`;
const picked = (d, sel) => [...d.querySelectorAll(sel + '[aria-pressed=true]')].filter(b => !b.hasAttribute('data-any')).map(b => b.dataset.id);
const cats = type => [['', 'No category']].concat(H.list('categories').filter(c => !type || c.type === type).map(c => [c.id, c.name]));

/* ---------- event dialog ---------- */
const multi = t => e(t).replace(/\n/g, '<br>');
const commentsBlock = '<div style="margin-top:6px;border-top:1px solid var(--line);padding-top:14px"><h3>Comments</h3><div data-clist style="margin:8px 0"></div><div class="row" style="flex-wrap:nowrap;display:none" data-cform><input type="text" data-cinput placeholder="Add a comment" aria-label="Comment" autocomplete="off"><button type="button" class="btn" data-cpost style="flex:0 0 auto">Post</button></div></div>';
function wireComments(d, ev, key = 'eventId') {
  const draw = () => { $('[data-clist]', d).innerHTML = H.list('comments').filter(c => c[key] === ev.id).sort((a, b) => a.u - b.u).map(c => `<div class="cmt"><div class="small muted"><strong>${e(c.byName || 'Someone')}</strong> · ${H.when(c.u)}</div>${multi(c.text)}</div>`).join('') || '<p class="muted small">No comments yet.</p>'; };
  draw();
  if (!H.allowed('chat-send')) return;
  $('[data-cform]', d).style.display = 'flex';
  const post = () => { const i = $('[data-cinput]', d), t = i.value.trim(); if (!t) return; const me = H.me(); H.put('comments', { [key]: ev.id, text: t, by: me.id, byName: me.name }); i.value = ''; draw(); };
  $('[data-cpost]', d).addEventListener('click', post);
  $('[data-cinput]', d).addEventListener('keydown', k => { if (k.key === 'Enter') { k.preventDefault(); post(); } });
}
function eventDialog(ev, date, preset = {}) {
  const isNew = !ev;
  if (ev && !H.allowed('ev-save')) {   // kids and display accounts can read an event and join the discussion
    const d = modal({ title: e(ev.title), noSave: true, sub: `${H.fmtDate(date, { weekday:'long', month:'long', day:'numeric' })} · ${ev.allDay ? 'All day' : H.t12(H.mins(ev.start)) + ' – ' + H.t12(H.mins(ev.end))}`, body: `<div class="chips">${(ev.members || []).map(id => `<span class="who" style="--c:${H.color(id)}">${e((H.member(id) || {}).name)}</span>`).join('')}</div>${ev.note ? `<p>${multi(ev.note)}</p>` : ''}${H.X.fileList(ev.id)}${commentsBlock}` });
    H.X.hydrate(d); return wireComments(d, ev);
  } ev = ev || Object.assign({ title:'', members:[], date, start:'09:00', end:'10:00', kind:'other', repeat:'none', days:[], until:'', jobId:'', needId:'', income:'', expense:'', cat:'', note:'' }, preset);
  const ms = H.list('members'), days = H.repeatDays(ev);
  const d = modal({ title: isNew ? 'Add to calendar' : 'Edit event', save: isNew ? 'Add' : 'Save changes',
    body: `${field('What', `<input type="text" name="title" value="${e(ev.title)}" required placeholder="Soccer practice">`)}
      <div><div class="muted small" style="font-weight:600;margin-bottom:6px">Who</div><div class="chips">${ms.map(m => tog(m.id, m.name, pressed(ev.members || [], m.id), m.color)).join('')}</div></div>
      <div class="row">${field('Date', `<input type="date" name="date" value="${ev.date}" required>`)}<label class="f" style="flex-direction:row;align-items:center;gap:8px;justify-content:flex-end"><input type="checkbox" name="allDay" ${ev.allDay ? 'checked' : ''} style="width:auto;min-height:0"><span style="font-weight:400;color:var(--ink)">All day</span></label></div>
      <div class="row" data-times ${ev.allDay ? 'hidden' : ''}>${field('Starts', `<input type="time" name="start" value="${ev.allDay ? '09:00' : ev.start}" ${ev.allDay ? '' : 'required'}>`)}${field('Ends', `<input type="time" name="end" value="${ev.allDay ? '10:00' : ev.end}" ${ev.allDay ? '' : 'required'}>`)}</div>
      <div class="row">${field('Type', `<select name="kind">${opts(Object.entries(H.KINDS), ev.kind)}</select>`)}${field('Repeats', `<select name="repeat">${opts([['none','Does not repeat'],['daily','Every day'],['weekdays','Weekdays'],['weekly','Certain days each week'],['monthly','Monthly']], ev.repeat || 'none')}</select>`)}</div>
      <div data-days ${ev.repeat === 'weekly' ? '' : 'hidden'}><div class="dayrow">${['S','M','T','W','T','F','S'].map((l, i) => `<button type="button" data-tog data-id="${i}" aria-pressed="${days.includes(i)}" aria-label="${['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][i]}">${l}</button>`).join('')}</div></div>
      <div data-until ${ev.repeat && ev.repeat !== 'none' ? '' : 'hidden'}>${field('Repeats until (optional)', `<input type="date" name="until" value="${ev.until || ''}">`)}</div>
      <div class="row">${field('Job', `<select name="jobId"><option value="">None</option>${opts(H.list('jobs').map(j => [j.id, j.name]), ev.jobId)}</select>`)}${field('Counts toward a time need', `<select name="needId"><option value="">None</option>${opts(H.list('needs').map(n => [n.id, n.title]), ev.needId)}</select>`)}</div>
      <div class="row">${field('Pay for each time', `<input type="number" name="income" min="0" step="0.01" value="${e(ev.income)}" placeholder="Auto from job rate">`)}${field('Cost each time', `<input type="number" name="expense" min="0" step="0.01" value="${e(ev.expense)}" placeholder="0.00">`)}${field('Budget category', `<select name="cat">${opts(cats(), ev.cat)}</select>`)}</div>
      ${field('Notes', `<textarea name="note">${e(ev.note)}</textarea>`)}${H.X.filesField(ev.id || '')}${isNew ? '' : commentsBlock}`,
    buttons: isNew ? [] : [
      { label:'Delete', cls:'danger ghost', fn: () => { if (ev.repeat !== 'none' && !confirm('Delete every occurrence of this event?')) return false; H.del('events', ev.id); } },
      ...(ev.repeat !== 'none' ? [{ label:'Skip this day', cls:'ghost', fn: () => { ev.skip = (ev.skip || []).concat(date); H.put('events', ev); } }] : []),
      ...((H.evIncome(ev) || H.evExpense(ev)) ? [{ label:'Log money', cls:'ghost', fn: () => { H.logEventMoney(ev, date); toast('Added to Money'); } }] : [])],
    onSave: (fd, dlg) => {
      const members = picked(dlg, '[data-tog][data-id]:not([aria-label])').filter(id => H.member(id));
      if (!members.length) return dlg.err('Pick who this is for.'), false;
      const rec = Object.assign({}, ev, { title: fd.get('title').trim(), members, date: fd.get('date'), allDay: !!fd.get('allDay'), start: fd.get('allDay') ? '00:00' : fd.get('start'), end: fd.get('allDay') ? '23:59' : fd.get('end'), kind: fd.get('kind'), repeat: fd.get('repeat'),
        days: fd.get('repeat') === 'weekly' ? picked(dlg, '.dayrow [data-tog]').map(Number) : [], until: fd.get('repeat') === 'none' ? '' : fd.get('until'), jobId: fd.get('jobId'), needId: fd.get('needId'), income: num(fd.get('income')), expense: num(fd.get('expense')), cat: fd.get('cat'), note: fd.get('note') });
      if (rec.repeat === 'weekly' && !rec.days.length) return dlg.err('Pick at least one day of the week.'), false;
      H.X.adopt(dlg, H.put('events', rec));
    } });
  d.addEventListener('change', ev2 => { if (ev2.target.name === 'allDay') { const box = d.querySelector('[data-times]'); box.hidden = ev2.target.checked; box.querySelectorAll('input').forEach(i => { i.required = !ev2.target.checked; }); } });
  H.X.wireFiles(d, ev.id || '');
  if (!isNew) wireComments(d, ev);
}

/* ---------- other dialogs ---------- */
function needDialog(n) {
  n = n || { title:'', memberId: H.list('members')[0]?.id, hours:5, period:'week', due:'', block:2 };
  const edit = !!n.id;
  modal({ title: edit ? 'Edit time need' : 'New time need', sub:'How much time something takes. Hearth checks the calendar for room.',
    body: `${field('What', `<input type="text" name="title" value="${e(n.title)}" required placeholder="Side work, homework, study">`)}
      <div class="row">${field('Who', `<select name="memberId">${H.memberOpts(n.memberId)}</select>`)}${field('Hours', `<input type="number" name="hours" min="0.5" step="0.5" value="${n.hours}" required>`)}</div>
      <div class="row">${field('How often', `<select name="period">${opts([['week','Every week'],['month','Every month'],['date','In total, by a date']], n.period)}</select>`)}${field('Deadline (for “by a date”)', `<input type="date" name="due" value="${n.due || ''}">`)}</div>
      ${field('Longest sitting, in hours', `<input type="number" name="block" min="0.5" step="0.5" value="${n.block || 2}">`)}`,
    buttons: edit ? [{ label:'Delete', cls:'danger ghost', fn: () => { H.del('needs', n.id); } }] : [],
    onSave: (fd, d) => { const rec = Object.assign({}, n, { title: fd.get('title').trim(), memberId: fd.get('memberId'), hours: +fd.get('hours'), period: fd.get('period'), due: fd.get('due'), block: +fd.get('block') || 2 }); if (rec.period === 'date' && !rec.due) return d.err('Pick a deadline.'), false; H.put('needs', rec); } });
}
function jobDialog(j) {
  j = j || { name:'', memberId: H.list('members')[0]?.id, rate:20 };
  modal({ title: j.id ? 'Edit job' : 'New job', body: `${field('Job', `<input type="text" name="name" value="${e(j.name)}" required placeholder="Warehouse shifts">`)}<div class="row">${field('Who', `<select name="memberId">${H.memberOpts(j.memberId)}</select>`)}${field('Pay per hour', `<input type="number" name="rate" min="0" step="0.01" value="${j.rate}" required>`)}</div>`,
    buttons: j.id ? [{ label:'Delete', cls:'danger ghost', fn: () => H.del('jobs', j.id) }] : [],
    onSave: fd => H.put('jobs', Object.assign({}, j, { name: fd.get('name').trim(), memberId: fd.get('memberId'), rate: +fd.get('rate') })) });
}
function logDialog(pre = {}) {
  modal({ title:'Add tracked time', body: `<div class="row">${field('Who', `<select name="memberId">${H.memberOpts(pre.memberId)}</select>`)}${field('Date', `<input type="date" name="date" value="${H.today()}">`)}${field('Hours', `<input type="number" name="hours" step="0.25" min="0.25" value="1" required>`)}</div>
    <div class="row">${field('Time need', `<select name="needId"><option value="">None</option>${opts(H.list('needs').map(n => [n.id, n.title]), pre.need)}</select>`)}${field('Job', `<select name="jobId"><option value="">None</option>${opts(H.list('jobs').map(j => [j.id, j.name]))}</select>`)}</div>${field('Note', `<input type="text" name="note">`)}`,
    onSave: fd => H.put('logs', { memberId: fd.get('memberId'), date: fd.get('date'), min: Math.round(+fd.get('hours') * 60), needId: fd.get('needId'), jobId: fd.get('jobId'), note: fd.get('note') }) });
}
/** The quick-add bar's "For" chips: Anyone and named people exclude each other; any number of people can be picked. */
document.addEventListener('click', ev => {
  const c = ev.target.closest('[data-qwho] [data-tog]'); if (!c) return;
  const box = c.closest('[data-qwho]'), any = box.querySelector('[data-any]'), ppl = [...box.querySelectorAll('[data-tog]:not([data-any])')], on = x => x.getAttribute('aria-pressed') === 'true';
  c.setAttribute('aria-pressed', String(!on(c)));
  if (c === any) { if (on(any)) ppl.forEach(x => x.setAttribute('aria-pressed', 'false')); else any.setAttribute('aria-pressed', 'true'); }
  else any.setAttribute('aria-pressed', String(!ppl.some(on)));
});
function taskDialog(t, preset = {}) {
  t = t || Object.assign({ title:'', memberId:'', due:'', repeat:'', projectId:'' }, preset); const edit = !!t.id;
  const d = modal({ title: edit ? 'Edit task' : 'New task', body: `${field('Task', `<input type="text" name="title" value="${e(t.title)}" required>`)}<div class="row">${field('Due', `<input type="date" name="due" value="${t.due || ''}">`)}</div>
    <div class="f"><span>Who is it for? Anyone, one person, or several</span><div class="chips" data-who style="margin-top:6px"><button type="button" class="chip" data-tog data-any aria-pressed="${!H.taskWho(t).length}">Anyone</button>${H.list('members').map(m => tog(m.id, m.name, H.taskWho(t).includes(m.id), m.color)).join('')}</div></div>
    <div class="row">${field('Repeats (for chores)', `<select name="repeat">${opts([['','Does not repeat'],['daily','Daily'],['weekly','Weekly'],['monthly','Monthly']], t.repeat)}</select>`)}${field('Project', `<select name="projectId"><option value="">None</option>${opts(H.list('projects').map(p => [p.id, p.title]), t.projectId)}</select>`)}</div>${H.X.filesField(t.id || '')}`,
    buttons: edit ? [{ label:'Delete', cls:'danger ghost', fn: () => H.del('tasks', t.id) }] : [],
    onSave: (fd, dd) => H.X.adopt(dd, H.put('tasks', Object.assign({ done:false }, t, { title: fd.get('title').trim(), memberIds: picked(dd, '[data-who] [data-tog]'), memberId: picked(dd, '[data-who] [data-tog]')[0] || '', due: fd.get('due'), repeat: fd.get('repeat'), projectId: fd.get('projectId') }))) });
  H.X.wireFiles(d, t.id || '');
  // "Anyone" and named people exclude each other; the generic chip handler flips the chip first, so settle afterwards.
  d.addEventListener('click', ev => { const c = ev.target.closest('[data-who] [data-tog]'); if (!c) return; setTimeout(() => {
    const any = d.querySelector('[data-who] [data-any]'), ppl = [...d.querySelectorAll('[data-who] [data-tog]:not([data-any])')], on = x => x.getAttribute('aria-pressed') === 'true';
    if (c === any) { if (on(any)) ppl.forEach(x => x.setAttribute('aria-pressed', 'false')); else any.setAttribute('aria-pressed', 'true'); }
    else any.setAttribute('aria-pressed', ppl.some(on) ? 'false' : 'true'); }, 0); });
}
function txDialog(x, type) {
  x = x || { type: type || 'out', amount:'', date: H.today(), cat:'', memberId:'', note:'' }; const edit = !!x.id;
  modal({ title: edit ? 'Edit transaction' : x.type === 'in' ? 'Add income' : 'Add expense', body: `<div class="row">${field('Amount', `<input type="number" name="amount" min="0" step="0.01" value="${x.amount}" required>`)}${field('Date', `<input type="date" name="date" value="${x.date}" required>`)}</div>
    ${field('What for', `<input type="text" name="note" value="${e(x.note)}">`)}<div class="row">${field('Category', `<select name="cat">${opts(cats(x.type), x.cat)}</select>`)}${field('Who', `<select name="memberId"><option value="">Household</option>${H.memberOpts(x.memberId)}</select>`)}</div>`,
    buttons: edit ? [{ label:'Delete', cls:'danger ghost', fn: () => H.del('transactions', x.id) }] : [],
    onSave: fd => H.put('transactions', Object.assign({}, x, { amount: +fd.get('amount'), date: fd.get('date'), note: fd.get('note'), cat: fd.get('cat'), memberId: fd.get('memberId') })) });
}
function catDialog() {
  const rows = H.list('categories'), row = (c, i) => `<div class="row" style="align-items:end;padding-bottom:14px;border-bottom:1px solid var(--line)"><input type="hidden" name="id${i}" value="${c.id || ''}">${field('Name', `<input type="text" name="name${i}" value="${e(c.name || '')}" placeholder="New category">`, '').replace('class="f "','class="f" style="flex:1 1 100%"')}<label class="f" style="flex:1 1 84px"><span>Type</span><select name="type${i}">${opts([['out','Spending'],['in','Income']], c.type || 'out')}</select></label><label class="f" style="flex:1 1 84px"><span>Planned</span><input type="number" name="planned${i}" min="0" step="1" value="${c.planned ?? c.limit ?? ''}"></label><label class="f" style="flex:1 1 84px"><span>Per</span><select name="freq${i}">${opts([['week','Week'],['biweek','2 weeks'],['semimonth','Half month'],['month','Month'],['year','Year']], c.freq || 'month')}</select></label></div>`;
  const all = rows.concat([{}, {}, {}]);
  modal({ title:'Budget categories', sub:'Set what you plan to spend (or earn) in each category and how often. Clear a name to remove it.', body: all.map(row).join(''),
    onSave: fd => { all.forEach((c, i) => { const name = (fd.get('name' + i) || '').trim(); if (c.id && !name) H.del('categories', c.id); else if (name) H.put('categories', Object.assign({}, c, { name, type: fd.get('type' + i), planned: +fd.get('planned' + i) || 0, freq: fd.get('freq' + i), limit: undefined })); }); } });
}
function memberDialog(m) {
  m = m || { name:'', role:'adult', color: H.PALETTE[H.list('members').length % 8] }; const edit = !!m.id;
  modal({ title: edit ? 'Edit person' : 'Add a family member', body: `${field('Name', `<input type="text" name="name" value="${e(m.name)}" required>`)}${field('Role', `<select name="role">${opts([['adult','Adult'],['kid','Kid']], m.role)}</select>`)}${field('Birthday (optional)', `<input type="date" name="birthday" value="${e(m.birthday || '')}">`)}
    <div><div class="muted small" style="font-weight:600;margin-bottom:6px">Color</div><input type="hidden" name="color" value="${m.color}"><div class="chips">${H.PALETTE.map(c => `<button type="button" class="chip plain" style="--c:${c};min-width:44px;background:${c};border-color:${c}" data-pick="color" data-v="${c}" aria-pressed="${c === m.color}" aria-label="Color ${c}">${c === m.color ? '✓' : ''}</button>`).join('')}</div></div>`,
    buttons: edit ? [{ label:'Remove', cls:'danger ghost', fn: () => { if (!confirm('Remove ' + m.name + '? Their events stay on the calendar.')) return false; H.del('members', m.id); } }] : [],
    onSave: fd => H.put('members', Object.assign({}, m, { name: fd.get('name').trim(), role: fd.get('role'), color: fd.get('color'), birthday: fd.get('birthday') || '' })) });
}
/** Keep a goal's monthly saving in step with an automatic planned expense in the budget. */
function syncSaving(g, want) {
  const r = g.recId && H.get('recurring', g.recId);
  if (!want) { if (r) { H.del('recurring', r.id); g.recId = ''; H.put('goals', g); } return; }
  let cat = H.list('categories').find(c => c.type === 'out' && /saving/i.test(c.name));
  if (!cat) cat = H.put('categories', { name:'Savings', type:'out', planned:0, freq:'month' });
  const d = H.pd(H.today()), next = H.ymd(new Date(d.getFullYear(), d.getMonth() + 1, d.getDate()));
  const rr = H.put('recurring', Object.assign({ type:'out', start: next, freq:'month', until:'', memberId:'', auto:true }, r || {}, { name: 'Saving: ' + g.title, amount: g.monthly, cat: cat.id, goalId: g.id }));
  if (g.recId !== rr.id) { g.recId = rr.id; H.put('goals', g); }
}
function goalDialog(g, preCat) {
  g = g || { title:'', category: preCat || 'financial', target:'', current:0, due:'', memberId:'', monthly:'', note:'', steps:[] };
  const cat = g.category || H.gcat(g), show = list => list.split(' ').includes(cat) ? '' : 'hidden';
  const d = modal({ title: g.id ? 'Edit goal' : 'New goal', save: g.id ? 'Save changes' : 'Add goal',
    body: `${field('Goal', `<input type="text" name="title" value="${e(g.title)}" required placeholder="Emergency fund, new fridge, camping trip">`)}
      ${field('Type', `<select name="category">${opts([['financial','Financial goal: save, build a cushion, pay off debt'],['purchase','Big purchase to save for'],['family','Family goal']], cat)}</select>`)}
      <div class="stack" data-cat="financial purchase" ${show('financial purchase')}>
        <div class="row">${field('Amount needed', `<input type="number" name="target" min="0" step="any" value="${g.kind === 'count' ? '' : g.target}">`)}${field('Saved so far', `<input type="number" name="current" min="0" step="any" value="${g.kind === 'count' ? 0 : g.current || 0}">`)}</div>
        ${field('Plan to save each month', `<input type="number" name="monthly" min="0" step="any" value="${g.monthly || ''}" placeholder="0.00">`)}
        <label class="f" style="flex-direction:row;align-items:center;gap:10px"><input type="checkbox" name="budget" style="width:auto;min-height:0" ${g.recId || !g.id ? 'checked' : ''}><span style="font-weight:400;color:var(--ink)">Put the monthly saving in the budget and log it automatically</span></label>
      </div>
      <div class="stack" data-cat="family" ${show('family')}>
        ${field('Steps (one per line, optional)', `<textarea name="steps" placeholder="Pick a campsite&#10;Book the dates&#10;Pack the van">${e((g.steps || []).map(x => x.text).join('\n'))}</textarea>`)}
        <div class="row">${field('Or count to', `<input type="number" name="ftarget" min="0" step="any" value="${g.kind === 'count' ? g.target : ''}" placeholder="30 nights">`)}${field('Done so far', `<input type="number" name="fcurrent" min="0" step="any" value="${g.kind === 'count' ? g.current || 0 : 0}">`)}</div>
      </div>
      <div class="row">${field('Finish or buy by', `<input type="date" name="due" value="${g.due || ''}">`)}${field('Whose goal', `<select name="memberId"><option value="">Whole family</option>${H.memberOpts(g.memberId)}</select>`)}</div>
      ${field('Notes', `<textarea name="note" placeholder="Model, store, why it matters">${e(g.note || '')}</textarea>`)}${H.X.filesField(g.id || '')}`,
    buttons: g.id ? [{ label:'Delete', cls:'danger ghost', fn: () => { if (g.recId) H.del('recurring', g.recId); H.del('goals', g.id); } }] : [],
    onSave: (fd, dd) => {
      const c = fd.get('category'), money = c !== 'family', old = g.steps || [];
      const steps = money ? [] : (fd.get('steps') || '').split('\n').map(x => x.trim()).filter(Boolean).map(t => ({ text: t, done: !!(old.find(o => o.text === t) || {}).done }));
      const rec = Object.assign({}, g, { title: fd.get('title').trim(), category: c, kind: money ? 'money' : 'count', steps, due: fd.get('due'), memberId: fd.get('memberId'), note: fd.get('note'), monthly: money ? +fd.get('monthly') || 0 : 0,
        target: steps.length || (money ? +fd.get('target') || 0 : +fd.get('ftarget') || 0), current: steps.length ? steps.filter(x => x.done).length : money ? +fd.get('current') || 0 : +fd.get('fcurrent') || 0 });
      const saved = H.X.adopt(dd, H.put('goals', rec)); syncSaving(saved, money && !!fd.get('budget') && rec.monthly > 0);
    } });
  H.X.wireFiles(d, g.id || '');
}
function recDialog(r) {
  r = r || { type:'out', name:'', amount:'', freq:'month', start: H.today(), until:'', cat:'', memberId:'', auto:true }; const edit = !!r.id;
  modal({ title: edit ? 'Edit automatic item' : 'New automatic income or bill', sub:'It repeats on its own and shows up in the budget forecast.',
    body: `<div class="row">${field('Kind', `<select name="type">${opts([['in','Income (paycheck, benefits)'],['out','Bill or expense']], r.type)}</select>`)}${field('Amount', `<input type="number" name="amount" min="0" step="0.01" value="${r.amount}" required>`)}</div>
      ${field('Name', `<input type="text" name="name" value="${e(r.name)}" required placeholder="Alex paycheck, rent, internet">`)}
      <div class="row">${field('How often', `<select name="freq">${opts(Object.entries(H.REC_FREQ), r.freq)}</select>`)}${field('Next or first date', `<input type="date" name="start" value="${r.start}" required>`)}${field('Ends (optional)', `<input type="date" name="until" value="${r.until || ''}">`)}</div>
      <div class="row">${field('Category', `<select name="cat">${opts(cats(), r.cat)}</select>`)}${field('Whose', `<select name="memberId"><option value="">Household</option>${H.memberOpts(r.memberId)}</select>`)}</div>
      <label class="f" style="flex-direction:row;align-items:center;gap:10px"><input type="checkbox" name="auto" style="width:auto;min-height:0" ${r.auto ? 'checked' : ''}><span style="font-weight:400;color:var(--ink)">Log it automatically on the day. Otherwise it waits for you to confirm.</span></label>`,
    buttons: edit ? [{ label:'Delete', cls:'danger ghost', fn: () => H.del('recurring', r.id) }] : [],
    onSave: fd => H.put('recurring', Object.assign({}, r, { type: fd.get('type'), amount: +fd.get('amount'), name: fd.get('name').trim(), freq: fd.get('freq'), start: fd.get('start'), until: fd.get('until'), cat: fd.get('cat'), memberId: fd.get('memberId'), auto: !!fd.get('auto') })) });
}
function goalHistory(g) {
  const l = H.list('contribs').filter(c => c.goalId === g.id).sort((a, b) => b.date.localeCompare(a.date));
  modal({ title: g.title, noSave: true, sub: 'Money added toward this goal', body: l.length ? `<div class="list">${l.map(c => `<div class="item"><div class="grow">${H.fmtDate(c.date, { month:'short', day:'numeric', year:'numeric' })}<div class="muted small">${e(c.note || '')}</div></div><strong class="num good">+${H.money(c.amount)}</strong></div>`).join('')}</div>` : '<p class="muted">Nothing added yet. Use “Add money” on the goal.</p>' });
}
function projDialog(p) {
  p = p || { title:'', memberId:'', due:'', note:'' };
  const d = modal({ title: p.id ? 'Edit project' : 'New project', body: `${field('Project', `<input type="text" name="title" value="${e(p.title)}" required>`)}<div class="row">${field('Lead', `<select name="memberId"><option value="">Anyone</option>${H.memberOpts(p.memberId)}</select>`)}${field('Due', `<input type="date" name="due" value="${p.due || ''}">`)}</div>${field('Plan or notes', `<textarea name="note">${e(p.note)}</textarea>`)}${H.X.filesField(p.id || '')}`,
    buttons: p.id ? [{ label:'Delete', cls:'danger ghost', fn: () => { H.del('projects', p.id); H.list('tasks').filter(t => t.projectId === p.id).forEach(t => { t.projectId = ''; H.put('tasks', t); }); } }] : [],
    onSave: (fd, dd) => H.X.adopt(dd, H.put('projects', Object.assign({}, p, { title: fd.get('title').trim(), memberId: fd.get('memberId'), due: fd.get('due'), note: fd.get('note') }))) });
  H.X.wireFiles(d, p.id || '');
}
function replyDialog(x, status) {
  modal({ title: status === 'approved' ? 'Approve this suggestion' : 'Not now', save: status === 'approved' ? 'Approve' : 'Send answer', sub: x.text, body: field('Add a note (optional)', '<textarea name="reply"></textarea>'),
    onSave: fd => { x.status = status; x.reply = fd.get('reply').trim(); H.put('suggestions', x); } });
}
function joinDialog() {
  modal({ title:'Join a household', sub:'Ask someone in the household for their six-digit code.', save:'Join',
    body: `<input type="text" name="code" class="codein" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="off" placeholder="000000" required aria-label="Six-digit household code">`,
    onSave: (fd, d) => { const code = fd.get('code'); if (!/^\d{6}$/.test(code)) return d.err('Enter all six digits.'), false;
      d.querySelector('[type=submit]').disabled = true;
      H.joinHousehold(code).then(() => { d.close(); H.render(); toast('Joined the household'); }, er => { d.querySelector('[type=submit]').disabled = false; d.err(er.message); });
      return false; } });
}
function passwordDialog() {
  modal({ title:'Change password', save:'Change password', sub:'Other devices are signed out. Use at least 10 characters.',
    body: `${field('Current password', '<input type="password" name="old" autocomplete="current-password" required>')}${field('New password', '<input type="password" name="pw" autocomplete="new-password" minlength="10" required>')}`,
    onSave: (fd, d) => { H.changePassword(fd.get('old'), fd.get('pw')).then(() => { d.close(); toast('Password changed'); }, er => d.err(er.message)); return false; } });
}

/* ---------- actions ---------- */
Object.assign(A, {
  go: el => { if (el.dataset.v === 'household') H.ui.people = null; P.view = el.dataset.v; H.savePrefs(); H.render(); scrollTo(0, 0); },
  'theme-cycle': () => { P.theme = { auto:'light', light:'dark', dark:'auto' }[P.theme]; H.savePrefs(); applyTheme(); H.render(); },
  theme: el => { P.theme = el.dataset.t; H.savePrefs(); applyTheme(); H.render(); },
  'cal-mode': el => { P.calMode = el.dataset.m; H.savePrefs(); H.render(); },
  'cal-prev': () => step(-1), 'cal-next': () => step(1),
  'cal-today': () => { P.anchor = H.today(); H.savePrefs(); H.render(); },
  goday: el => { P.anchor = el.dataset.date; if (P.calMode === 'month' || P.view !== 'calendar') P.calMode = 'day'; P.view = 'calendar'; H.savePrefs(); H.render(); },
  'toggle-member': el => { const i = P.hidden.indexOf(el.dataset.id); i < 0 ? P.hidden.push(el.dataset.id) : P.hidden.splice(i, 1); H.savePrefs(); H.render(); },
  'notify-toggle': el => {
    const n = H.prefs.notify || (H.prefs.notify = {});
    if (!n.on) {
      if (!H.cfg.token || !H.cfg.code) return toast('Sign in to a household first. Notifications come from your server.');
      if (!(H.cfg.url || '').startsWith('https://')) return toast('Notifications need your server address to start with https://');
      n.on = true; H.savePrefs(); try { HearthWidgets.notifyAsk(); } catch {}
      toast('Notifications on. Hearth checks for news every few minutes.');
    } else { n.on = false; H.savePrefs(); toast('Notifications off'); }
    H.pushNotify(); H.render();
  },
  'notify-kind': el => { const n = H.prefs.notify || (H.prefs.notify = {}); n[el.dataset.k] = el.dataset.k === 'next' ? !n.next : n[el.dataset.k] === false; H.savePrefs(); H.pushNotify(); H.render(); },
  'notify-lead': el => { const n = H.prefs.notify || (H.prefs.notify = {}); n.ev = +el.dataset.v; H.savePrefs(); H.pushNotify(); H.render(); },
  'notify-test': () => { try { HearthWidgets.notifyTest(); toast('Test sent. Check your notifications, then reopen this page for the check result.'); } catch {} },
  'notify-battery': () => { try { HearthWidgets.notifyBattery(); } catch {} },
  'notify-allow': () => { try { HearthWidgets.notifyAsk(); } catch {} },
  'sync-now': async el => {
    if (!H.cfg.code) return toast('This device is not connected to a household yet. Sign in under Household first.');
    if (el && el.classList) { el.disabled = true; el.textContent = 'Syncing…'; }
    try { H.applyWidgetPending && H.applyWidgetPending(); } catch {}
    for (let i = 0; i < 20 && H.sync.state === 'busy'; i++) await new Promise(r => setTimeout(r, 250));   // let a sync already under way finish
    await H.syncNow();
    const st = H.sync.state;
    toast(st === 'ok' ? 'Synced. Everything on this device is up to date.' : st === 'auth' ? 'Signed out. Sign in again to sync.' : st === 'gone' ? 'This household is no longer on the server.' : 'Could not reach the server. ' + (H.sync.error || 'Check your connection.'));
    H.render();
  },
  'ev-new': el => H.list('members').length ? eventDialog(null, el.dataset.date || H.today()) : A['member-new'](),
  'ev-edit': el => eventDialog(H.get('events', el.dataset.id), el.dataset.date),
  slot: (el, ev) => { if (ev.target.closest('.ev')) return; const r = el.getBoundingClientRect(), m = Math.floor(((ev.clientY - r.top) / 44 * 60 + 300) / 15) * 15, s = Math.min(m, 22 * 60); eventDialog(null, el.dataset.date, { start: H.hhmm(s), end: H.hhmm(s + 60), members: P.hidden.length < H.list('members').length ? H.list('members').filter(x => !P.hidden.includes(x.id)).slice(0, 1).map(x => x.id) : [] }); },
  'hrs-prev': () => { P.hoursAnchor = H.addDaysS(P.hoursAnchor, -7); H.savePrefs(); H.render(); }, 'hrs-next': () => { P.hoursAnchor = H.addDaysS(P.hoursAnchor, 7); H.savePrefs(); H.render(); },
  'mon-prev': () => { P.moneyMonth = H.periodStep(P.budgetPeriod, P.moneyMonth, -1); H.savePrefs(); H.render(); }, 'mon-next': () => { P.moneyMonth = H.periodStep(P.budgetPeriod, P.moneyMonth, 1); H.savePrefs(); H.render(); },
  'pay-period': el => { P.budgetPeriod = el.dataset.k; P.moneyMonth = H.today(); H.savePrefs(); H.render(); },
  'need-new': () => H.list('members').length ? needDialog() : A['member-new'](), 'need-edit': el => needDialog(H.get('needs', el.dataset.id)),
  'need-find': el => { H.ui.open[el.dataset.id] = !H.ui.open[el.dataset.id]; H.render(); },
  'need-add': el => { addBlock(H.get('needs', el.dataset.id), el.dataset.date, +el.dataset.s, +el.dataset.e); },
  'need-add-all': el => { const n = H.get('needs', el.dataset.id); H.suggest(n, P.hoursAnchor).forEach(x => addBlock(n, x.date, x.start, x.end, true)); H.changed(); toast('Added to the calendar'); },
  'job-new': () => H.list('members').length ? jobDialog() : A['member-new'](), 'job-edit': el => jobDialog(H.get('jobs', el.dataset.id)),
  'log-new': el => logDialog({ need: el.dataset.need }), 'log-del': el => H.del('logs', el.dataset.id),
  'timer-start': () => { const w = $('#tm-what').value.split(':'); const n = w[0] === 'n' && H.get('needs', w[1]), j = w[0] === 'j' && H.get('jobs', w[1]); P.timer = { start: Date.now(), memberId: $('#tm-who').value, needId: n ? n.id : '', jobId: j ? j.id : '', label: n ? n.title : j ? j.name : '' }; H.savePrefs(); H.render(); },
  'timer-stop': () => { const t = P.timer; P.timer = null; H.savePrefs(); H.put('logs', { memberId: t.memberId, date: H.ymd(new Date(t.start)), min: Math.max(1, Math.round((Date.now() - t.start) / 60000)), needId: t.needId, jobId: t.jobId, label: t.label }); toast('Time saved'); },
  'task-new': el => taskDialog(null, el.dataset.project ? { projectId: el.dataset.project } : {}), 'task-edit': el => taskDialog(H.get('tasks', el.dataset.id)),
  'task-filter': el => { H.ui.taskFilter = el.dataset.id; H.render(); },
  'task-toggle': el => { const t = H.get('tasks', el.dataset.id); if (t.repeat && el.checked) { const s = { daily:1, weekly:7, monthly:30 }[t.repeat]; let d = t.due || H.today(); do d = t.repeat === 'monthly' ? H.ymd(new Date(H.pd(d).getFullYear(), H.pd(d).getMonth() + 1, H.pd(d).getDate())) : H.addDaysS(d, s); while (d <= H.today()); t.due = d; toast('Done. Next: ' + H.fmtDate(d)); } else t.done = el.checked; H.put('tasks', t); },
  'tx-new': el => txDialog(null, el.dataset.type), 'tx-edit': el => txDialog(H.get('transactions', el.dataset.id)), 'cat-edit': catDialog,
  'log-occ': el => { if (el.dataset.kind === 'rec') H.logRec(H.get('recurring', el.dataset.id), el.dataset.date); else H.logEventMoney(H.get('events', el.dataset.id), el.dataset.date); H.render(); },
  'log-all': () => { const [f, t] = H.periodRange(P.budgetPeriod, P.moneyMonth), td = H.today(); H.unloggedMoney(f, t).filter(o => o.date <= td).forEach(o => H.logEventMoney(o.ev, o.date)); H.unloggedRec(f, t).filter(o => o.date <= td).forEach(o => H.logRec(o.rec, o.date)); toast('Logged'); },
  'g-toggle': el => { const g = H.get('groceries', el.dataset.id); g.done = el.checked; H.put('groceries', g); },
  'g-del': el => H.del('groceries', el.dataset.id),
  'trip-finish': () => { const got = H.list('groceries').filter(i => i.done), est = got.reduce((s, i) => s + (+i.price || 0) * (+i.qty || 1), 0), gc = H.list('categories').find(c => /grocer/i.test(c.name));
    modal({ title:'Finish shopping trip', sub:`${got.length} items checked off. Enter what you paid and it goes into Money.`, save:'Log and clear', body: `<div class="row">${field('Total paid', `<input type="number" name="amount" min="0" step="0.01" value="${est ? est.toFixed(2) : ''}">`)}${field('Date', `<input type="date" name="date" value="${H.today()}">`)}</div>${field('Category', `<select name="cat">${opts(cats('out'), gc ? gc.id : '')}</select>`)}`,
      onSave: fd => { const amt = +fd.get('amount'); if (amt > 0) H.put('transactions', { type:'out', amount: amt, date: fd.get('date'), cat: fd.get('cat'), note:'Groceries', memberId:'' }); got.forEach(i => { i.del = true; i.u = Date.now(); }); H.changed(); toast(amt > 0 ? 'Trip logged' : 'List cleared'); } }); },
  'obs-settings': () => { const on = Object.assign({}, H.OBS_DEFAULT, P.obs || {});
    modal({ title: 'Holidays and church year', save: 'Done', sub: 'Choose what shows on the calendar on this device. Church dates follow the 1662 Book of Common Prayer.',
      body: H.OBS_SETS.map(([k, t, d]) => `<label class="f" style="flex-direction:row;align-items:flex-start;gap:12px"><input type="checkbox" name="${k}" ${on[k] ? 'checked' : ''} style="width:auto;min-height:0;margin-top:4px"><span style="font-weight:600;color:var(--ink)">${t}<span class="muted small" style="display:block;font-weight:400">${d}</span></span></label>`).join(''),
      buttons: H.allowed('lect-add') ? [{ label: 'Add Sunday readings…', cls: 'ghost', fn: () => { setTimeout(() => A['lect-add'](), 0); } }] : [],
      onSave: fd => { P.obs = Object.fromEntries(H.OBS_SETS.map(([k]) => [k, fd.get(k) === 'on'])); H.savePrefs(); H.render(); } }); },
  'lect-add': () => {
    const ms = H.list('members'); if (!ms.length) return toast('Add a family member first.');
    const build = months => { const to = H.ymd(new Date(new Date().getFullYear(), new Date().getMonth() + months, new Date().getDate())); return H.lectEvents(H.today(), to, []); };
    const d = modal({ title: 'Add Sunday readings', save: 'Add to calendar', sub: 'One all-day event for every Sunday, named for the Sunday and listing its appointed readings, from the One-Year Lectionary at lectionary.theprimitivemethodist.com.',
      body: `<div><div class="muted small" style="font-weight:600;margin-bottom:6px">Whose calendar?</div><div class="chips">${ms.map((m, i) => tog(m.id, m.name, i === 0, m.color)).join('')}</div></div>
        ${field('How far ahead', `<select name="months">${opts([['3','3 months'],['6','6 months'],['12','1 year'],['24','2 years']], '12')}</select>`)}<p class="muted small" data-count></p>`,
      onSave: (fd, dlg) => {
        const members = picked(dlg, '.chips [data-tog]'); if (!members.length) return dlg.err('Pick whose calendar.'), false;
        const have = new Set(H.list('events').map(x => x.uid).filter(Boolean)); let n = 0;
        build(+fd.get('months')).forEach(x => { if (have.has(x.uid)) return; H.db.events.push(Object.assign(x, { members, id: H.uid(), u: Date.now() })); n++; });
        H.changed(true); H.render(); toast(n ? `Added ${n} Sundays` : 'Those Sundays are already on the calendar');
      } });
    const count = () => { const have = new Set(H.list('events').map(x => x.uid).filter(Boolean)), l = build(+d.querySelector('[name=months]').value); d.querySelector('[data-count]').textContent = `${l.filter(x => !have.has(x.uid)).length} Sundays will be added${l.some(x => have.has(x.uid)) ? `, ${l.filter(x => have.has(x.uid)).length} already there` : ''}.`; };
    d.addEventListener('change', count); count();
  },
  'import-ics': () => H.importIcs(modal), 'import-budget': () => H.importBudget(modal),
  'goal-new': el => goalDialog(null, el.dataset.cat), 'goal-edit': el => goalDialog(H.get('goals', el.dataset.id)),
  'rec-new': () => recDialog(), 'rec-edit': el => recDialog(H.get('recurring', el.dataset.id)),
  'goal-history': el => goalHistory(H.get('goals', el.dataset.id)),
  'goal-step': el => { const g = H.get('goals', el.dataset.id); g.steps[+el.dataset.i].done = el.checked; g.current = g.steps.filter(x => x.done).length; g.target = g.steps.length; H.put('goals', g); },
  'goal-add': el => { const g = H.get('goals', el.dataset.id), money = g.kind === 'money'; modal({ title: g.title, save:'Add', body: field(money ? 'Amount to add' : 'How many to add', `<input type="number" name="v" step="any" required value="${money ? '' : 1}">`) + (money ? field('Note (optional)', '<input type="text" name="note">') : ''), onSave: fd => { const v = +fd.get('v'); g.current = (+g.current || 0) + v; if (money) H.db.contribs.push({ id: H.uid(), goalId: g.id, date: H.today(), amount: v, note: fd.get('note') || '', u: Date.now() }); H.put('goals', g); } }); },
  'proj-new': projDialog, 'proj-edit': el => projDialog(H.get('projects', el.dataset.id)),
  'member-new': () => memberDialog(), 'member-edit': el => memberDialog(H.get('members', el.dataset.id)),
  report: el => H.openReport(el.dataset.s, modal),
  'tv-menu': () => { H.ui.tvMenu = !H.ui.tvMenu; H.render(); if (H.ui.tvMenu) setTimeout(() => { const b = document.querySelector('.tvmenu .btn'); if (b) b.focus(); }, 30); else setTimeout(() => { const b = document.querySelector('.tvmb'); if (b) b.focus(); }, 30); },
  'tv-refresh': async el => { H.ui.tvMenu = false; if (el && el.classList) { el.disabled = true; el.textContent = 'Refreshing…'; } try { await H.syncNow(); } catch {} toast(H.sync.state === 'ok' ? 'Refreshed' : H.sync.state === 'auth' ? 'Signed out. Sign in again.' : 'Could not reach the server.'); H.render(); },
  'tv-theme': () => { P.theme = { dark:'light', light:'auto', auto:'dark' }[P.theme] || 'dark'; H.savePrefs(); applyTheme(); H.render(); },
  'tv-idle': () => { const o = [0, 5, 15, 30, 60], i = o.indexOf(+P.tvIdle || 0); P.tvIdle = o[(i + 1) % o.length]; H.savePrefs(); H.render(); },
  'tv-saver': () => { H.ui.tvMenu = false; if (window.HearthNative && HearthNative.openScreensaverSettings) HearthNative.openScreensaverSettings(); else toast('Screen saver settings are on the Android TV itself.'); },
  'tv-mode': () => { H.ui.tvMenu = false; P.tvWeek = !P.tvWeek; H.savePrefs(); H.render(); },
  'chat-del': el => H.del('chat', el.dataset.id),
  'idea-approve': el => replyDialog(H.get('suggestions', el.dataset.id), 'approved'),
  'idea-decline': el => replyDialog(H.get('suggestions', el.dataset.id), 'declined'),
  'idea-task': el => { const x = H.get('suggestions', el.dataset.id); H.put('tasks', { title: x.text.slice(0, 120), memberId:'', due:'', repeat:'', done:false, projectId:'' }); toast('Added to Tasks'); },
  'idea-del': el => H.del('suggestions', el.dataset.id),
  'acct-add': () => modal({ title:'Add an account', sub:'For a partner, a child or the TV. They sign in with this username and password.', save:'Create account',
    body: `${field('Name', '<input type="text" name="name" required>')}${field('Email or username', '<input type="text" name="email" autocapitalize="off" autocomplete="off" required>')}${field('Password (10+ characters)', '<input type="password" name="password" minlength="10" autocomplete="new-password" required>')}${field('Role', `<select name="role">${opts(Object.entries(H.ROLE_LABEL), 'kid')}</select>`)}`,
    onSave: (fd, d) => { H.addAccount({ name: fd.get('name'), email: fd.get('email'), password: fd.get('password'), role: fd.get('role') }).then(p => { H.ui.people = p; d.close(); H.render(); toast('Account created'); }, er => d.err(er.message)); return false; } }),
  'pair-tv': () => modal({ title:'Pair a TV', sub:'On the TV, choose Pair with household code and enter your household code. It shows six digits; enter them here.', save:'Pair TV',
    body: `<input class="codein" type="text" name="pin" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" placeholder="000000" aria-label="Six-digit code shown on the TV" autocomplete="off" required><p class="muted small" style="margin-top:10px">The TV gets a view-only Display account. Remove it under Accounts to sign the TV out.</p>`,
    onSave: (fd, d) => { H.pairApprove(H.cfg.code, String(fd.get('pin')).trim()).then(() => H.people()).then(p => { H.ui.people = p; d.close(); H.render(); toast('TV paired. It signs in within a few seconds.'); }, er => d.err(er.message)); return false; } }),
  'acct-remove': el => { if (confirm('Remove this person from the household? They keep their login but lose access.')) H.removePerson(el.dataset.uid).then(p => { H.ui.people = p; H.render(); }, er => toast(er.message)); },
  'create-code': async () => { if (!H.cfg.token) return A['account-open'](); try { const code = await H.createHousehold(); H.render(); modal({ title:'Your household code', save:'Done', sub:'Give this code to family members. They enter it when they create an account, or choose “Join with a code”.', body:`<div class="code" style="text-align:center">${code}</div>` }); } catch (er) { toast(er.message); } },
  join: () => H.cfg.token ? joinDialog() : A['account-open'](),
  password: passwordDialog,
  signout: async () => { if (H.tv || confirm('Sign out on this device? Data already here stays here.')) { await H.logout(); H.ui.people = null; H.render(); } },
  'account-open': () => { ob.step = 'start'; ob.msg = ''; ob.back = true; H.cfg.setup = false; draw(); },
  leave: () => { if (confirm('Disconnect this device? Your data stays here, but it stops syncing.')) { H.leaveHousehold(); H.render(); } },
  export: () => { const text = JSON.stringify({ name: H.cfg.name, db: H.db }, null, 1), name = `hearth-backup-${H.today()}.json`; if (window.HearthNative) return HearthNative.save(name, text); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type:'application/json' })); a.download = name; a.click(); },
  import: () => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json'; i.onchange = async () => { try { const j = JSON.parse(await i.files[0].text()); H.db = Object.assign(Object.fromEntries(H.COLS.map(c => [c, []])), H.merge(H.db, j.db)); H.changed(); toast('Backup restored'); } catch { toast('That file is not a Hearth backup.'); } }; i.click(); },
  sample: () => { if (!H.list('members').length || confirm('Add a sample family alongside your data?')) H.loadSample(); },
  wipe: () => { if (confirm('Erase everything stored on this device? If you are connected to a household, it stays safe on the server.')) { localStorage.clear(); location.reload(); } },
  /* onboarding */
  'ob-step': el => { pairStop(); ob.pair = null; ob.step = el.dataset.s; ob.msg = ''; draw(); },
  'ob-back': () => { ob.back = false; H.cfg.setup = true; H.saveCfg(); H.render(); },
  'ob-local': () => { ob.step = 'people'; draw(); },
  'ob-sample': () => { H.loadSample(); },
  'ob-people': () => { if (H.list('members').length) { H.cfg.setup = true; H.saveCfg(); H.render(); } else { ob.step = 'people'; draw(); } },
});
function step(dir) { const d = H.pd(P.anchor); P.anchor = H.ymd(P.calMode === 'month' ? new Date(d.getFullYear(), d.getMonth() + dir, 1) : H.addDays(d, dir * (P.calMode === 'day' ? 1 : 7))); H.savePrefs(); H.render(); }
function addBlock(n, date, s, en, quiet) { H.put('events', { title: n.title, members: [n.memberId], date, start: H.hhmm(s), end: H.hhmm(en), kind:'other', repeat:'none', needId: n.id, jobId: n.jobId || '', income:'', expense:'', note:'' }); if (!quiet) toast('Added ' + H.fmtDate(date)); }

Object.assign(C, {
  'acct-role': el => H.setRole(el.dataset.uid, el.value).then(p => { H.ui.people = p; H.render(); toast('Role updated'); }, er => { toast(er.message); H.ui.people = null; H.render(); }),
  'pay-anchor': el => { if (el.value) { P.payAnchor = el.value; H.savePrefs(); H.render(); } },
  'tx-filter': el => { H.ui.txFilter = el.value; H.render(); },
  'cfg-url': el => { H.cfg.url = el.value.trim(); H.saveCfg(); },
  wake0: el => { P.wake[0] = H.mins(el.value); H.savePrefs(); }, wake1: el => { P.wake[1] = H.mins(el.value); H.savePrefs(); },
  meal: el => { const m = H.mealOn(el.dataset.date); if (m) { if (el.value !== H.mealText(m)) { m.text = el.value; m.recipeId = ''; H.put('meals', m); } } else if (el.value.trim()) H.put('meals', { date: el.dataset.date, slot: 'dinner', text: el.value, recipeId: '' }); },
});
Object.assign(F, {
  chat: (f, fd) => { const t = fd.get('text').trim(), me = H.me(); if (t) H.put('chat', { text: t, by: me.id, byName: me.name }); },
  idea: (f, fd) => { const me = H.me(); H.put('suggestions', { kind: fd.get('kind'), text: fd.get('text').trim(), status:'open', reply:'', by: me.id, byName: me.name }); toast('Suggestion sent'); },
  'task-quick': (f, fd) => { const who = picked(f, '[data-qwho] [data-tog]'); H.put('tasks', { title: fd.get('title').trim(), memberIds: who, memberId: who[0] || '', due: fd.get('due'), repeat:'', done:false, projectId:'' }); },
  grocery: (f, fd) => { H.put('groceries', { name: fd.get('name').trim(), qty: +fd.get('qty') || 1, aisle: fd.get('aisle'), price: +fd.get('price') || 0, done:false }); },
  'ob-people': (f, fd) => { const used = H.list('members').length; [1, 2, 3, 4, 5, 6].forEach(i => { const n = (fd.get('n' + i) || '').trim(); if (n) H.put('members', { name: n, role: fd.get('r' + i), color: H.PALETTE[(used + i - 1) % 8] }); }); H.cfg.setup = true; H.saveCfg(); P.view = 'calendar'; H.savePrefs(); H.render(); },
  'ob-signin': async (f, fd) => { ob.email = fd.get('email'); try { await H.login(ob.email, fd.get('password')); await finishAuth(); } catch (er) { ob.msg = er.message; draw(); } },
  'ob-signup': async (f, fd) => { ob.email = fd.get('email'); try { await H.register({ name: fd.get('name'), email: ob.email, password: fd.get('password'), code: fd.get('code') }); await finishAuth(); } catch (er) { ob.msg = er.message; draw(); } },
  'ob-newhouse': async (f, fd) => { H.cfg.name = fd.get('name').trim(); try { ob.code = await H.createHousehold(); H.cfg.setup = false; ob.step = 'code'; ob.msg = ''; } catch (er) { ob.msg = er.message; } draw(); },
  'ob-pair': async (f, fd) => { try { const code = String(fd.get('code') || '').trim(), j = await H.pairStart(code); ob.pair = { id: j.id, secret: j.secret, pin: j.pin, code, until: Date.now() + j.ttl }; ob.step = 'pairing'; ob.msg = ''; draw(); pairStop(); pairTimer = setInterval(pairPoll, 3000); } catch (er) { ob.msg = er.message; draw(); } },
  'ob-joinhouse': async (f, fd) => { try { await H.joinHousehold(fd.get('code')); ob.back = false; H.render(); } catch (er) { ob.msg = er.message; draw(); } },
});

/* ---------- onboarding ---------- */
async function finishAuth() {
  ob.msg = ''; const r = await H.afterAuth();
  if (r === 'joined') { ob.back = false; H.render(); } else { ob.step = 'house'; draw(); }
}
function onboarding() {
  const needUrl = location.protocol === 'file:' || location.protocol === 'capacitor:';
  const url = `<details ${needUrl ? 'open' : ''} style="margin-top:10px"><summary class="muted small" style="cursor:pointer">Server address</summary><input type="text" id="ob-url" value="${e(H.cfg.url || '')}" placeholder="https://family.example.com" autocapitalize="off" autocomplete="off" style="margin-top:8px" aria-label="Server address"></details>`;
  const msg = ob.msg ? `<p class="bad" role="alert">${e(ob.msg)}</p>` : '';
  const logo = `<div class="brand" style="padding:0 0 28px">${H.logo()}<div>Hearth</div></div>`;
  const back = to => `<p style="margin-top:18px">${btn('ob-step', 'Back', 'ghost', `data-s="${to}"`)}</p>`;
  const pw = (name, auto) => field('Password', `<input type="password" name="${name}" autocomplete="${auto}" ${auto === 'new-password' ? 'minlength="10"' : ''} required>`);
  if (ob.step === 'pair') return `<div class="welcome">${logo}<h1>Pair this TV</h1><p class="muted" style="margin:6px 0 0">Enter your six-digit household code. No password to type here.</p><form data-form="ob-pair" class="stack" style="margin-top:20px"><input class="codein" type="text" name="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" placeholder="000000" aria-label="Six-digit household code" autocomplete="off" required autofocus>${msg}<div><button class="btn primary" type="submit">Get pairing code</button></div></form>${url}${back('start')}</div>`;
  if (ob.step === 'pairing' && ob.pair) return `<div class="welcome">${logo}<h1>Approve this TV</h1><p class="muted" style="margin:6px 0 20px">On your phone or computer, open Hearth, go to <strong>More, Household</strong>, choose <strong>Pair a TV</strong> and enter:</p><div class="panel" style="text-align:center;padding:30px"><div class="code" aria-label="Code ${ob.pair.pin.split('').join(' ')}">${ob.pair.pin}</div></div><p class="muted small" style="margin-top:14px" role="status">Waiting for approval. This code works for ten minutes. The TV signs in by itself once you approve it.</p><div style="margin-top:14px">${btn('ob-step', 'Cancel', 'ghost', 'data-s="start"')}</div></div>`;
  if (ob.step === 'signin') return `<div class="welcome">${logo}<h1>Sign in</h1><form data-form="ob-signin" class="stack" style="margin-top:20px">${field('Email', `<input type="text" inputmode="email" name="email" value="${e(ob.email)}" autocomplete="username" autocapitalize="off" required>`)}${pw('password', 'current-password')}${msg}<div><button class="btn primary" type="submit">Sign in</button></div></form>${url}${back('start')}</div>`;
  if (ob.step === 'signup') return `<div class="welcome">${logo}<h1>Create an account</h1><p class="muted" style="margin:6px 0 0">Your password needs at least 10 characters. A long phrase works well.</p><form data-form="ob-signup" class="stack" style="margin-top:20px">${field('Your name', '<input type="text" name="name" autocomplete="name" required>')}${field('Email', `<input type="text" inputmode="email" name="email" value="${e(ob.email)}" autocomplete="username" autocapitalize="off" required>`)}${pw('password', 'new-password')}${field('Household code', '<input type="text" name="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" placeholder="Six digits, from a family member" autocomplete="off">')}<p class="muted small">Joining family? Enter their code. Setting up the household yourself? Leave it blank.</p>${msg}<div><button class="btn primary" type="submit">Create account</button></div></form>${url}${back('start')}</div>`;
  if (ob.step === 'house') return `<div class="welcome">${logo}<h1>Set up your household</h1><div class="stack" style="margin-top:20px"><form class="option" data-form="ob-newhouse"><h3>Start a new household</h3>${field('Household name', '<input type="text" name="name" placeholder="The Rivera family" required>')}<div><button class="btn primary" type="submit">Create household</button></div></form>
    <form class="option" data-form="ob-joinhouse"><h3>Join with a code</h3><input class="codein" type="text" name="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" placeholder="000000" aria-label="Six-digit household code" autocomplete="off" required><div><button class="btn" type="submit">Join household</button></div></form>${msg}</div></div>`;
  if (ob.step === 'code') return `<div class="welcome">${logo}<h1>Your household code</h1><p class="muted" style="margin:6px 0 20px">Share these six digits. A family member enters them when they create their own account.</p><div class="panel" style="text-align:center;padding:30px"><div class="code" aria-label="Code ${ob.code.split('').join(' ')}">${ob.code}</div></div><div style="margin-top:20px">${btn('ob-people', 'Continue', 'primary')}</div></div>`;
  if (ob.step === 'people') return `<div class="welcome">${logo}<h1>Who is in the household?</h1><p class="muted" style="margin:6px 0 20px">Each person gets a color across the calendar. You can add more later.</p><form data-form="ob-people" class="stack">${[1, 2, 3, 4, 5, 6].map(i => `<div class="row" style="flex-wrap:nowrap"><input type="text" name="n${i}" placeholder="${['Your name','Partner','Child','Child','Child','Someone else'][i - 1]}" aria-label="Person ${i}" ${i === 1 ? 'required' : ''}><select name="r${i}" style="flex:0 0 110px" aria-label="Role"><option value="adult" ${i <= 2 ? 'selected' : ''}>Adult</option><option value="kid" ${i > 2 ? 'selected' : ''}>Kid</option></select></div>`).join('')}<div><button class="btn primary" type="submit">Start using Hearth</button></div></form></div>`;
  return `<div class="welcome">${logo}<h1>Run the household from one place</h1><p class="muted" style="margin:6px 0 22px">Schedules, hours, chores, groceries and money, color-coded by person.</p>
    <div class="stack"><div class="option"><h3>Sign in to share with your family</h3><p class="muted small">Your calendar, tasks and budget stay in sync on every phone and computer.</p><div class="tools">${H.tv ? btn('ob-step', 'Pair with household code', 'primary', 'data-s="pair"') + btn('ob-step', 'Sign in with a password', '', 'data-s="signin"') : btn('ob-step', 'Sign in', 'primary', 'data-s="signin"') + btn('ob-step', 'Create an account', '', 'data-s="signup"')}</div>${url}</div>
    ${H.tv ? '' : `<div class="option"><h3>Only on this device</h3><p class="muted small">No account needed. You can sign in later and your data comes along.</p><div class="tools">${btn('ob-local', 'Set up here')}${btn('ob-sample', 'Look around with a sample family', 'ghost')}</div></div>`}</div>${ob.back ? `<p style="margin-top:18px">${btn('ob-back', 'Back to the app', 'ghost')}</p>` : ''}</div>`;
}
const btn = (act, label, cls = '', data = '') => `<button class="btn ${cls}" data-act="${act}" ${data}>${label}</button>`;
document.addEventListener('input', ev => { if (ev.target.id === 'ob-url') { H.cfg.url = ev.target.value.trim(); H.saveCfg(); } });

/* ---------- wiring ---------- */
document.addEventListener('click', ev => { const el = ev.target.closest('[data-act]'); if (el && !el.closest('dialog') && !el.matches('input.check') && A[el.dataset.act]) { if (!H.allowed(el.dataset.act)) { if (el.dataset.act !== 'slot') toast('This account can look but not change this.'); return; } A[el.dataset.act](el, ev); } });
document.addEventListener('keydown', ev => { if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches('a[data-act], [role=button][data-act][tabindex]')) { ev.preventDefault(); ev.target.click(); } });
document.addEventListener('change', ev => { const el = ev.target.closest('[data-change]'); if (el && C[el.dataset.change]) C[el.dataset.change](el); else if (ev.target.matches('input.check[data-act]') && A[ev.target.dataset.act] && H.allowed(ev.target.dataset.act)) A[ev.target.dataset.act](ev.target); });
document.addEventListener('submit', ev => { const f = ev.target.closest('[data-form]'); if (!f) return; ev.preventDefault(); if (!H.formAllowed(f.dataset.form)) return; F[f.dataset.form](f, new FormData(f));  });

/* ---------- TV screen saver: dims the board, hides controls and drifts it so nothing burns in ---------- */
const setDream = on => { dreaming = on; document.documentElement.classList.toggle('dream', on); applyTheme(); H.render('remote'); };
['keydown', 'click', 'pointerdown', 'pointermove', 'wheel', 'touchstart'].forEach(t => document.addEventListener(t, ev => {
  lastInput = Date.now();
  if (dreaming && !H.dream) { ev.stopPropagation(); ev.preventDefault(); setDream(false); }
}, true));
setInterval(() => {
  const mins = +P.tvIdle || 0;
  if (H.tv && !H.dream && mins && !dreaming && !document.querySelector('dialog[open]') && Date.now() - lastInput > mins * 60000) setDream(true);
}, 15000);
setInterval(() => { if (dreaming) { const r = () => (Math.random() * 4 - 2).toFixed(1); document.documentElement.style.setProperty('--dx', r() + 'vw'); document.documentElement.style.setProperty('--dy', r() + 'vh'); } }, 60000);
setInterval(() => { if (H.tv) H.render('remote'); }, 60000);
setInterval(() => { if (H.tv && H.cfg.token && !document.hidden) H.syncNow(); }, 30000);
setInterval(() => { if (P.view === 'chat' && H.cfg.code && !document.hidden) H.syncNow(); }, 4000);
H.X.install({ A, C, F, modal, field, opts, toast, wireComments, commentsBlock });
applyTheme();
draw();
if (H.weatherPlace()) H.weatherRefresh();
if (H.cfg.code) H.syncNow();
})();
