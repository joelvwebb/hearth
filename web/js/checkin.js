/* Check in: anyone can share where they are, once, when they choose to. A parent can ask a child where they are (a "ping"):
   the child gets a notification and answers with one tap. Nothing reads a location in the background.
   Records: `checkins` {lat, lon, acc, place, note, re (the ping answered)} and `pings` {to}. The server stamps who sent them,
   shows a child only their own, and deletes both after 30 days. Loaded after photos.js and before ui.js. */
(() => {
const X = H.X, e = H.esc, P = H.prefs, MAXAGE = 30 * 864e5;
const isParent = () => ['admin', 'adult'].includes(H.role());
const recent = c => H.list(c).filter(r => Date.now() - r.u < MAXAGE);
const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };
const mapLink = c => `<a href="https://www.openstreetmap.org/?mlat=${c.lat}&mlon=${c.lon}#map=16/${c.lat}/${c.lon}" target="_blank" rel="noopener">Open map</a>`;
const mineAll = () => recent('checkins').filter(c => c.by === H.me().id).sort((a, b) => b.u - a.u);
/** The newest ping aimed at this person that they have not answered yet. */
H.pendingPing = () => { const done = new Set(mineAll().map(c => c.re).filter(Boolean)); return recent('pings').filter(p => p.to === H.me().id && !done.has(p.id) && Date.now() - p.u < 864e5).sort((a, b) => b.u - a.u)[0]; };
X.pingCard = () => { const p = H.pendingPing(); return p ? `<a class="brief" data-act="go" data-v="checkin" role="link" tabindex="0" style="background:linear-gradient(135deg,#B3261E,#7A1A14)"><div><b>${e(p.byName || 'A parent')} wants to know where you are</b><span>Tap to check in</span></div><span aria-hidden="true">›</span></a>` : ''; };

/** One position from the phone's own location service (the Android app) or the browser. */
X.locate = () => new Promise((ok, no) => {
  const timer = setTimeout(() => no(new Error('Could not get your location in time. Try again outside or with location turned on.')), 35000);
  X._loc = { ok: v => { clearTimeout(timer); ok(v); }, no: m => { clearTimeout(timer); no(new Error(m)); } };
  if (window.HearthNative && HearthNative.locate) return HearthNative.locate();
  if (!navigator.geolocation) return X._loc.no('This device cannot share a location.');
  navigator.geolocation.getCurrentPosition(p => X._loc.ok({ lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy }), er => X._loc.no(er.code === 1 ? 'Location is turned off for Hearth. Allow it in your settings, then try again.' : 'Could not get your location.'), { enableHighAccuracy: true, timeout: 30000, maximumAge: 0 });
});
X.located = (lat, lon, acc) => X._loc && X._loc.ok({ lat, lon, acc });   // called by the Android app
X.locateFail = m => X._loc && X._loc.no(m);

const PLACES = ['Home', 'School', 'Work', "Friend's house", 'Out'];
let people = null, loading = false;
const row = (name, c, ping, kid) => {
  const asked = ping && !recent('checkins').some(k => k.re === ping.id);
  return `<div class="item" style="align-items:flex-start;gap:12px"><div class="grow"><b>${e(name)}</b>
    ${c ? `<div>${e(c.place || 'Checked in')}${c.note ? ' · ' + e(c.note) : ''}</div><div class="muted small">${ago(c.u)} · accurate to about ${Math.max(5, c.acc || 0)} m · ${mapLink(c)}</div>` : '<div class="muted small">No check-in yet</div>'}
    ${asked ? `<div class="small" style="color:var(--coral)">Asked ${ago(ping.u)}, waiting for an answer</div>` : ''}</div>
    ${kid ? `<button class="btn sm" data-act="checkin-ping" data-uid="${e(kid)}" data-name="${e(name)}">Ask where</button>` : ''}</div>`;
};
H.V.checkin = () => {
  const me = H.me(), on = X.canFiles(), last = mineAll()[0], pp = H.pendingPing();
  if (isParent() && on && !people && !loading) { loading = true; H.people().then(p => { people = p; loading = false; H.render('remote'); }, () => { people = []; loading = false; }); }
  const all = recent('checkins').sort((a, b) => b.u - a.u), pings = recent('pings');
  const family = !isParent() ? '' : `<section class="panel sect"><header><div><h2>Family</h2><p class="muted small">Each person's latest check-in. Ask a child where they are and their phone will prompt them to check in.</p></div></header><div class="list">
    ${(people || []).filter(p => p.uid !== me.id && p.role !== 'viewer').map(p => row(p.name, all.find(c => c.by === p.uid), pings.filter(g => g.to === p.uid).sort((a, b) => b.u - a.u)[0], p.role === 'kid' ? p.uid : '')).join('') || '<div class="empty">No other accounts yet.</div>'}</div></section>`;
  const hist = (isParent() ? all : all.filter(c => c.by === me.id)).slice(0, 12);
  return `<div class="head"><div><h1>Check in</h1><p class="sub">Let the family know where you are</p></div></div>
    ${pp ? `<p class="small" role="status" style="background:var(--sc);padding:12px 16px;border-radius:16px"><b>${e(pp.byName || 'A parent')}</b> asked where you are ${ago(pp.u)}. Check in below to answer.</p>` : ''}
    <section class="panel sect"><header><div><h2>Check in now</h2><p class="muted small">Hearth reads your location only when you tap the button, never in the background. ${H.role() === 'kid' ? 'Your parents can see your check-ins.' : 'Parents can see check-ins from children.'} They are kept on your own server for 30 days.</p></div></header>
      ${on ? `<div class="chips" role="group" aria-label="Where are you">${PLACES.map(p => `<button type="button" class="chip plain" data-act="ci-place" data-p="${e(p)}" aria-pressed="${H.ui.ciPlace === p}">${e(p)}</button>`).join('')}</div>
      <label class="f" style="margin-top:10px"><span>Note (optional)</span><input type="text" data-ci-note maxlength="140" placeholder="Walking home, back by 5" value="${e(H.ui.ciNote || '')}"></label>
      <div class="tools" style="margin-top:12px"><button class="btn primary" data-act="checkin-here" ${H.ui.ciBusy ? 'disabled' : ''}>${H.ico('checkin')}${H.ui.ciBusy ? 'Getting your location…' : 'Check in here'}</button></div>
      ${last ? `<p class="muted small" style="margin-top:8px">Your last check-in: ${e(last.place || 'Checked in')}, ${ago(last.u)}</p>` : ''}`
      : '<p class="muted">Check-ins are stored on your Hearth server. Sign in under Household first.</p>'}</section>
    ${family}
    ${hist.length ? `<section class="panel sect"><header><h2>Recent</h2></header><div class="list">${hist.map(c => `<div class="item"><div class="grow"><b>${e(c.by === me.id ? 'You' : c.byName || 'Someone')}</b> · ${e(c.place || 'Checked in')}${c.note ? ' · ' + e(c.note) : ''}<div class="muted small">${ago(c.u)} · ${mapLink(c)}</div></div></div>`).join('')}</div></section>` : ''}`;
};

const prev = X.install;
X.install = ui => {
  prev(ui);
  Object.assign(ui.A, {
    'ci-place': el => { H.ui.ciNote = (document.querySelector('[data-ci-note]') || {}).value || ''; H.ui.ciPlace = H.ui.ciPlace === el.dataset.p ? '' : el.dataset.p; H.render(); },
    'checkin-here': async () => {
      const note = ((document.querySelector('[data-ci-note]') || {}).value || '').trim(), place = H.ui.ciPlace || '', me = H.me();
      H.ui.ciBusy = true; H.ui.ciNote = note; H.render();
      try {
        const pos = await X.locate(), ping = H.pendingPing();
        H.put('checkins', { lat: +pos.lat.toFixed(5), lon: +pos.lon.toFixed(5), acc: Math.round(pos.acc || 0), place, note, re: ping ? ping.id : '', by: me.id, byName: me.name });
        H.ui.ciNote = ''; H.ui.ciPlace = ''; ui.toast('Checked in');
      } catch (er) { alert(er.message); }
      H.ui.ciBusy = false; H.render();
    },
    'checkin-ping': el => { H.put('pings', { to: el.dataset.uid, toName: el.dataset.name, by: H.me().id, byName: H.me().name }); ui.toast(`Asked ${el.dataset.name} to check in`); H.render(); },
  });
};
})();
