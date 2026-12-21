/* Hearth Kids. Two halves in one file:
   1. Kid mode (`?kids=1`, the Hearth Kids launcher app): a home screen with only the approved apps, the calendar and tasks, approved
      people to call and message, volume and brightness, and a parent-PIN door to Android settings. The app itself (Kotlin) enforces
      everything; this is only the screen.
   2. The Kids dashboard on a parent's account: each child's device report (`kidstats`) and the rules for it (`kidcfg`).
   Loaded after checkin.js and before ui.js. */
(() => {
const X = H.X, e = H.esc, K = () => window.HearthKids;
H.kids = /[?&]kids=1/.test(location.search);
const call = (m, ...a) => { try { return K()[m](...a); } catch { return ''; } };
const json = (m, ...a) => { try { return JSON.parse(call(m, ...a) || '[]'); } catch { return []; } };
const mins = n => n >= 60 ? `${Math.floor(n / 60)} h ${n % 60 ? n % 60 + ' min' : ''}`.trim() : `${n} min`;
const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };

/* ---------- kid mode ---------- */
const KT = [['kapps', 'Apps'], ['today', 'Today'], ['calendar', 'Calendar'], ['tasks', 'Tasks'], ['kpeople', 'People']];
X.kidTabs = () => KT;
/** Replaces the whole screen until a parent has chosen the PIN that protects settings. */
X.kidsGate = () => !H.kids || call('hasPin') === 'true' || call('hasPin') === true ? '' : `<div class="welcome"><h1>Set up Hearth Kids</h1><p class="muted" style="margin:6px 0 0">A parent chooses a PIN. It is needed to open settings, join Wi-Fi, connect devices or stop managing this phone. Your child should not know it.</p>
  <form data-form="kids-pin" class="stack" style="margin-top:20px"><label class="f"><span>Parent PIN (4 to 8 digits)</span><input type="password" inputmode="numeric" name="pin" pattern="[0-9]{4,8}" maxlength="8" autocomplete="off" required></label><label class="f"><span>Type it again</span><input type="password" inputmode="numeric" name="pin2" pattern="[0-9]{4,8}" maxlength="8" autocomplete="off" required></label><p class="bad small" data-pinerr role="alert" hidden></p><div><button class="btn primary" type="submit">Save PIN</button></div></form></div>`;
const pushKids = () => { if (!H.kids || !K() || !H.cfg.token) return; const c = JSON.stringify({ url: H.cfg.url || '', code: H.cfg.code || '', token: H.cfg.token, uid: (H.cfg.user || {}).id || '', name: (H.cfg.user || {}).name || '' }); if (c !== pushKids.last) { pushKids.last = c; call('config', c); } };
H.pushKids = pushKids; setInterval(pushKids, 5000); setTimeout(pushKids, 1500);

H.V.kapps = () => {
  const apps = json('apps'), used = apps.reduce((n, a) => n + (a.used || 0), 0), bed = String(call('bedtime') || '');
  return `<div class="head"><div><h1>Hi ${e(((H.cfg.user || {}).name || '').split(' ')[0] || 'there')}</h1><p class="sub">${mins(used)} of screen time today</p></div><div class="tools"><button class="btn ghost" data-act="kparent" aria-label="Parent settings">${H.ico('household')}Parents</button></div></div>
  ${bed ? `<p class="small" role="status" style="background:var(--sc);padding:12px 16px;border-radius:16px;margin-bottom:12px"><b>Bedtime.</b> Apps come back at ${H.t12(H.mins(bed))}. You can still call and message the people on your list.</p>` : ''}
  <section class="panel kq"><label><span>Volume</span><input type="range" min="0" max="100" data-kq="vol" value="${+call('getVolume') || 50}" aria-label="Volume"></label><label><span>Brightness</span><input type="range" min="5" max="100" data-kq="bri" value="${+call('getBrightness') || 60}" aria-label="Brightness"></label></section>
  <div class="kgrid">${apps.map(a => { const out = bed || (a.lim && a.used >= a.lim); return `<button type="button" class="ktile ${out ? 'out' : ''}" data-act="kapp" data-p="${e(a.p)}"><span class="kicon">${a.i ? `<img alt="" src="data:image/png;base64,${a.i}">` : e((a.l || '?')[0])}</span><b>${e(a.l)}</b><small>${bed ? 'Bedtime' : out ? 'Time is up for today' : a.lim ? `${mins(Math.max(0, a.lim - a.used))} left` : a.used ? mins(a.used) + ' today' : ' '}</small></button>`; }).join('') || '<div class="empty">No apps yet. A parent can choose which apps appear here.</div>'}</div>`;
};
document.addEventListener('input', ev => { const q = ev.target.closest && ev.target.closest('[data-kq]'); if (q) call(q.dataset.kq === 'vol' ? 'setVolume' : 'setBrightness', +q.value); });

H.V.kpeople = () => {
  const people = json('contacts');
  return `<div class="head"><div><h1>People</h1><p class="sub">Who you can call and message</p></div></div>
  <div class="list">${people.map(p => `<div class="item"><div class="grow"><b>${e(p.n)}</b><div class="muted small">${e(p.t)}</div></div><div class="tools"><button class="btn sm" data-act="kcall" data-t="${e(p.t)}">Call</button><button class="btn sm primary" data-act="ktext" data-t="${e(p.t)}" data-n="${e(p.n)}">Message</button></div></div>`).join('') || '<div class="empty">No people yet. A parent adds them in the Hearth Kids section of their account.</div>'}</div>`;
};

const thread = (ui, t, n) => {
  const draw = d => { const box = d.querySelector('[data-thread]'); box.innerHTML = json('sms', t).map(m => `<div class="msg ${m.out ? 'mine' : ''}"><div class="bub">${e(m.body)}<div class="muted small">${ago(m.t)}</div></div></div>`).join('') || '<p class="muted">No messages yet.</p>'; box.scrollTop = box.scrollHeight; };
  const d = ui.modal({ title: e(n), noSave: true, body: `<div class="chatlog" data-thread style="max-height:40vh"></div><div class="row"><input type="text" name="msg" placeholder="Write a message" autocomplete="off" aria-label="Message"><button type="button" class="btn primary" data-sendsms>Send</button></div>`, buttons: [] });
  draw(d);
  d.addEventListener('click', ev => { if (!ev.target.closest('[data-sendsms]')) return; const i = d.querySelector('[name=msg]'), v = i.value.trim(); if (!v) return; const r = call('smsSend', t, v); if (r) return d.err(String(r)); i.value = ''; setTimeout(() => draw(d), 800); });
};
const parentPanel = (ui, pin) => ui.modal({ title: 'Parent settings', sub: 'Everything here is for parents.', noSave: true,
  body: `<p class="small">Settings, Wi-Fi, Bluetooth and USB open for 10 minutes, then Hearth Kids locks the phone again.</p>`,
  buttons: [{ label: 'Open Android settings', cls: 'primary', fn: () => { const r = call('parentMode', pin, 10); if (r) alert(r); } },
    { label: 'Change PIN', fn: () => { const n = prompt('New PIN (4 to 8 digits)'); if (n) { const r = call('changePin', pin, n); alert(r || 'PIN changed'); } return false; } },
    { label: 'Stop managing this phone', cls: 'ghost', fn: () => { if (confirm('Release this phone from Hearth Kids? Restrictions and time limits stop.')) alert(call('release', pin) || 'Released'); return false; } }] });

/* ---------- parent dashboard ---------- */
const TODAY = () => H.today();
const LIMITS = [0, 15, 30, 60, 90, 120, 180];
const cfgOf = uid => H.list('kidcfg').find(c => c.for === uid) || { id: 'cfg-' + uid, for: uid, apps: [], contacts: [] };
const saveCfg = c => H.put('kidcfg', { ...c, id: 'cfg-' + c.for });
let people = null, loading = false;
const dayTotal = (st, day) => Object.values((st.usage || {})[day] || {}).reduce((a, b) => a + b, 0);
H.V.kids = () => {
  if (!people && !loading && H.cfg.token) { loading = true; H.people().then(p => { people = p; loading = false; H.render('remote'); }, () => { people = []; loading = false; }); }
  const kids = (people || []).filter(p => p.role === 'kid');
  const cards = kids.map(k => {
    const st = H.list('kidstats').find(s => s.for === k.uid), cfg = cfgOf(k.uid), d = TODAY(), dev = (st || {}).device || {}, label = p => ((st && st.installed || []).find(a => a.p === p) || {}).l || p.split('.').pop();
    const today = Object.entries(((st || {}).usage || {})[d] || {}).sort((a, b) => b[1] - a[1]), lim = p => (cfg.apps.find(a => a.p === p) || {}).lim || 0;
    const days = [...Array(7)].map((_, i) => { const x = new Date(); x.setDate(x.getDate() - 6 + i); const k2 = H.ymd(x); return [k2, st ? dayTotal(st, k2) : 0]; }), top = Math.max(60, ...days.map(x => x[1]));
    const loc = H.list('checkins').filter(c => c.by === k.uid).sort((a, b) => b.u - a.u)[0];
    return `<section class="panel sect"><header><div><h2>${e(k.name)}</h2><p class="muted small">${st ? `Last seen ${ago(st.seen || st.u)} · ${e(dev.model || 'device')}${dev.os ? ', Android ' + e(dev.os) : ''}${dev.battery != null ? ' · battery ' + dev.battery + '%' + (dev.charging ? ' (charging)' : '') : ''}${dev.mode === 'soft' ? ' · <b>not fully managed</b>' : ''}` : 'No device has reported yet. Install Hearth Kids on their phone and sign in with this account.'}</p></div></header>
      ${st ? `<div class="kstat"><b>${mins(dayTotal(st, d))}</b><span>screen time today</span></div>
      <div class="kdays" role="img" aria-label="Screen time for the last 7 days">${days.map(([dd, v]) => `<div title="${e(dd)}: ${mins(v)}"><i style="height:${Math.max(3, v / top * 100)}%"></i><small>${H.fmtDate(dd, { weekday: 'narrow' })}</small></div>`).join('')}</div>
      <div class="list">${today.map(([p, m]) => `<div class="item"><div class="grow"><b>${e(label(p))}</b><div class="bar"><i style="width:${lim(p) ? Math.min(100, m / lim(p) * 100) : 40}%;--c:${lim(p) && m >= lim(p) ? 'var(--bad)' : 'var(--accent)'}"></i></div></div><span class="small">${mins(m)}${lim(p) ? ' of ' + lim(p) : ''}</span></div>`).join('') || '<p class="muted small">No app use reported yet today.</p>'}</div>` : ''}
      <div class="item" style="align-items:flex-start"><div class="grow"><b>Location</b>${loc ? `<div>${e(loc.place || 'Checked in')}${loc.note ? ' · ' + e(loc.note) : ''}</div><div class="muted small">${ago(loc.u)} · <a href="https://www.openstreetmap.org/?mlat=${loc.lat}&mlon=${loc.lon}#map=16/${loc.lat}/${loc.lon}" target="_blank" rel="noopener">Open map</a></div>` : '<div class="muted small">No check-in yet</div>'}</div>
        <div class="tools"><button class="btn sm primary" data-act="checkin-ping" data-force="1" data-uid="${e(k.uid)}" data-name="${e(k.name)}">Check now</button></div></div>
      <details><summary class="btn sm" style="display:inline-flex;margin-top:10px">Apps and time limits</summary><div class="list" style="margin-top:8px">${(st && st.installed || []).map(a => { const c = cfg.apps.find(x => x.p === a.p); return `<div class="item"><label class="grow" style="display:flex;gap:10px;align-items:center;min-height:40px"><input type="checkbox" data-act="kid-app" data-uid="${e(k.uid)}" data-p="${e(a.p)}" data-l="${e(a.l)}" ${c ? 'checked' : ''}><span>${e(a.l)}</span></label>${c ? `<button class="btn sm" data-act="kid-limit" data-uid="${e(k.uid)}" data-p="${e(a.p)}">${c.lim ? mins(c.lim) + ' a day' : 'No limit'}</button>` : ''}</div>`; }).join('') || '<p class="muted small">The phone has not listed its apps yet.</p>'}</div></details>
      <details><summary class="btn sm" style="display:inline-flex;margin-top:10px">Bedtime, web and calls</summary><form data-form="kid-rules" class="stack" style="margin-top:8px"><input type="hidden" name="uid" value="${e(k.uid)}">
        <label style="display:flex;gap:10px;align-items:center;min-height:44px"><input type="checkbox" name="bedOn" ${(cfg.bed || {}).on ? 'checked' : ''}><span>Bedtime: apps pause overnight (calls to their list still work)</span></label>
        <div class="row"><label class="f"><span>From</span><input type="time" name="from" value="${e((cfg.bed || {}).from || '21:00')}"></label><label class="f"><span>Until</span><input type="time" name="to" value="${e((cfg.bed || {}).to || '07:00')}"></label></div>
        <label class="f"><span>Web filter</span><select name="web">${[['', 'Off'], ['cloudflare', 'Family filter (Cloudflare)'], ['cleanbrowsing', 'Family filter (CleanBrowsing)'], ['custom', 'My own private DNS host']].map(([v, l]) => `<option value="${v}" ${((cfg.web || '').startsWith('host:') ? 'custom' : cfg.web || '') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label class="f"><span>Private DNS host (only for "my own")</span><input type="text" name="host" value="${e((cfg.web || '').startsWith('host:') ? cfg.web.slice(5) : '')}" placeholder="dns.example.com" autocapitalize="off"></label>
        <label style="display:flex;gap:10px;align-items:center;min-height:44px"><input type="checkbox" name="block" ${cfg.block === false ? '' : 'checked'}><span>Block calls to and from anyone not on their list</span></label>
        <div><button class="btn primary" type="submit">Save</button></div></form></details>
      <details><summary class="btn sm" style="display:inline-flex;margin-top:10px">People they can call and message</summary><div class="list" style="margin-top:8px">${cfg.contacts.map((c, i) => `<div class="item"><div class="grow"><b>${e(c.n)}</b> <span class="muted small">${e(c.t)}</span></div><button class="btn sm ghost" data-act="kid-contact-del" data-uid="${e(k.uid)}" data-i="${i}">Remove</button></div>`).join('') || '<p class="muted small">Nobody yet.</p>'}
      <form data-form="kid-contact" class="row" style="margin-top:8px"><input type="hidden" name="uid" value="${e(k.uid)}"><input type="text" name="n" placeholder="Name" required aria-label="Name"><input type="tel" name="t" placeholder="Phone number" required aria-label="Phone number"><button class="btn primary" type="submit">Add</button></form></div></details></section>`;
  }).join('');
  return `<div class="head"><div><h1>Kids</h1><p class="sub">Screen time, apps and location for each child's phone</p></div></div>${cards || (people ? '<section class="panel sect"><p class="muted">No child accounts yet. Create one under Household, then install Hearth Kids on their phone.</p></section>' : '<p class="muted">Loading…</p>')}`;
};

const prev = X.install;
X.install = ui => {
  prev(ui);
  Object.assign(ui.A, {
    kapp: el => { const r = call('launch', el.dataset.p); if (r) ui.toast(String(r)); },
    kcall: el => { const r = call('call', el.dataset.t); if (r) ui.toast(String(r)); },
    ktext: el => thread(ui, el.dataset.t, el.dataset.n),
    kparent: () => ui.modal({ title: 'Parent PIN', noSave: true, body: '<label class="f"><span>Enter the PIN</span><input type="password" inputmode="numeric" name="pin" maxlength="8" autocomplete="off" autofocus></label>',
      buttons: [{ label: 'Unlock', cls: 'primary', fn: d => { const pin = d.querySelector('[name=pin]').value, r = String(call('unlock', pin)); if (r === 'ok') { setTimeout(() => parentPanel(ui, pin), 50); return; } d.err(r.startsWith('wait') ? `Too many tries. Wait ${r.slice(5)} seconds.` : 'That PIN is not right.'); return false; } }] }),
    'kid-app': el => { const c = cfgOf(el.dataset.uid), i = c.apps.findIndex(a => a.p === el.dataset.p); if (i < 0) c.apps = [...c.apps, { p: el.dataset.p, l: el.dataset.l, lim: 0 }]; else c.apps = c.apps.filter((_, j) => j !== i); saveCfg(c); },
    'kid-limit': el => { const c = cfgOf(el.dataset.uid), a = c.apps.find(x => x.p === el.dataset.p); if (a) { a.lim = LIMITS[(LIMITS.indexOf(a.lim) + 1) % LIMITS.length]; saveCfg(c); } },
    'kid-contact-del': el => { const c = cfgOf(el.dataset.uid); c.contacts = c.contacts.filter((_, i) => i !== +el.dataset.i); saveCfg(c); },
  });
  ui.F['kid-contact'] = (f, fd) => { const c = cfgOf(fd.get('uid')), t = String(fd.get('t')).replace(/[^\d+]/g, ''); if (t.length < 3) return ui.toast('Enter a phone number'); c.contacts = [...c.contacts, { n: String(fd.get('n')).trim().slice(0, 40), t }]; saveCfg(c); };
  ui.F['kid-rules'] = (f, fd) => {
    const c = cfgOf(fd.get('uid')), sel = fd.get('web'), host = String(fd.get('host') || '').trim().toLowerCase();
    if (sel === 'custom' && !/^[a-z0-9][a-z0-9.-]{3,200}$/.test(host)) return ui.toast('Enter a host name like dns.example.com');
    c.bed = { on: !!fd.get('bedOn'), from: fd.get('from') || '21:00', to: fd.get('to') || '07:00' }; c.web = sel === 'custom' ? 'host:' + host : sel; c.block = !!fd.get('block');
    saveCfg(c); ui.toast('Saved. The phone picks it up within a few minutes.');
  };
  ui.F['kids-pin'] = (f, fd) => { const err = f.querySelector('[data-pinerr]'), pin = fd.get('pin'); if (pin !== fd.get('pin2')) { err.textContent = 'The two PINs do not match.'; err.hidden = false; return; } const r = call('setPin', pin); if (r) { err.textContent = String(r); err.hidden = false; return; } H.render(); };
};
})();
