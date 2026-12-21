/* Hearth core: data, dates, recurrence, time capacity, money, sync. No dependencies. */
(() => {
const H = window.H = {};
H.COLS = ['members','events','jobs','needs','logs','tasks','projects','goals','categories','transactions','groceries','meals','comments','suggestions','chat','recurring','contribs','recipes','occasions','files','photos','checkins','pings','kidcfg','kidstats','settings'];
H.PALETTE = ['#2F6FED','#D6336C','#1F9D6B','#E8890C','#8B5CF6','#0EA5B7','#C2410C','#64748B'];
H.KINDS = { work:'Work', school:'School', activity:'Activity', appointment:'Appointment', chore:'Home', other:'Other' };
H.AISLES = ['Produce','Dairy & eggs','Meat & fish','Pantry','Frozen','Bakery','Household','Other'];

const pad = n => String(n).padStart(2, '0');
H.uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
H.ymd = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
H.pd = s => { const [a,b,c] = s.split('-').map(Number); return new Date(a, b-1, c); };
H.addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
H.addDaysS = (s, n) => H.ymd(H.addDays(H.pd(s), n));
H.weekStart = d => H.addDays(d, -d.getDay());
H.today = () => H.ymd(new Date());
H.mins = s => { const [h,m] = (s||'0:0').split(':').map(Number); return h*60 + m; };
H.hhmm = m => `${pad(Math.floor(m/60) % 24)}:${pad(m % 60)}`;
H.t12 = m => { m = ((m % 1440) + 1440) % 1440; let h = Math.floor(m/60); const mm = m % 60, ap = h >= 12 ? 'pm' : 'am'; h = h % 12 || 12; return mm ? `${h}:${pad(mm)} ${ap}` : `${h} ${ap}`; };
H.dur = m => { m = Math.round(m); const h = Math.floor(m/60), r = m % 60; return h && r ? `${h}h ${r}m` : h ? `${h}h` : `${r}m`; };
H.hrs = m => Math.round(m / 6) / 10;
const fmtMoney = new Intl.NumberFormat('en-US', { style:'currency', currency:'USD' });
const fmtMoney0 = new Intl.NumberFormat('en-US', { style:'currency', currency:'USD', maximumFractionDigits:0 });
H.money = (n, whole) => (whole ? fmtMoney0 : fmtMoney).format(n || 0);
H.esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
H.fmtDate = (s, o) => H.pd(s).toLocaleDateString('en-US', o || { weekday:'short', month:'short', day:'numeric' });
H.monthRange = s => { const d = H.pd(s); return [H.ymd(new Date(d.getFullYear(), d.getMonth(), 1)), H.ymd(new Date(d.getFullYear(), d.getMonth()+1, 0))]; };
H.weekRange = s => { const w = H.weekStart(H.pd(s)); return [H.ymd(w), H.ymd(H.addDays(w, 6))]; };

/* ---------- state ---------- */
const blank = () => Object.fromEntries(H.COLS.map(c => [c, []]));
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };
H.db = Object.assign(blank(), load('hearth.db', {}));
H.cfg = Object.assign({ setup:false, name:'', url:'', code:'', token:'', user:null, role:'' }, load('hearth.cfg', {}));
H.prefs = Object.assign({ theme: 'dark', tvIdle:0, view:'today', calMode: innerWidth < 760 ? 'day' : 'week', anchor:H.today(), hidden:[], budgetPeriod:'month', tvWeek:false, chatSeen:0, payAnchor:H.today(), wake:[420, 1320], moneyMonth:H.today(), hoursAnchor:H.today(), timer:null }, load('hearth.prefs', {}));
H.sync = { state: H.cfg.code ? 'idle' : 'off', last: 0, error: '' };
H.tv = /[?&]tv=1/.test(location.search);
H.dream = /[?&]dream=1/.test(location.search);   // opened by the Android TV screen saver
if (H.tv) document.documentElement.classList.add('tv');
if (H.dream) document.documentElement.classList.add('dream');

/* ---------- roles ---------- */
H.ROLE_LABEL = { admin:'Admin (parent)', adult:'Adult', kid:'Kid', viewer:'Display (read-only)' };
/** Without an account the household is just this device, so you are the admin. */
H.role = () => (H.cfg.token && H.cfg.code ? (H.cfg.role || 'kid') : 'admin');
H.canSeeMoney = () => ['admin', 'adult'].includes(H.role());
const SAFE = new Set(['wx-open','photo-open','photo-order','photo-more','tv-photos','meal-prev','meal-next','meal-today','recipe-open','file-open','cd-celebrate','obs-settings','tv-theme','tv-refresh','tv-menu','tv-idle','tv-saver','go','theme-cycle','theme','cal-mode','cal-prev','cal-next','cal-today','goday','toggle-member','hrs-prev','hrs-next','mon-prev','mon-next','pay-period','task-filter','need-find','signout','password','sync-now','notify-toggle','notify-kind','notify-lead','notify-allow','notify-test','notify-battery','account-open','ob-step','ob-back','ob-people','ev-edit','slot','leave','join','export','tv-mode','report','goal-step']);
const KID = ['goal-step','task-new','task-edit','task-toggle','log-new','log-del','timer-start','timer-stop','g-toggle','g-del','idea-send','chat-send','photo-add','checkin-here','ci-place','ci-always','kapp','kcall','ktext','kparent'];
const ADULT_NO = ['member-new','member-edit','acct-add','acct-remove'];
H.allowed = a => { const r = H.role(); return r === 'admin' ? true : r === 'adult' ? !ADULT_NO.includes(a) : r === 'kid' ? (SAFE.has(a) || KID.includes(a)) && a !== 'slot' : SAFE.has(a) && a !== 'slot'; };
H.me = () => H.cfg.user ? { id: H.cfg.user.id, name: H.cfg.user.name } : { id:'local', name:'Me' };
/** Who is allowed to start an add/post flow, by form name. */
H.formAllowed = f => ({ 'task-quick':'task-new', grocery:'g-toggle', chat:'chat-send', idea:'idea-send' }[f] ? H.allowed({ 'task-quick':'task-new', grocery:'g-toggle', chat:'chat-send', idea:'idea-send' }[f]) : true);

H.render = () => {};
const saveAll = () => { localStorage.setItem('hearth.db', JSON.stringify(H.db)); localStorage.setItem('hearth.cfg', JSON.stringify(H.cfg)); };
H.savePrefs = () => localStorage.setItem('hearth.prefs', JSON.stringify(H.prefs));
H.saveCfg = () => saveAll();

let syncTimer;
H.changed = (quiet) => { saveAll(); if (H.cfg.code) { clearTimeout(syncTimer); syncTimer = setTimeout(H.syncNow, 700); } if (!quiet) H.render(); };
H.list = c => H.db[c].filter(x => !x.del);
H.get = (c, id) => H.db[c].find(x => x.id === id && !x.del);
H.put = (c, rec) => { rec.u = Date.now(); if (!rec.id) rec.id = H.uid(); const a = H.db[c], i = a.findIndex(x => x.id === rec.id); if (i < 0) a.push(rec); else a[i] = rec; H.changed(); return rec; };
H.del = (c, id) => { const r = H.db[c].find(x => x.id === id); if (r) { r.del = true; r.u = Date.now(); H.changed(); } };
H.member = id => H.get('members', id);
H.color = id => (H.member(id) || {}).color || '#64748B';
H.merge = (a, b) => { const out = {}; for (const c of H.COLS) { const m = new Map(); for (const r of (a[c]||[])) m.set(r.id, r); for (const r of (b[c]||[])) { const o = m.get(r.id); if (!o || (r.u||0) > (o.u||0)) m.set(r.id, r); } out[c] = [...m.values()]; } return out; };

/* ---------- budget periods ---------- */
H.PER_YEAR = { week:52, biweek:26, semimonth:24, month:12, year:1 };
H.PERIODS = { week:'Weekly', biweek:'Every 2 weeks', semimonth:'Twice a month', month:'Monthly' };
/** The pay period that contains a date. Weekly and every-2-weeks periods line up with the payday you pick. */
H.periodRange = (kind, ds) => {
  const d = H.pd(ds);
  if (kind === 'month') return H.monthRange(ds);
  if (kind === 'semimonth') { const y = d.getFullYear(), m = d.getMonth(); return d.getDate() <= 15 ? [H.ymd(new Date(y, m, 1)), H.ymd(new Date(y, m, 15))] : [H.ymd(new Date(y, m, 16)), H.ymd(new Date(y, m + 1, 0))]; }
  const len = kind === 'week' ? 7 : 14, a = H.pd(H.prefs.payAnchor || ds), k = Math.floor(Math.round((d - a) / 864e5) / len), s = H.addDays(a, k * len);
  return [H.ymd(s), H.ymd(H.addDays(s, len - 1))];
};
H.periodStep = (kind, ds, dir) => { const [f, t] = H.periodRange(kind, ds); return dir < 0 ? H.addDaysS(f, -1) : H.addDaysS(t, 1); };
/** A category's planned amount, converted to the period being viewed. */
H.catPlanned = (c, kind) => (+(c.planned ?? c.limit) || 0) * H.PER_YEAR[c.freq || 'month'] / H.PER_YEAR[kind];

/* ---------- automatic planned income and bills ---------- */
H.REC_FREQ = { week:'Every week', biweek:'Every 2 weeks', semimonth:'Twice a month', month:'Every month', year:'Every year' };
const clampDay = (y, m, d) => Math.min(d, new Date(y, m + 1, 0).getDate());
/** Dates a recurring item falls on, between two dates. */
H.recDates = (r, from, to) => {
  const out = [], a = H.pd(r.start), end = r.until && r.until < to ? r.until : to;
  if (r.start > end) return out;
  const first = from < r.start ? r.start : from;
  if (r.freq === 'week' || r.freq === 'biweek') {
    const len = r.freq === 'week' ? 7 : 14;
    for (let d = H.pd(first); H.ymd(d) <= end; d = H.addDays(d, 1)) if (Math.round((d - a) / 864e5) % len === 0) out.push(H.ymd(d));
  } else {
    for (let d = new Date(H.pd(first).getFullYear(), H.pd(first).getMonth(), 1); H.ymd(d) <= end; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
      const y = d.getFullYear(), m = d.getMonth(), day = a.getDate();
      let days = [];
      if (r.freq === 'month') days = [clampDay(y, m, day)];
      else if (r.freq === 'semimonth') days = [clampDay(y, m, day <= 15 ? day : day - 15), clampDay(y, m, day <= 15 ? day + 15 : day)];
      else if (r.freq === 'year') days = m === a.getMonth() ? [clampDay(y, m, day)] : [];
      for (const dd of days) { const s = H.ymd(new Date(y, m, dd)); if (s >= first && s <= end) out.push(s); }
    }
  }
  return [...new Set(out)].sort();
};
H.recId = (r, date) => `rec:${r.id}:${date}`;   // the same id on every device, so two devices never log the same bill twice
H.recLogged = (r, date) => H.db.transactions.some(t => t.id === H.recId(r, date) && !t.del);
H.recTx = (r, date) => ({ id: H.recId(r, date), date, type: r.type, amount: +r.amount, cat: r.cat || '', memberId: r.memberId || '', note: r.name, recId: r.id, recDate: date });
/** A saving that belongs to a goal also moves that goal forward when it posts. */
const credit = (r, date) => { const g = r.goalId && H.get('goals', r.goalId); if (!g) return; g.current = (+g.current || 0) + +r.amount; g.u = Date.now(); H.db.contribs.push({ id: 'contrib:' + H.recId(r, date), goalId: g.id, date, amount: +r.amount, note: 'Monthly saving', u: Date.now() }); };
H.logRec = (r, date) => { if (!H.recLogged(r, date)) { credit(r, date); H.put('transactions', H.recTx(r, date)); } };
/** Planned items that are due but not logged yet. */
H.unloggedRec = (from, to) => H.list('recurring').flatMap(r => H.recDates(r, from, to).filter(d => !H.recLogged(r, d)).map(d => ({ rec: r, date: d, inc: r.type === 'in' ? +r.amount : 0, exp: r.type === 'out' ? +r.amount : 0 })));
/** Log items marked "automatic" once their day arrives. Looks back 45 days, so a week offline catches up. */
H.autoPost = () => {
  if (!H.canSeeMoney() || (H.cfg.token && !H.cfg.code)) return 0;
  const t = H.today(), from = H.addDaysS(t, -45); let n = 0;
  for (const r of H.list('recurring')) if (r.auto) for (const d of H.recDates(r, from, t)) if (!H.recLogged(r, d)) { credit(r, d); H.db.transactions.push(Object.assign(H.recTx(r, d), { u: Date.now() })); n++; }
  if (n) H.changed(); return n;
};

/* ---------- recurrence ---------- */
H.repeatDays = ev => (ev.days && ev.days.length) ? ev.days : [H.pd(ev.date).getDay()];
H.matches = (ev, ds) => {
  if (ds < ev.date) return false;
  if (ev.until && ds > ev.until) return false;
  if (ev.skip && ev.skip.includes(ds)) return false;
  const d = H.pd(ds), dow = d.getDay();
  switch (ev.repeat || 'none') {
    case 'none': return ds === ev.date;
    case 'daily': return true;
    case 'weekdays': return dow >= 1 && dow <= 5;
    case 'weekly': return H.repeatDays(ev).includes(dow);
    case 'monthly': return d.getDate() === H.pd(ev.date).getDate();
  }
  return false;
};
H.evMinutes = ev => { const s = H.mins(ev.start), e = H.mins(ev.end); return e > s ? e - s : e + 1440 - s; };
/** Every occurrence between two dates (inclusive), as plain objects, sorted by date and time. */
H.occ = (from, to, filter) => {
  const out = [];
  for (const ev of H.list('events')) {
    if (filter && !filter(ev)) continue;
    if (ev.date > to) continue;
    for (let d = H.pd(from < ev.date ? ev.date : from), end = H.pd(to); d <= end; d = H.addDays(d, 1)) {
      const ds = H.ymd(d); if (H.matches(ev, ds)) out.push({ ev, date: ds, min: ev.allDay ? 0 : H.evMinutes(ev) });
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.ev.start.localeCompare(b.ev.start));
};
H.taskWho = t => (t.memberIds && t.memberIds.length ? t.memberIds : (t.memberId ? [t.memberId] : [])).filter(id => H.member(id));
H.hasMember = (ev, id) => (ev.members || []).includes(id);

/* ---------- money tied to events ---------- */
H.evIncome = ev => { if (+ev.income) return +ev.income; const j = ev.jobId && H.get('jobs', ev.jobId); return j ? +(j.rate * H.evMinutes(ev) / 60).toFixed(2) : 0; };
H.evExpense = ev => +ev.expense || 0;
H.logged = (ev, date, type) => H.list('transactions').find(t => t.eventId === ev.id && t.evDate === date && t.type === type);
H.logEventMoney = (ev, date) => {
  const who = (ev.members || [])[0] || '';
  const inc = H.evIncome(ev), exp = H.evExpense(ev);
  if (inc && !H.logged(ev, date, 'in')) H.put('transactions', { date, type:'in', amount:inc, cat:ev.cat || '', memberId:who, note:ev.title, eventId:ev.id, evDate:date });
  if (exp && !H.logged(ev, date, 'out')) H.put('transactions', { date, type:'out', amount:exp, cat:ev.cat || '', memberId:who, note:ev.title, eventId:ev.id, evDate:date });
};
H.unloggedMoney = (from, to) => H.occ(from, to, e => H.evIncome(e) || H.evExpense(e))
  .map(o => ({ ...o, inc: H.logged(o.ev, o.date, 'in') ? 0 : H.evIncome(o.ev), exp: H.logged(o.ev, o.date, 'out') ? 0 : H.evExpense(o.ev) }))
  .filter(o => o.inc || o.exp);

/* ---------- free time and time needs ---------- */
/** Open slots for one person between two dates, inside their waking window. */
H.freeSlots = (memberId, from, to, wake) => {
  const [ws, we] = wake || H.prefs.wake, slots = [];
  const busy = {};
  for (const o of H.occ(from, to, e => H.hasMember(e, memberId) && !e.allDay)) {
    const s = H.mins(o.ev.start), e = s + o.min;
    (busy[o.date] = busy[o.date] || []).push([s, e]);
  }
  for (let d = H.pd(from), end = H.pd(to); d <= end; d = H.addDays(d, 1)) {
    const ds = H.ymd(d), iv = (busy[ds] || []).slice().sort((a, b) => a[0] - b[0]);
    let cur = ws;
    for (const [s, e] of iv) { if (s > cur) slots.push({ date: ds, start: cur, end: Math.min(s, we) }); cur = Math.max(cur, e); }
    if (cur < we) slots.push({ date: ds, start: cur, end: we });
  }
  return slots.filter(s => s.end > s.start);
};
H.needRange = (n, anchor) => {
  if (n.period === 'month') return H.monthRange(anchor);
  if (n.period === 'date' && n.due) return [H.today() > n.due ? n.due : H.today(), n.due];
  return H.weekRange(anchor);
};
/** How much of a need is scheduled, and whether there is room left for the rest. */
H.needStatus = (n, anchor) => {
  const [from, to] = H.needRange(n, anchor);
  const want = n.hours * 60;
  const planned = H.occ(from, to, e => e.needId === n.id).reduce((a, o) => a + o.min, 0);
  const logged = H.list('logs').filter(l => l.needId === n.id && (n.period === 'date' || (l.date >= from && l.date <= to))).reduce((a, l) => a + l.min, 0);
  const short = Math.max(0, want - planned);
  const start = from < H.today() && to >= H.today() ? H.today() : from;
  // Only stretches of 45+ minutes between 8 am and 9 pm count as usable room.
  const open = n.memberId ? H.freeSlots(n.memberId, start > to ? to : start, to).reduce((a, s) => { const x = Math.max(s.start, 480), y = Math.min(s.end, 1260); return a + (y - x >= 45 ? y - x : 0); }, 0) : 0;
  let state = 'covered';
  if (short > 0) state = open >= short ? 'room' : 'tight';
  return { from, to, want, planned, logged, short, open, state };
};
/** Up to `max` blocks that would cover the shortfall, spread over different days. */
H.suggest = (n, anchor, max = 8) => {
  const st = H.needStatus(n, anchor); if (!st.short) return [];
  const start = st.from < H.today() ? H.today() : st.from;
  if (start > st.to) return [];
  const block = Math.min(st.short, n.block ? n.block * 60 : 120), [pw, pe] = [480, 1260], byDay = {};
  const now = new Date(), nowMin = Math.ceil((now.getHours() * 60 + now.getMinutes()) / 15) * 15;
  for (const s of H.freeSlots(n.memberId, start, st.to)) {
    const a = Math.max(s.start, pw, s.date === H.today() ? nowMin : 0), b = Math.min(s.end, pe);
    if (b - a >= Math.min(block, 45)) (byDay[s.date] = byDay[s.date] || []).push({ date: s.date, start: a, end: Math.min(b, a + block) });
  }
  const best = Object.values(byDay).map(l => l.sort((x, y) => (y.end - y.start) - (x.end - x.start))[0]);
  // Take blocks in date order until the shortfall is covered; trim the last one so the total is exact.
  const out = []; let left = st.short;
  for (const b of best.sort((x, y) => x.date.localeCompare(y.date))) {
    if (left <= 0 || out.length >= max) break;
    const len = Math.min(b.end - b.start, left); out.push({ date: b.date, start: b.start, end: b.start + len }); left -= len;
  }
  return out;
};

/* ---------- sync with a household code ---------- */
const base = () => (H.cfg.url || '').replace(/\/+$/, '');
H.serverUrl = base;
const api = async (path, opt = {}) => {
  opt.headers = Object.assign({}, opt.headers, H.cfg.token ? { Authorization: 'Bearer ' + H.cfg.token } : {});
  let r; try { r = await fetch(base() + path, opt); } catch { throw Object.assign(new Error('Could not reach the server. Check the address and your connection.'), { status: 0 }); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || 'Something went wrong.'), { status: r.status });
  return j;
};
H.api = api;
const post = (path, body) => api(path, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(body) });
H.post = post;
const signedIn = j => { H.cfg.token = j.token; H.cfg.user = j.user; H.saveCfg(); };
H.register = async f => signedIn(await post('/api/register', f));
H.login = async (email, password) => signedIn(await post('/api/login', { email, password }));
H.logout = async () => { try { await post('/api/logout', {}); } catch {} H.cfg.token = ''; H.cfg.user = null; H.cfg.code = ''; H.sync = { state:'off', last:0, error:'' }; H.saveCfg(); };
H.changePassword = (old, password) => post('/api/password', { old, password });
const adopt = async (j, code) => {
  H.cfg.role = j.role || 'kid';
  H.db = Object.assign(blank(), H.merge(H.db, j.db || {}));
  H.cfg.code = code; H.cfg.name = j.name || H.cfg.name; H.cfg.setup = true;
  H.changed(true); H.sync.state = 'ok'; H.sync.last = Date.now();
  await H.syncNow(); // push this device's own records too
};
H.createHousehold = async () => {
  const j = await post('/api/household', { name: H.cfg.name, db: H.db });
  H.cfg.role = 'admin'; H.cfg.code = j.code; H.cfg.setup = true; H.cfg.user.houses = [...(H.cfg.user.houses || []), j.code]; H.saveCfg(); H.sync.state = 'ok'; H.sync.last = Date.now(); return j.code;
};
/** Pair a TV: start (TV), poll (TV), approve (a signed-in parent). */
H.pairStart = code => post('/api/pair/start', { code });
H.pairPoll = (id, secret) => post('/api/pair/poll', { id, secret });
H.pairApprove = (code, pin) => post('/api/h/' + code + '/pair', { pin });
H.pairDone = async (j, code) => { signedIn(j); await H.joinHousehold(code); };
H.joinHousehold = async code => adopt(await post('/api/join', { code }), code);
/** After signing in: open the first household on the account, if there is one. */
H.afterAuth = async () => { const code = H.cfg.code && (H.cfg.user.houses || []).includes(H.cfg.code) ? H.cfg.code : (H.cfg.user.houses || [])[0]; if (!code) return 'nohouse'; await adopt(await api('/api/h/' + code), code); return 'joined'; };
H.people = async () => (await api('/api/h/' + H.cfg.code + '/people')).people;
H.setRole = async (uid, role) => (await post('/api/h/' + H.cfg.code + '/role', { uid, role })).people;
H.removePerson = async uid => (await post('/api/h/' + H.cfg.code + '/remove', { uid })).people;
H.addAccount = async f => (await post('/api/h/' + H.cfg.code + '/user', f)).people;
H.leaveHousehold = () => { H.cfg.code = ''; H.sync = { state:'off', last:0, error:'' }; H.saveCfg(); };
let busy = false;
H.syncNow = async () => {
  if (!H.cfg.code || busy) return; busy = true; H.sync.state = 'busy';
  try {
    const put = () => api('/api/h/' + H.cfg.code, { method:'PUT', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ db: H.db }) });
    // Display accounts (the TV) can only read: pull instead of push, and fall back to a pull if the server says this account cannot write.
    const j = H.cfg.role === 'viewer' ? await api('/api/h/' + H.cfg.code) : await put().catch(e => { if (e.status === 403) return api('/api/h/' + H.cfg.code); throw e; });
    const before = JSON.stringify(H.db);
    H.db = Object.assign(blank(), H.merge(H.db, j.db));
    H.sync = { state:'ok', last: Date.now(), error:'' };
    if (j.role) H.cfg.role = j.role;
    saveAll();
    if (JSON.stringify(H.db) !== before) H.render('remote');
  } catch (e) { if (e.status === 401) { H.cfg.token = ''; H.cfg.user = null; saveAll(); } H.sync = { state: e.status === 401 ? 'auth' : e.status === 404 ? 'gone' : 'err', last: H.sync.last, error: e.message };
    if (e.status === 401) H.render('remote'); }
  busy = false; H.syncStatus && H.syncStatus();
};
setInterval(() => { if (H.cfg.code && !document.hidden) H.syncNow(); }, 15000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) H.syncNow(); });

/* ---------- sample family ---------- */
H.loadSample = () => {
  const t = new Date(), ws = H.weekStart(t), D = n => H.ymd(H.addDays(ws, n));
  const mk = (name, color, role) => H.put('members', { name, color, role });
  const alex = mk('Alex', H.PALETTE[0], 'adult'), sam = mk('Sam', H.PALETTE[1], 'adult'),
        maya = mk('Maya', H.PALETTE[2], 'kid'), theo = mk('Theo', H.PALETTE[3], 'kid'), june = mk('June', H.PALETTE[4], 'kid');
  const jDay = H.put('jobs', { name:'Facilities job', memberId:alex.id, rate:29 });
  const jFree = H.put('jobs', { name:'Freelance design', memberId:sam.id, rate:48 });
  const jShop = H.put('jobs', { name:'Library shifts', memberId:sam.id, rate:19 });
  const nFree = H.put('needs', { title:'Freelance client work', memberId:sam.id, hours:8, period:'week', block:2 });
  const nStudy = H.put('needs', { title:'Certification study', memberId:alex.id, hours:5, period:'week', block:1.5 });
  const nSci = H.put('needs', { title:'Science fair project', memberId:maya.id, hours:10, period:'date', due:D(20), block:1 });
  const nMonth = H.put('needs', { title:'Tax paperwork', memberId:sam.id, hours:6, period:'month', block:2 });
  const E = o => H.put('events', Object.assign({ members:[], repeat:'none', kind:'other', income:'', expense:'', note:'' }, o));
  E({ title:'Facilities shift', members:[alex.id], date:D(1), start:'07:30', end:'16:00', repeat:'weekly', days:[1,2,3,4,5], kind:'work', jobId:jDay.id });
  E({ title:'Library shift', members:[sam.id], date:D(2), start:'09:00', end:'15:00', repeat:'weekly', days:[2,4], kind:'work', jobId:jShop.id });
  E({ title:'School', members:[maya.id, theo.id], date:D(1), start:'08:15', end:'15:00', repeat:'weekdays', kind:'school' });
  E({ title:'Preschool', members:[june.id], date:D(1), start:'09:00', end:'12:00', repeat:'weekly', days:[1,2,3,4], kind:'school' });
  E({ title:'Soccer practice', members:[maya.id], date:D(2), start:'16:30', end:'17:45', repeat:'weekly', days:[2,4], kind:'activity' });
  E({ title:'Piano lesson', members:[theo.id], date:D(3), start:'16:00', end:'16:45', repeat:'weekly', days:[3], kind:'activity', expense:30, cat:'' });
  E({ title:'Freelance client work', members:[sam.id], date:D(1), start:'09:00', end:'11:00', repeat:'none', kind:'work', jobId:jFree.id, needId:nFree.id });
  E({ title:'Freelance client work', members:[sam.id], date:D(3), start:'09:30', end:'12:00', repeat:'none', kind:'work', jobId:jFree.id, needId:nFree.id });
  E({ title:'Certification study', members:[alex.id], date:D(2), start:'19:30', end:'21:00', repeat:'none', kind:'other', needId:nStudy.id });
  E({ title:'Dentist: June', members:[june.id, sam.id], date:D(5), start:'10:30', end:'11:15', kind:'appointment', expense:45 });
  E({ title:'Youth group', members:[maya.id], date:D(5), start:'18:30', end:'20:30', repeat:'weekly', days:[5], kind:'activity' });
  E({ title:'Lawn jobs for neighbors', members:[theo.id], date:D(6), start:'10:00', end:'12:00', kind:'work', income:30 });
  E({ title:'Family dinner at Grandma\'s', members:[alex.id, sam.id, maya.id, theo.id, june.id], date:D(0), start:'17:00', end:'19:30', kind:'other' });
  const cats = {}; [['Groceries',700,'out'],['Home & utilities',900,'out'],['Kids & activities',250,'out'],['Transportation',350,'out'],['Health',200,'out'],['Fun',180,'out'],['Paychecks',0,'in'],['Side income',0,'in']]
    .forEach(([name, limit, type]) => cats[name] = H.put('categories', { name, limit, type }).id);
  H.list('events').filter(e => e.title === 'Piano lesson' || e.title.startsWith('Dentist')).forEach(e => { e.cat = cats['Kids & activities']; H.put('events', e); });
  H.list('events').filter(e => e.jobId === jFree.id).forEach(e => { e.cat = cats['Side income']; H.put('events', e); });
  H.list('events').filter(e => e.jobId === jDay.id || e.jobId === jShop.id).forEach(e => { e.cat = cats['Paychecks']; H.put('events', e); });
  const m0 = H.today().slice(0, 8), T = (d, type, amount, cat, note, who) => H.put('transactions', { date:m0 + String(d).padStart(2, '0'), type, amount, cat:cats[cat], note, memberId:who });
  const day = new Date().getDate();
  [[1,'out',1450,'Home & utilities','Rent share','' ],[2,'out',212.4,'Groceries','Weekly shop',sam.id],[3,'in',1840,'Paychecks','Alex paycheck',alex.id],[4,'out',64,'Transportation','Gas',alex.id],[6,'out',87.2,'Fun','Movie night',''],[8,'out',191.5,'Groceries','Weekly shop',sam.id],[9,'in',620,'Side income','Logo project',sam.id],[10,'out',55,'Health','Pharmacy',sam.id]]
    .filter(r => r[0] <= day).forEach(r => T(...r));
  [['Bananas','Produce',2,1.5],['Spinach','Produce',1,3.5],['Milk','Dairy & eggs',2,4.2],['Eggs','Dairy & eggs',1,3.9],['Chicken thighs','Meat & fish',1,11],['Pasta','Pantry',3,1.6],['Frozen peas','Frozen',2,2],['Dish soap','Household',1,3.5]]
    .forEach(([name, aisle, qty, price]) => H.put('groceries', { name, aisle, qty, price, done:false }));
  ['Tacos','Sheet-pan chicken','Pasta night','Leftovers','Pizza Friday','Pancakes','Grandma\'s'].forEach((text, i) => { H.put('meals', { date:D(i), text }); });
  const pFence = H.put('projects', { title:'Fix the back fence', due:D(21), memberId:alex.id, note:'Three posts and a gate hinge.' });
  const pBday = H.put('projects', { title:'Theo\'s birthday party', due:D(27), memberId:sam.id, note:'' });
  const K = o => H.put('tasks', Object.assign({ done:false, repeat:'', priority:0 }, o));
  K({ title:'Buy posts and concrete', memberId:alex.id, due:D(4), projectId:pFence.id });
  K({ title:'Dig and set posts', memberId:alex.id, due:D(6), projectId:pFence.id });
  K({ title:'Rehang the gate', memberId:alex.id, due:D(13), projectId:pFence.id });
  K({ title:'Send invitations', memberId:sam.id, due:D(2), projectId:pBday.id, done:true });
  K({ title:'Order the cake', memberId:sam.id, due:D(15), projectId:pBday.id });
  K({ title:'Take out trash and recycling', memberId:theo.id, due:D(2), repeat:'weekly' });
  K({ title:'Load the dishwasher', memberId:maya.id, due:H.today(), repeat:'daily' });
  K({ title:'Vacuum the living room', memberId:maya.id, due:D(6), repeat:'weekly' });
  K({ title:'Renew car registration', memberId:alex.id, due:D(9) });
  K({ title:'Sign June\'s field trip form', memberId:sam.id, due:H.addDaysS(H.today(), -1) });
  H.put('goals', { title:'Emergency fund', memberId:'', kind:'money', target:10000, current:4200, due:H.addDaysS(H.today(), 300) });
  H.put('goals', { title:'Family trip to the coast', memberId:'', kind:'money', target:2400, current:650, due:H.addDaysS(H.today(), 200) });
  H.put('goals', { title:'Read together, 30 nights', memberId:'', kind:'count', target:30, current:11, due:H.addDaysS(H.today(), 40) });
  H.cfg.setup = true; H.changed();
};
})();
