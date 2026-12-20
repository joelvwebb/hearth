/* Hearth extras: birthdays and countdown cards, local weather, file attachments, recipes and meal planning.
   Loaded after views.js and before ui.js. ui.js calls H.X.install(...) to wire the actions and dialogs. */
(() => {
const e = H.esc, V = H.V, P = H.prefs, X = H.X = {};
const { head, btn, who, plural } = H.vh, ico = H.ico;
const pad = n => String(n).padStart(2, '0');
const multi = t => e(t).replace(/\n/g, '<br>');

/* ================= special days: birthdays and other occasions ================= */
const EMOJI = ['🎂', '🎉', '💍', '🎄', '🎃', '✈️', '🏖️', '🎓', '👶', '❤️', '⭐', '🕯️'];
H.EMOJI = EMOJI;
const daysBetween = (a, b) => Math.round((H.pd(b) - H.pd(a)) / 864e5);
/** The next time a yearly date falls on or after `from` (29 Feb becomes 28 Feb in other years). */
const nextYearly = (ds, from) => {
  const [y, m, d] = ds.split('-').map(Number), fy = +from.slice(0, 4);
  for (let yr = fy; yr <= fy + 1; yr++) {
    const dd = m === 2 && d === 29 && !(yr % 4 === 0 && (yr % 100 !== 0 || yr % 400 === 0)) ? 28 : d, c = `${yr}-${pad(m)}-${pad(dd)}`;
    if (c >= from) return { date: c, year: yr, born: y };
  }
};
/** Every upcoming special day, soonest first: member birthdays plus the household's own occasions. */
H.specials = (from = H.today()) => {
  const out = [];
  for (const m of H.list('members')) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(m.birthday || '')) continue;
    const n = nextYearly(m.birthday, from), age = n.year - n.born;
    out.push({ id: 'b:' + m.id, kind: 'birthday', title: `${m.name}'s birthday`, name: m.name, emoji: '🎂', date: n.date, days: daysBetween(from, n.date), color: m.color, age: age > 0 && age < 130 ? age : 0, mid: m.id });
  }
  for (const o of H.list('occasions')) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(o.date || '')) continue;
    let date = o.date, n;
    if (o.repeat === 'once') { if (date < from) continue; }
    else { n = nextYearly(o.date, from); date = n.date; }
    out.push({ id: 'o:' + o.id, kind: 'occasion', title: o.title, name: o.title, emoji: o.emoji || '🎉', date, days: daysBetween(from, date), color: '', years: n && o.repeat !== 'once' && n.year - n.born > 0 ? n.year - n.born : 0, oid: o.id, note: o.note || '' });
  }
  return out.sort((a, b) => a.days - b.days || a.title.localeCompare(b.title));
};
const when = d => d === 0 ? 'Today' : d === 1 ? 'Tomorrow' : `${d} days`;
const card = (s, big) => {
  const sub = s.kind === 'birthday' ? (s.age ? `turns ${s.age}` : '') : (s.years ? `${s.years}${['th', 'st', 'nd', 'rd'][(s.years % 100 > 10 && s.years % 100 < 14) ? 0 : Math.min(s.years % 10, 4) % 4] || 'th'} year` : '');
  const date = H.fmtDate(s.date, { weekday: 'short', month: 'short', day: 'numeric' });
  if (s.days === 0) return `<div class="cd today ${big ? 'big' : ''}" style="--c:${s.color || 'var(--accent)'}" data-act="cd-celebrate" role="button" tabindex="0"><span class="cde">${s.emoji}</span>
    <div class="cdt"><strong>${s.kind === 'birthday' ? `Happy birthday, ${e(s.name)}!` : e(s.title)}</strong><span>${[sub, 'today'].filter(Boolean).join(' · ')}</span></div>${balloons()}</div>`;
  return `<div class="cd ${big ? 'big' : ''}" style="--c:${s.color || 'var(--outline)'}"><span class="cde">${s.emoji}</span>
    <div class="cdn"><b>${s.days === 1 ? '1' : s.days}</b><i>${s.days === 1 ? 'day' : 'days'}</i></div>
    <div class="cdt"><strong>${e(s.title)}</strong><span>${[date, sub].filter(Boolean).join(' · ')}</span></div></div>`;
};
const balloons = () => '<div class="balloons" aria-hidden="true">' + ['🎈', '🎉', '🎈', '✨', '🎈', '🎊'].map((b, i) => `<i style="--i:${i}">${b}</i>`).join('') + '</div>';
/** A row of countdown cards for the Today screen. */
X.strip = (max = 4, horizon = 366) => {
  const l = H.specials().filter(s => s.days <= horizon).slice(0, max);
  return l.length ? `<div class="cds" aria-label="Coming up">${l.map(s => card(s)).join('')}</div>` : '';
};
X.card = card;
X.panel = () => {
  const l = H.specials(), can = H.allowed('occ-new');
  return `<section class="panel"><header><div><h2>Birthdays and special days</h2><p class="muted small">Birthdays come from each person's profile. Add anniversaries, trips and holidays here.</p></div>${can ? btn('occ-new', ico('plus') + 'Add', 'sm') : ''}</header>
    ${l.map(s => `<div class="item"><span style="font-size:1.4rem;width:34px;flex:none;text-align:center">${s.emoji}</span><div class="grow">${e(s.title)}<div class="muted small">${H.fmtDate(s.date, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}</div></div><span class="pill">${when(s.days)}</span>${s.oid && can ? btn('occ-edit', 'Edit', 'sm ghost', `data-id="${s.oid}"`) : ''}</div>`).join('') || '<p class="muted">Nothing yet. Add a birthday on a person, or a special day here.</p>'}</section>`;
};

/* ---------- celebration: confetti over everything, once per device per day, and again when a card is tapped ---------- */
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let confettiOn = false;
H.confetti = (ms = 6000) => {
  if (confettiOn || reduced() || !document.body) return; confettiOn = true;
  const cv = document.createElement('canvas'); cv.className = 'confetti'; cv.setAttribute('aria-hidden', 'true'); document.body.append(cv);
  const ctx = cv.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1);
  const fit = () => { cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; }; fit();
  const cols = ['#FF6B6B', '#F2B84B', '#3DDC97', '#5B9DFF', '#C58CFF', '#FF8A3D', '#FFFFFF'];
  const N = Math.min(220, Math.floor(innerWidth / 6)), ps = Array.from({ length: N }, () => ({ x: Math.random() * cv.width, y: -Math.random() * cv.height * .6, w: (6 + Math.random() * 8) * dpr, h: (8 + Math.random() * 10) * dpr, c: cols[Math.floor(Math.random() * cols.length)], vy: (2 + Math.random() * 3.5) * dpr, vx: (Math.random() - .5) * 2.4 * dpr, r: Math.random() * 6, vr: (Math.random() - .5) * .3, ph: Math.random() * 6 }));
  const t0 = performance.now(); let raf;
  const step = t => {
    const el = t - t0; ctx.clearRect(0, 0, cv.width, cv.height);
    for (const p of ps) {
      p.y += p.vy; p.x += p.vx + Math.sin(p.ph + el / 400) * .8 * dpr; p.r += p.vr;
      if (p.y > cv.height + 20 && el < ms - 2500) { p.y = -20; p.x = Math.random() * cv.width; }
      ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, (ms - el) / 1200)); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.scale(1, Math.cos(p.r * 2)); ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
    }
    if (el < ms) raf = requestAnimationFrame(step); else { cv.remove(); confettiOn = false; }
  };
  raf = requestAnimationFrame(step);
};
/** Called after each render: celebrate today's special days once per device per day (the TV repeats every few minutes). */
X.after = () => {
  if (H.weatherPlace() && !H.weather()) H.weatherRefresh();
  const l = H.specials().filter(s => s.days === 0); if (!l.length) return;
  const key = 'hearth.cele.' + H.today() + '.' + l.map(s => s.id).join(',');
  if (H.tv) { const last = +sessionStorage.getItem(key) || 0; if (Date.now() - last > 5 * 60e3) { sessionStorage.setItem(key, Date.now()); H.confetti(9000); } return; }
  if (!localStorage.getItem(key)) { localStorage.setItem(key, '1'); H.confetti(7000); }
};

/* ================= weather (Open-Meteo, no account; only the place's coordinates are sent) ================= */
const WX = {
  0: ['Clear', 'clear'], 1: ['Mostly clear', 'clear'], 2: ['Partly cloudy', 'cloud'], 3: ['Overcast', 'cloud'], 45: ['Fog', 'fog'], 48: ['Fog', 'fog'],
  51: ['Light drizzle', 'rain'], 53: ['Drizzle', 'rain'], 55: ['Heavy drizzle', 'rain'], 56: ['Freezing drizzle', 'rain'], 57: ['Freezing drizzle', 'rain'],
  61: ['Light rain', 'rain'], 63: ['Rain', 'rain'], 65: ['Heavy rain', 'rain'], 66: ['Freezing rain', 'rain'], 67: ['Freezing rain', 'rain'],
  71: ['Light snow', 'snow'], 73: ['Snow', 'snow'], 75: ['Heavy snow', 'snow'], 77: ['Snow grains', 'snow'],
  80: ['Showers', 'rain'], 81: ['Showers', 'rain'], 82: ['Heavy showers', 'rain'], 85: ['Snow showers', 'snow'], 86: ['Snow showers', 'snow'],
  95: ['Thunderstorm', 'storm'], 96: ['Thunderstorm, hail', 'storm'], 99: ['Thunderstorm, hail', 'storm']
};
const wxInfo = c => WX[c] || ['Weather', 'cloud'];
const CLOUD = '<path class="wc" d="M7 18h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7.2 8.6 4.7 4.7 0 0 0 7 18z"/>';
H.wxIcon = (code, day = true) => {
  const k = wxInfo(code)[1];
  const sun = '<g class="wsun"><circle cx="12" cy="12" r="4.2" fill="#FFC857" stroke="none"/><g stroke="#FFC857" stroke-width="1.8" stroke-linecap="round">' + [0, 45, 90, 135, 180, 225, 270, 315].map(a => `<path d="M12 3.2v2.2" transform="rotate(${a} 12 12)"/>`).join('') + '</g></g>';
  const moon = '<path class="wmoon" d="M16.5 14.5A6.5 6.5 0 0 1 9.5 6a6.5 6.5 0 1 0 7 8.5z" fill="#DCE3F5" stroke="none"/>';
  const cl = `<g class="wcl" fill="#C9CED8" stroke="none">${CLOUD}</g>`;
  const dark = '<g class="wcl" fill="#8D93A0" stroke="none">' + CLOUD + '</g>';
  let inner = '';
  if (k === 'clear') inner = day ? sun : moon;
  else if (k === 'cloud') inner = (code === 3 ? '' : (day ? '<g transform="translate(-3 -4) scale(.8)">' + sun + '</g>' : '<g transform="translate(-3 -4) scale(.8)">' + moon + '</g>')) + (code === 3 ? dark : cl);
  else if (k === 'fog') inner = cl + '<g stroke="#AAB0BC" stroke-width="1.8" stroke-linecap="round"><path class="wfog" d="M5 20h14M7 22.5h10"/></g>';
  else if (k === 'rain') inner = dark + '<g stroke="#5B9DFF" stroke-width="1.9" stroke-linecap="round">' + [8, 12, 16].map((x, i) => `<path class="wdrop" style="--i:${i}" d="M${x} 19.5l-1 2.5"/>`).join('') + '</g>';
  else if (k === 'snow') inner = dark + '<g fill="#F5F7FF" stroke="none">' + [8, 12, 16].map((x, i) => `<circle class="wflake" style="--i:${i}" cx="${x}" cy="20.5" r="1.1"/>`).join('') + '</g>';
  else if (k === 'storm') inner = dark + '<path class="wbolt" d="M12.5 15l-3 4.5h2.8l-1 3.5 4.2-5.5h-2.8z" fill="#FFC857" stroke="none"/>';
  return `<svg class="wxi" viewBox="0 0 24 24" fill="none" aria-hidden="true">${inner}</svg>`;
};
const WKEY = 'hearth.wx';
H.weatherPlace = () => { const s = H.get('settings', 'weather'); return s && s.lat != null ? s : null; };
const units = () => (H.weatherPlace() || {}).unit === 'c' ? { t: 'celsius', w: 'kmh', ws: 'km/h' } : { t: 'fahrenheit', w: 'mph', ws: 'mph' };
let wxBusy = false;
H.weather = () => { try { const j = JSON.parse(localStorage.getItem(WKEY) || 'null'); const pl = H.weatherPlace(); return j && pl && j.key === pl.lat + ',' + pl.lon + units().t ? j : null; } catch { return null; } };
H.weatherRefresh = async (force) => {
  const pl = H.weatherPlace(); if (!pl || wxBusy) return; const cur = H.weather();
  if (!force && cur && Date.now() - cur.at < 20 * 60e3) return;
  wxBusy = true; const u = units();
  try {
    const q = `latitude=${pl.lat}&longitude=${pl.lon}&current=temperature_2m,apparent_temperature,weather_code,is_day,wind_speed_10m,precipitation&hourly=temperature_2m,weather_code,precipitation_probability,is_day,wind_gusts_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset&temperature_unit=${u.t}&wind_speed_unit=${u.w}&timezone=auto&forecast_days=7`;
    const r = await fetch('https://api.open-meteo.com/v1/forecast?' + q); if (!r.ok) throw 0;
    const d = await r.json(); d.at = Date.now(); d.key = pl.lat + ',' + pl.lon + u.t; localStorage.setItem(WKEY, JSON.stringify(d));
    await alertsFetch(pl);
    if (!document.querySelector('dialog[open]')) H.render('remote');
  } catch {} wxBusy = false;
};
X.geocode = async name => {
  const r = await fetch('https://geocoding-api.open-meteo.com/v1/search?count=6&language=en&format=json&name=' + encodeURIComponent(name)); if (!r.ok) throw new Error('The place search is not available right now.');
  return ((await r.json()).results || []).map(x => ({ name: [x.name, x.admin1, x.country_code].filter(Boolean).join(', '), lat: +x.latitude.toFixed(3), lon: +x.longitude.toFixed(3) }));
};
const deg = n => Math.round(n) + '°';
const isNight = w => Date.now() < new Date(w.daily.sunrise[0]).getTime() || Date.now() > new Date(w.daily.sunset[0]).getTime();
const daylight = w => { const r = new Date(w.daily.sunrise[0]).getTime(), t = new Date(w.daily.sunset[0]).getTime(); return Math.round(Math.max(0, Math.min(1, (Date.now() - r) / (t - r || 1))) * 100); };
/* ---- Weather warnings: National Weather Service alerts (US places) plus heads-ups worked out from the forecast ---- */
const AKEY = 'hearth.wxa', RANK = { warn: 0, watch: 1, info: 2 };
async function alertsFetch(pl) {
  if (!/, US$/.test(pl.name)) { localStorage.removeItem(AKEY); return; }
  try {
    const r = await fetch(`https://api.weather.gov/alerts/active?point=${pl.lat},${pl.lon}`, { headers: { Accept: 'application/geo+json' } }); if (!r.ok) throw 0;
    const list = ((await r.json()).features || []).map(f => f.properties).map(p => ({ sev: /Warning|Emergency/.test(p.event) || /Extreme|Severe/.test(p.severity) ? 'warn' : /Watch|Advisory|Statement/.test(p.event) || p.severity === 'Moderate' ? 'watch' : 'info', title: p.event, detail: p.headline || '', until: p.ends || p.expires || '', src: 'National Weather Service' }));
    localStorage.setItem(AKEY, JSON.stringify({ key: pl.lat + ',' + pl.lon, at: Date.now(), list }));
  } catch {}
}
const nwsAlerts = () => { try { const j = JSON.parse(localStorage.getItem(AKEY) || 'null'), pl = H.weatherPlace(); return j && pl && j.key === pl.lat + ',' + pl.lon && Date.now() - j.at < 3 * 3600e3 ? j.list : []; } catch { return []; } };
const derivedAlerts = () => {
  const w = H.weather(); if (!w) return []; const f = units().t === 'fahrenheit', hr = w.hourly, idx = hr.time.findIndex(t => new Date(t) >= Date.now() - 36e5); if (idx < 0) return [];
  const end = Math.min(hr.time.length, idx + 24), codes = new Set(); let tmin = 1e9, tmax = -1e9, gust = 0;
  for (let i = idx; i < end; i++) { codes.add(hr.weather_code[i]); tmin = Math.min(tmin, hr.temperature_2m[i]); tmax = Math.max(tmax, hr.temperature_2m[i]); gust = Math.max(gust, (hr.wind_gusts_10m || [])[i] || 0); }
  const has = (...c) => c.some(x => codes.has(x)), out = [], add = (sev, title, detail) => out.push({ sev, title, detail, until: '', src: 'Forecast' });
  if (has(95, 96, 99)) add('warn', 'Thunderstorms expected', 'Storms are in the forecast for the next 24 hours.');
  if (has(56, 57, 66, 67)) add('warn', 'Freezing rain expected', 'Roads and walkways may ice over.');
  if (has(75, 86)) add('watch', 'Heavy snow expected', 'Allow extra time to get around.'); else if (has(71, 73, 77, 85)) add('info', 'Snow expected', 'Snow is in the forecast for the next 24 hours.');
  if (has(65, 82)) add('watch', 'Heavy rain expected', 'Watch for standing water.');
  if (tmin <= (f ? 10 : -12)) add('watch', 'Dangerously cold', `Down to ${deg(tmin)} in the next 24 hours.`);
  if (tmax >= (f ? 95 : 35)) add('watch', 'Extreme heat', `Up to ${deg(tmax)} in the next 24 hours.`);
  if (gust >= (f ? 45 : 72)) add('watch', 'Strong wind gusts', `Gusts up to ${Math.round(gust)} ${units().ws}.`);
  return out;
};
X.alerts = () => nwsAlerts().concat(derivedAlerts().filter(d => !nwsAlerts().some(n => n.sev !== 'info'))).sort((a, b) => RANK[a.sev] - RANK[b.sev]);
const untilTxt = iso => { const d = new Date(iso); if (!iso || isNaN(d)) return ''; return 'until ' + H.fmtDate(H.ymd(d), { weekday: 'short' }) + ' ' + H.t12(d.getHours() * 60 + d.getMinutes()); };
/** A bar that is hard to miss: red for warnings, amber for watches and advisories, blue for notices. */
X.alertBar = tv => {
  const list = X.alerts().filter(a => a.sev !== 'info' || tv); if (!list.length) return '';
  const top = list[0], one = a => `<span class="wxa-t"><b>${e(a.title)}</b>${untilTxt(a.until) ? ` <em>${untilTxt(a.until)}</em>` : ''}</span>`;
  return `<div class="wxal ${top.sev}${tv ? ' tv' : ''}" role="alert"><span class="wxa-i" aria-hidden="true">${top.sev === 'warn' ? '⚠️' : top.sev === 'watch' ? '⚠' : 'ℹ️'}</span><div class="wxa-b">${list.slice(0, tv ? 3 : 2).map(one).join('')}${list.length > (tv ? 3 : 2) ? `<span class="wxa-t"><em>+${list.length - (tv ? 3 : 2)} more</em></span>` : ''}</div>${tv ? '' : `<span class="wxa-d">${e(top.detail || '')}</span>`}</div>`;
};
X.alertLevel = () => (X.alerts()[0] || {}).sev || '';
const sun = iso => { const d = new Date(iso); return isNaN(d) ? '' : H.t12(d.getHours() * 60 + d.getMinutes()); };
/** Current conditions as a compact block; `rich` adds the next hours and a short forecast. */
X.weatherBlock = (rich) => {
  const w = H.weather(), pl = H.weatherPlace(); if (!pl) return rich === 'tv' ? '<span class="muted" style="font-size:2.2vh">Add a town in Household &rsaquo; Weather to show the weather here</span>' : '';
  if (!w) return `<div class="wxb"><span class="muted small">Loading the weather for ${e(pl.name)}…</span></div>`;
  const c = w.current, day = !!c.is_day, [label, kind] = wxInfo(c.weather_code), hi = w.daily.temperature_2m_max[0], lo = w.daily.temperature_2m_min[0], rain = w.daily.precipitation_probability_max[0];
  let more = '';
  if (rich) {
    const inApp = !!window.HearthNative;
    const now = new Date(), idx = w.hourly.time.findIndex(t => new Date(t) >= new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours()));
    const hrs = idx < 0 ? [] : (rich === 'tv' ? [1, 2, 3, 4, 5, 6, 7, 8] : inApp ? Array.from({ length: 48 }, (_, k) => k + 1) : [1, 2, 3, 4, 5, 6]).map(i => idx + i * (rich === 'tv' ? 2 : 1)).filter(i => i < w.hourly.time.length);
    more = `<div class="wxh">${hrs.map(i => `<div><span>${new Date(w.hourly.time[i]).getHours() === 0 && inApp ? H.fmtDate(w.hourly.time[i].slice(0, 10), { weekday: 'short' }) : H.t12(new Date(w.hourly.time[i]).getHours() * 60).replace(':00', '')}</span>${H.wxIcon(w.hourly.weather_code[i], !!w.hourly.is_day[i])}<b>${deg(w.hourly.temperature_2m[i])}</b>${w.hourly.precipitation_probability[i] >= 30 ? `<i>${w.hourly.precipitation_probability[i]}%</i>` : ''}</div>`).join('')}</div>`;
  }
  return `<div class="wxb" data-wx="${kind}"${rich === 'tv' || window.HearthNative ? '' : ' data-act="wx-open" role="link" title="Open the forecast source (Open-Meteo)" style="cursor:pointer"'}>${H.wxIcon(c.weather_code, day)}<div class="wxt"><b>${deg(c.temperature_2m)}</b><span>${e(label)}</span></div>
    <div class="wxs"><span>${deg(hi)} / ${deg(lo)}</span><span>${rain}% rain</span></div>${more}${rich ? `<div class="wxx"><span>Chance of rain <b>${rain}%</b></span><span>Feels like <b>${deg(c.apparent_temperature)}</b></span><span>Sunrise <b>${sun(w.daily.sunrise[0])}</b></span><span class="wxbar${isNight(w) ? ' night' : ''}" style="--p:${daylight(w)}%" aria-hidden="true"><i></i></span><span>Sunset <b>${sun(w.daily.sunset[0])}</b></span></div>` : ''}${rich === true ? X.forecast() : ''}</div>`;
};
/** One line for the Android home-screen widget. */
X.weatherLine = () => { const w = H.weather(); if (!w) return ''; const c = w.current, rain = w.daily.precipitation_probability_max[0];
  return `${deg(c.temperature_2m)} ${wxInfo(c.weather_code)[0]} · H ${deg(w.daily.temperature_2m_max[0])} L ${deg(w.daily.temperature_2m_min[0])} · ${rain}% rain · ↑${sun(w.daily.sunrise[0])} ↓${sun(w.daily.sunset[0])}`; };
X.weatherDetail = () => { const w = H.weather(); if (!w) return ''; return `<div class="wxx"><span>Chance of rain <b>${w.daily.precipitation_probability_max[0]}%</b></span><span>Sunrise <b>${sun(w.daily.sunrise[0])}</b></span><span>Sunset <b>${sun(w.daily.sunset[0])}</b></span></div>`; };
const EMO = { clear: d => d ? '☀️' : '🌙', cloud: d => d ? '⛅' : '☁️', fog: () => '🌫️', rain: () => '🌧️', snow: () => '🌨️', storm: () => '⛈️' };
const emo = (code, day = true) => EMO[wxInfo(code)[1]](day);
X.weatherUrl = () => { const pl = H.weatherPlace(); return pl ? `https://open-meteo.com/en/docs#latitude=${pl.lat}&longitude=${pl.lon}&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset&timezone=auto` : ''; };
/** Everything the dedicated Android weather widget draws. */
X.weatherSnap = () => { const w = H.weather(), pl = H.weatherPlace(); if (!w || !pl) return null; const c = w.current, d = w.daily;
  return { place: pl.name.split(',')[0], temp: deg(c.temperature_2m), cond: wxInfo(c.weather_code)[0], emoji: emo(c.weather_code, !!c.is_day), feels: deg(c.apparent_temperature), hi: deg(d.temperature_2m_max[0]), lo: deg(d.temperature_2m_min[0]), rain: d.precipitation_probability_max[0] || 0, sunrise: sun(d.sunrise[0]), sunset: sun(d.sunset[0]), url: X.weatherUrl(), at: w.at, alerts: X.alerts().filter(x => x.sev !== 'info').map(x => x.title), kind: wxInfo(c.weather_code)[1], day: !!c.is_day, sr: new Date(d.sunrise[0]).getTime(), ss: new Date(d.sunset[0]).getTime(),
    hours: (() => { const h = w.hourly, i0 = Math.max(0, h.time.findIndex(t => new Date(t) >= Date.now() - 36e5)); return h.time.slice(i0, i0 + 12).map((t, k) => ({ ts: new Date(t).getTime(), emoji: emo(h.weather_code[i0 + k], !!h.is_day[i0 + k]), t: deg(h.temperature_2m[i0 + k]), r: h.precipitation_probability[i0 + k] || 0 })); })(),
    days: d.time.slice(0, 5).map((t, i) => ({ d: i === 0 ? 'Today' : H.fmtDate(t, { weekday: 'short' }), emoji: emo(d.weather_code[i], true), hi: deg(d.temperature_2m_max[i]), lo: deg(d.temperature_2m_min[i]), rain: d.precipitation_probability_max[i] || 0 })) }; };
X.weatherKind = () => { const w = H.weather(); if (!w) return ''; return wxInfo(w.current.weather_code)[1] + (w.current.is_day ? ' day' : ' night'); };
X.forecast = () => {
  const w = H.weather(); if (!w) return '';
  return `<div class="wxd">${w.daily.time.slice(0, 5).map((d, i) => `<div><span>${i === 0 ? 'Today' : H.fmtDate(d, { weekday: 'short' })}</span>${H.wxIcon(w.daily.weather_code[i], true)}<b data-lo="${deg(w.daily.temperature_2m_min[i])}">${deg(w.daily.temperature_2m_max[i])}</b><i>${deg(w.daily.temperature_2m_min[i])}</i><em>${w.daily.precipitation_probability_max[i] || 0}%</em></div>`).join('')}</div>`;
};
X.weatherPanel = () => {
  const pl = H.weatherPlace(), can = H.allowed('weather-set');
  return `<section class="panel"><header><div><h2>Local weather</h2><p class="muted small">Shown on Today and the TV. Only the place's coordinates are sent to Open-Meteo, a free weather service.</p></div>${can ? btn('weather-set', pl ? 'Change' : 'Set location', 'sm') : ''}</header>
    ${pl ? `<p><strong>${e(pl.name)}</strong> <span class="muted small">· ${pl.unit === 'c' ? 'Celsius' : 'Fahrenheit'}</span></p><div style="margin-top:10px">${X.weatherBlock(true) || ''}</div>` : '<p class="muted">No location yet. Add your town to see the weather on every screen.</p>'}</section>`;
};

/* ================= attachments ================= */
const toB64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = no; r.readAsDataURL(blob); });
X.jpeg = async (file, max, q) => {   // throws when the browser cannot read the picture (HEIC on most desktops)
  const bmp = await createImageBitmap(file), k = Math.min(1, max / Math.max(bmp.width, bmp.height)), cv = document.createElement('canvas');
  cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k); cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
  const blob = await new Promise(ok => cv.toBlob(ok, 'image/jpeg', q)); if (!blob) throw new Error('unreadable');
  return blob;
};
const shrink = async file => {
  if (!/^image\/(png|jpe?g|webp|heic|heif|bmp)/.test(file.type)) return { blob: file, type: file.type, name: file.name };
  try {
    const blob = await X.jpeg(file, 1600, .82);
    return { blob, type: 'image/jpeg', name: file.name.replace(/\.[^.]+$/, '') + '.jpg' };
  } catch { return { blob: file, type: file.type, name: file.name }; }
};
H.filesOf = id => H.list('files').filter(f => f.on === id);
X.canFiles = () => !!(H.cfg.token && H.cfg.code) && H.role() !== 'viewer';
X.send = async (blob, type, name, on) => {
  if (!H.cfg.token || !H.cfg.code) throw new Error('Attachments are stored on your Hearth server. Sign in under Household first.');
  if (blob.size > 6e6) throw new Error('That file is over 6 MB. Choose a smaller one.');
  const j = await H.post(`/api/h/${H.cfg.code}/file`, { name, type, data: await toB64(blob) });
  return H.put('files', { id: j.id, name: j.name, type: j.type, size: j.size, on, by: H.me().id });
};
X.upload = async (file, on) => { const s = await shrink(file); return X.send(s.blob, s.type, s.name, on); };
X.b64 = toB64;
const urls = new Map();
H.fileUrl = async id => {
  if (urls.has(id)) return urls.get(id);
  const r = await fetch(H.serverUrl() + `/api/h/${H.cfg.code}/file/${id}`, { headers: { Authorization: 'Bearer ' + H.cfg.token } });
  if (!r.ok) throw new Error('That file is no longer on the server.');
  const u = URL.createObjectURL(await r.blob()); urls.set(id, u); return u;
};
X.hydrate = root => (root || document).querySelectorAll('img[data-fid]:not([data-ok])').forEach(img => {
  img.dataset.ok = '1'; H.fileUrl(img.dataset.fid).then(u => { img.src = u; }, () => { img.alt = 'Missing'; });
});
const isImg = f => /^image\//.test(f.type);
const fileIcon = f => /pdf/.test(f.type) ? '📄' : '📎';
const kb = n => n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' KB';
/** The small list of attachments: used read-only on rows and editable in dialogs. */
X.fileList = (on, edit) => {
  const l = H.filesOf(on); if (!l.length) return '';
  return `<div class="atts">${l.map(f => `<div class="att" data-fid="${f.id}">${isImg(f) ? `<button type="button" class="attb" data-act="file-open" data-id="${f.id}" aria-label="Open ${e(f.name)}"><img data-fid="${f.id}" alt="${e(f.name)}"></button>`
    : `<button type="button" class="attb file" data-act="file-open" data-id="${f.id}"><span>${fileIcon(f)}</span><b>${e(f.name)}</b><i>${kb(f.size)}</i></button>`}${edit ? `<button type="button" class="attx" data-frm="${f.id}" aria-label="Remove ${e(f.name)}">×</button>` : ''}</div>`).join('')}</div>`;
};
X.filesField = on => `<div class="f" data-files="${on}"><span>Photos and files</span><div data-flist></div><div class="tools" style="margin-top:6px"><label class="btn sm" tabindex="0">${ico('plus')}Add<input type="file" multiple hidden data-fin accept="image/*,application/pdf,.doc,.docx,.xls,.xlsx,.txt"></label><label class="btn sm ghost" data-cam hidden>Take photo<input type="file" accept="image/*" capture="environment" hidden data-fin></label></div><p class="small muted" data-fmsg hidden></p></div>`;
/** Wire the attachment field in a dialog. `id` is the record's id, or '' for a new record (files are linked when it is saved). */
X.wireFiles = (d, id) => {
  const box = d.querySelector('[data-files]'); if (!box) return;
  const owner = id || 'tmp-' + H.uid(); d._owner = owner; d._saved = !!id;
  const msg = (t, bad) => { const p = box.querySelector('[data-fmsg]'); p.textContent = t; p.hidden = !t; p.classList.toggle('bad', !!bad); };
  const draw = () => { box.querySelector('[data-flist]').innerHTML = X.fileList(owner, true); X.hydrate(box); };
  if (!X.canFiles()) { box.querySelector('.tools').hidden = true; if (!H.filesOf(owner).length) { box.hidden = true; return; } }
  if (matchMedia('(pointer:coarse)').matches) box.querySelector('[data-cam]').hidden = false;
  draw();
  box.addEventListener('change', async ev => {
    const inp = ev.target.closest('[data-fin]'); if (!inp) return; const fs = [...inp.files]; inp.value = '';
    for (const f of fs) { msg('Uploading ' + f.name + '…'); try { await X.upload(f, owner); msg(''); draw(); } catch (er) { msg(er.message, true); } }
  });
  box.addEventListener('click', ev => {
    const x = ev.target.closest('[data-frm]'); if (!x) return; ev.stopPropagation();
    if (!confirm('Remove this attachment?')) return; X.remove(x.dataset.frm); draw();
  });
  d.addEventListener('close', () => { if (!d._saved) H.filesOf(owner).forEach(f => X.remove(f.id)); });
};
/** After a record is saved, point its new attachments at it. Dialogs call this from onSave with the saved record. */
X.adopt = (d, rec) => { if (!d || !d._owner || !rec) return rec; d._saved = true; if (d._owner !== rec.id) H.filesOf(d._owner).forEach(f => H.put('files', Object.assign({}, f, { on: rec.id }))); return rec; };
X.remove = id => {
  const f = H.get('files', id); H.del('files', id);
  if (H.cfg.token && H.cfg.code) H.post(`/api/h/${H.cfg.code}/file/${id}`, { delete: 1 }).catch(() => {});
  urls.delete(id); return f;
};
X.open = async id => {
  const f = H.get('files', id); if (!f) return;
  try {
    const u = await H.fileUrl(id);
    if (isImg(f)) return X.lightbox(f, u);
    if (window.HearthNative && HearthNative.saveFile) return X.saveNative(f, u);
    const a = document.createElement('a'); a.href = u; a.download = f.name; if (/pdf/.test(f.type)) a.target = '_blank'; document.body.append(a); a.click(); a.remove();
  } catch (er) { alert(er.message); }
};
// The Android WebView cannot download blob links, so hand the bytes to the app, which saves them to Downloads and opens them.
X.saveNative = async (f, u) => HearthNative.saveFile(f.name, f.type || 'application/octet-stream', await toB64(await (await fetch(u)).blob()));
X.lightbox = (f, u) => {
  const d = document.createElement('dialog'); d.className = 'lightbox';
  d.innerHTML = `<img src="${u}" alt="${e(f.name)}"><div class="lbb"><span>${e(f.name)}</span><a class="btn sm" href="${u}" download="${e(f.name)}" data-save>Save</a><button class="btn sm primary" data-close>Close</button></div>`;
  d.addEventListener('click', ev => { if (window.HearthNative && HearthNative.saveFile && ev.target.closest('[data-save]')) { ev.preventDefault(); X.saveNative(f, u); return; } if (ev.target === d || ev.target.closest('[data-close]')) d.close(); }); d.addEventListener('close', () => d.remove());
  document.getElementById('dialogs').append(d); d.showModal();
};

/* ================= recipes and meal plans ================= */
const SLOTS = [['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['dinner', 'Dinner']];
const slotOf = m => m.slot || 'dinner';
H.mealOn = (date, slot = 'dinner') => H.list('meals').find(m => m.date === date && slotOf(m) === slot);
H.mealText = m => { if (!m) return ''; const r = m.recipeId && H.get('recipes', m.recipeId); return r ? r.title : (m.text || ''); };
const weekStart = off => { const d = H.pd(H.today()); d.setDate(d.getDate() - d.getDay() + (off || 0) * 7); return H.ymd(d); };
const ingredients = r => String(r.ingredients || '').split('\n').map(l => l.replace(/^\s*(?:[-•*]|\d+[.)])\s+/, '').trim()).filter(Boolean);
X.ingredients = ingredients;
V.meals = () => {
  const off = H.ui.mealWeek || 0, ws = weekStart(off), days = Array.from({ length: 7 }, (_, i) => H.addDaysS(ws, i)), t = H.today();
  const can = H.allowed('meal-edit'), q = (H.ui.recipeQ || '').toLowerCase();
  const recipes = H.list('recipes').filter(r => !q || (r.title + ' ' + r.ingredients).toLowerCase().includes(q)).sort((a, b) => a.title.localeCompare(b.title));
  const cell = (d, [k, l]) => { const m = H.mealOn(d, k), txt = H.mealText(m), rec = m && m.recipeId && H.get('recipes', m.recipeId);
    return `<button class="mcell ${txt ? '' : 'empty'}" ${can ? '' : 'disabled'} data-act="meal-edit" data-date="${d}" data-slot="${k}" aria-label="${l} on ${H.fmtDate(d)}">${txt ? `${rec ? '<span aria-hidden="true">🍽</span> ' : ''}${e(txt)}` : (can ? '+' : '')}</button>`; };
  const nav = `<div class="tools">${btn('meal-prev', ico('left'), 'icon', 'aria-label="Previous week"')}<strong style="min-width:170px;text-align:center">${H.fmtDate(days[0], { month: 'short', day: 'numeric' })} – ${H.fmtDate(days[6], { month: 'short', day: 'numeric' })}</strong>${btn('meal-next', ico('right'), 'icon', 'aria-label="Next week"')}${off ? btn('meal-today', 'This week', 'sm ghost') : ''}</div>`;
  return head('Meals', 'Plan the week, keep your recipes, and send ingredients to the grocery list.', nav + (can ? btn('recipe-new', ico('plus') + 'Recipe', 'primary') : '')) +
    `<div class="grid g2"><section class="panel"><header><h2>Meal plan</h2>${btn('meal-grocery', 'Add week’s ingredients to groceries', 'sm ghost', `data-ws="${ws}"`)}</header>
      <div class="mplan"><div></div>${SLOTS.map(([, l]) => `<div class="mh">${l}</div>`).join('')}${days.map(d => `<div class="md ${d === t ? 'today' : ''}"><strong>${H.fmtDate(d, { weekday: 'short' })}</strong> <span class="small muted">${H.pd(d).getDate()}</span></div>${SLOTS.map(s => cell(d, s)).join('')}`).join('')}</div></section>
    <section class="panel"><header><h2>Recipes</h2><input type="search" data-change="recipe-find" placeholder="Search recipes" value="${e(H.ui.recipeQ || '')}" aria-label="Search recipes" style="max-width:190px"></header>
      ${recipes.map(r => { const ph = H.filesOf(r.id).find(isImg); return `<div class="item rcp"><button class="rthumb" data-act="recipe-open" data-id="${r.id}" aria-label="Open ${e(r.title)}">${ph ? `<img data-fid="${ph.id}" alt="">` : '<span>🍲</span>'}</button><div class="grow"><button class="btn ghost" style="min-height:0;padding:0;font-weight:600;text-align:left;white-space:normal" data-act="recipe-open" data-id="${r.id}">${e(r.title)}</button><div class="muted small">${[r.minutes ? r.minutes + ' min' : '', r.servings ? 'serves ' + r.servings : '', plural(ingredients(r).length, 'ingredient')].filter(Boolean).join(' · ')}</div></div></div>`; }).join('') || `<p class="muted">${q ? 'No recipes match.' : 'No recipes yet. Add the ones your family loves, with photos.'}</p>`}</section></div>`;
};
const planDialog = (date, slot, preset = {}) => {
  const { modal, field, opts } = X.ui; const m = H.mealOn(date, slot) || { date, slot, text: '', recipeId: '' }, recs = H.list('recipes').sort((a, b) => a.title.localeCompare(b.title));
  modal({ title: `${(SLOTS.find(s => s[0] === slot) || [, 'Meal'])[1]} · ${H.fmtDate(date, { weekday: 'long', month: 'short', day: 'numeric' })}`,
    body: `${field('Recipe', `<select name="recipeId"><option value="">None, write it in</option>${opts(recs.map(r => [r.id, r.title]), preset.recipeId || m.recipeId)}</select>`)}${field('Or what is planned', `<input type="text" name="text" value="${e(m.text || '')}" placeholder="Leftovers, pizza night…">`)}`,
    buttons: m.id ? [{ label: 'Clear', cls: 'danger ghost', fn: () => H.del('meals', m.id) }] : [],
    onSave: fd => { const rid = fd.get('recipeId'), tx = fd.get('text').trim(); if (!rid && !tx) { if (m.id) H.del('meals', m.id); return; } H.put('meals', Object.assign({}, m, { date, slot, recipeId: rid, text: rid ? '' : tx })); } });
};
const onList = () => new Set(H.list('groceries').filter(g => !g.done).map(g => g.name.toLowerCase()));
const addToGroceries = (r, quiet, only) => {
  const have = onList(); let n = 0;
  for (const name of (only || ingredients(r))) if (!have.has(name.toLowerCase())) { H.put('groceries', { name, aisle: 'Other', qty: 1, price: '', done: false, fromRecipe: r.id }); have.add(name.toLowerCase()); n++; }
  if (!quiet) X.ui.toast(n ? `Added ${plural(n, 'ingredient')} to Groceries` : 'Those ingredients are already on the list'); return n;
};
const recipeDialog = r => {
  const { modal, field } = X.ui; r = r || { title: '', servings: '', minutes: '', ingredients: '', steps: '', note: '' }; const edit = !!r.id;
  const d = modal({ title: edit ? 'Edit recipe' : 'New recipe', body: `${field('Name', `<input type="text" name="title" value="${e(r.title)}" required placeholder="Sheet-pan chicken">`)}<div class="row">${field('Serves', `<input type="number" name="servings" min="1" value="${e(r.servings)}">`)}${field('Minutes', `<input type="number" name="minutes" min="1" value="${e(r.minutes)}">`)}</div>
      ${field('Ingredients, one per line', `<textarea name="ingredients" rows="6" placeholder="2 lb chicken thighs&#10;1 lemon">${e(r.ingredients)}</textarea>`)}${field('Steps', `<textarea name="steps" rows="6">${e(r.steps)}</textarea>`)}${field('Notes or source', `<input type="text" name="note" value="${e(r.note || '')}" placeholder="Grandma's, or a web address">`)}${X.filesField(r.id || '')}`,
    buttons: edit ? [{ label: 'Delete', cls: 'danger ghost', fn: () => { if (!confirm('Delete this recipe?')) return false; H.filesOf(r.id).forEach(f => X.remove(f.id)); H.del('recipes', r.id); } }] : [],
    onSave: (fd, dd) => X.adopt(dd, H.put('recipes', Object.assign({}, r, { title: fd.get('title').trim(), servings: fd.get('servings'), minutes: fd.get('minutes'), ingredients: fd.get('ingredients'), steps: fd.get('steps'), note: fd.get('note') }))) });
  X.wireFiles(d, r.id || '');
};
const recipeView = r => {
  const { modal } = X.ui, can = H.allowed('recipe-edit'), can2 = H.allowed('groceries-add'), ing = ingredients(r), have = onList();
  const d = modal({ title: e(r.title), sub: [r.minutes ? r.minutes + ' min' : '', r.servings ? 'serves ' + r.servings : ''].filter(Boolean).join(' · '), noSave: true,
    body: `${X.fileList(r.id, false)}<div class="row" style="align-items:center;margin-top:12px"><h3 class="grow">Ingredients</h3>${can2 ? '<button type="button" class="btn sm ghost" data-ingall>Select all / none</button>' : ''}</div>
      <div class="ingl">${ing.map((i, k) => { const on = have.has(i.toLowerCase()); return `<label class="item ing2"><input type="checkbox" class="check" data-ing="${k}" ${can2 && !on ? 'checked' : ''} ${can2 ? '' : 'disabled'}><span class="grow">${e(i)}</span>${on ? '<span class="pill">On the list</span>' : ''}</label>`; }).join('') || '<p class="muted">None listed</p>'}</div>${r.steps ? `<h3 style="margin-top:12px">Steps</h3><p>${multi(r.steps)}</p>` : ''}${r.note ? `<p class="muted small" style="margin-top:12px">${/^https?:\/\//.test(r.note) ? `<a href="${e(r.note)}" target="_blank" rel="noopener">${e(r.note)}</a>` : multi(r.note)}</p>` : ''}`,
    buttons: [...(can2 ? [{ label: 'Add selected to groceries', cls: 'primary', fn: dd => {
      const picks = [...dd.querySelectorAll('[data-ing]:checked')].map(c => ing[+c.dataset.ing]);
      if (!picks.length) { X.ui.toast('Tick the ingredients you need first'); return false; }
      const before = onList(), n = addToGroceries(r, true, picks); X.ui.toast(n ? `Added ${plural(n, 'ingredient')} to Groceries` : 'Those are already on the list');
      dd.querySelectorAll('[data-ing]:checked').forEach(c => { c.checked = false; if (!before.has(ing[+c.dataset.ing].toLowerCase())) c.closest('label').insertAdjacentHTML('beforeend', '<span class="pill">Added</span>'); }); return false; } }] : []), ...(can ? [{ label: 'Plan it', fn: () => { setTimeout(() => planDialog(H.today(), 'dinner', { recipeId: r.id }), 0); } }, { label: 'Edit', fn: () => { setTimeout(() => recipeDialog(r), 0); } }] : [])] });
  X.hydrate(d);
  d.querySelector('[data-ingall]')?.addEventListener('click', () => { const l = [...d.querySelectorAll('[data-ing]:not(:disabled)')], all = l.every(c => c.checked); l.forEach(c => { c.checked = !all; }); });
};

/* ================= wiring (called by ui.js) ================= */
X.install = ui => {
  X.ui = ui; const { A, C, F, modal, field, opts } = ui;
  Object.assign(A, {
    'wx-open': () => { const u = X.weatherUrl(); if (u) window.open(u, '_blank', 'noopener'); },
    'meal-prev': () => { H.ui.mealWeek = (H.ui.mealWeek || 0) - 1; H.render(); }, 'meal-next': () => { H.ui.mealWeek = (H.ui.mealWeek || 0) + 1; H.render(); }, 'meal-today': () => { H.ui.mealWeek = 0; H.render(); },
    'meal-edit': el => planDialog(el.dataset.date, el.dataset.slot),
    'meal-grocery': el => { const ds = Array.from({ length: 7 }, (_, i) => H.addDaysS(el.dataset.ws, i)); let n = 0; const seen = new Set();
      for (const m of H.list('meals').filter(x => ds.includes(x.date) && x.recipeId)) { const r = H.get('recipes', m.recipeId); if (r && !seen.has(r.id)) { seen.add(r.id); n += addToGroceries(r, true); } }
      ui.toast(seen.size ? (n ? `Added ${plural(n, 'ingredient')} from ${plural(seen.size, 'recipe')}` : 'Everything is already on the list') : 'No recipes are planned this week'); },
    'recipe-new': () => recipeDialog(), 'recipe-edit': el => recipeDialog(H.get('recipes', el.dataset.id)), 'recipe-open': el => { const r = H.get('recipes', el.dataset.id); if (r) recipeView(r); },
    'file-open': el => X.open(el.dataset.id),
    'cd-celebrate': () => H.confetti(5000),
    'occ-new': () => occasionDialog(), 'occ-edit': el => occasionDialog(H.get('occasions', el.dataset.id)),
    'weather-set': () => weatherDialog(),
    'groceries-add': () => {},
  });
  C['recipe-find'] = el => { H.ui.recipeQ = el.value; H.render(); const i = document.querySelector('[data-change=recipe-find]'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } };
  document.addEventListener('keydown', ev => { if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches('.cd.today[role=button]')) { ev.preventDefault(); H.confetti(5000); } });
};
const occasionDialog = o => {
  const { modal, field, opts } = X.ui; o = o || { title: '', date: H.today(), repeat: 'yearly', emoji: '🎉', note: '' }; const edit = !!o.id;
  modal({ title: edit ? 'Edit special day' : 'Add a special day', body: `${field('What', `<input type="text" name="title" value="${e(o.title)}" required placeholder="Anniversary, Beach trip, Opening day">`)}<div class="row">${field('Date', `<input type="date" name="date" value="${o.date}" required>`)}${field('Repeats', `<select name="repeat">${opts([['yearly', 'Every year'], ['once', 'Just once']], o.repeat)}</select>`)}</div>
      <div><div class="muted small" style="font-weight:600;margin-bottom:6px">Picture</div><input type="hidden" name="emoji" value="${o.emoji}"><div class="chips">${EMOJI.map(x => `<button type="button" class="chip plain" style="font-size:1.3rem;min-width:46px" data-pick="emoji" data-v="${x}" aria-pressed="${x === o.emoji}">${x}</button>`).join('')}</div></div>${field('Note', `<input type="text" name="note" value="${e(o.note || '')}">`)}`,
    buttons: edit ? [{ label: 'Delete', cls: 'danger ghost', fn: () => { if (!confirm('Delete this special day?')) return false; H.del('occasions', o.id); } }] : [],
    onSave: fd => H.put('occasions', Object.assign({}, o, { title: fd.get('title').trim(), date: fd.get('date'), repeat: fd.get('repeat'), emoji: fd.get('emoji'), note: fd.get('note') })) });
};
const weatherDialog = () => {
  const { modal, field, opts } = X.ui, cur = H.get('settings', 'weather') || { id: 'weather', unit: 'f' };
  const d = modal({ title: 'Local weather', body: `<div class="row" style="align-items:end">${field('Town or city', `<input type="text" name="q" value="${e(cur.name || '')}" placeholder="Springfield" autocomplete="off">`)}<div style="flex:0 0 auto"><button type="button" class="btn" data-wfind>Search</button></div></div>
      <div data-wres class="stack" style="margin:8px 0"></div><input type="hidden" name="name" value="${e(cur.name || '')}"><input type="hidden" name="lat" value="${cur.lat ?? ''}"><input type="hidden" name="lon" value="${cur.lon ?? ''}">${field('Temperature', `<select name="unit">${opts([['f', 'Fahrenheit (°F)'], ['c', 'Celsius (°C)']], cur.unit || 'f')}</select>`)}<p class="muted small">Searching sends the name you type to Open-Meteo. The forecast request sends only the place's coordinates.</p>`,
    buttons: cur.lat != null ? [{ label: 'Remove', cls: 'danger ghost', fn: () => { H.del('settings', 'weather'); localStorage.removeItem(WKEY); } }] : [],
    onSave: (fd, dd) => { if (fd.get('lat') === '') { dd.err('Search for your town and choose it from the list.'); return false; } H.put('settings', { id: 'weather', name: fd.get('name'), lat: +fd.get('lat'), lon: +fd.get('lon'), unit: fd.get('unit') }); localStorage.removeItem(WKEY); setTimeout(() => H.weatherRefresh(true), 50); } });
  const find = async () => {
    const q = d.querySelector('[name=q]').value.trim(), box = d.querySelector('[data-wres]'); if (!q) return; box.innerHTML = '<span class="muted small">Searching…</span>';
    try { const l = await X.geocode(q); box.innerHTML = l.length ? l.map((p, i) => `<button type="button" class="btn" data-wpick="${i}" style="justify-content:flex-start">${e(p.name)}</button>`).join('') : '<span class="muted small">No matches. Try the nearest larger town.</span>';
      box.onclick = ev => { const b = ev.target.closest('[data-wpick]'); if (!b) return; const p = l[+b.dataset.wpick]; d.querySelector('[name=name]').value = p.name; d.querySelector('[name=lat]').value = p.lat; d.querySelector('[name=lon]').value = p.lon; box.innerHTML = `<span class="small"><strong>${e(p.name)}</strong> selected</span>`; };
    } catch (er) { box.innerHTML = `<span class="bad small">${e(er.message || 'Could not search.')}</span>`; }
  };
  d.querySelector('[data-wfind]').addEventListener('click', find); d.querySelector('[name=q]').addEventListener('keydown', k => { if (k.key === 'Enter') { k.preventDefault(); find(); } });
};
setInterval(() => { if (H.weatherPlace() && !document.hidden) H.weatherRefresh(); }, 5 * 60e3);
/* TV: rotate the footer panel (countdowns, dinner, forecast, groceries) without redrawing the board */
setInterval(() => {
  if (!H.tv) return; const f = document.querySelector('.tvf'); if (!f || f.children.length < 2) return;
  H.ui.tvSlide = ((H.ui.tvSlide || 0) + 1) % f.children.length; [...f.children].forEach((c, i) => c.classList.toggle('on', i === H.ui.tvSlide));
}, 12000);
})();
