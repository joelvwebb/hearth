/* Hearth imports: calendar files (.ics, one event or many) and budgets (.csv or .xlsx).
   Everything is read in the browser. The file is never uploaded anywhere except through normal household sync. */
(() => {
const e = H.esc;
const pad = n => String(n).padStart(2, '0');
const ymd = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
const readText = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => no(r.error); r.readAsText(f); });
const readBuf = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsArrayBuffer(f); });
const fileBox = (accept, label) => `<label class="f"><span>${label}</span><input type="file" name="file" accept="${accept}"></label>`;
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };

/* =====================================================================
   Calendar files (.ics)
   ===================================================================== */
const WIN_TZ = { 'Eastern Standard Time':'America/New_York', 'Central Standard Time':'America/Chicago', 'Mountain Standard Time':'America/Denver', 'Pacific Standard Time':'America/Los_Angeles',
  'Alaskan Standard Time':'America/Anchorage', 'Hawaiian Standard Time':'Pacific/Honolulu', 'US Eastern Standard Time':'America/Indiana/Indianapolis', 'Arizona Standard Time':'America/Phoenix', 'UTC':'UTC', 'GMT Standard Time':'Europe/London' };
const tzOffset = (ts, tz) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle:'h23', year:'numeric', month:'numeric', day:'numeric', hour:'numeric', minute:'numeric', second:'numeric' }).formatToParts(new Date(ts)).map(x => [x.type, +x.value]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ts / 1000) * 1000;
};
/** "20260314T093000Z" or a wall time in a named zone, as a local {date:'YYYY-MM-DD', time:'HH:MM', allDay}. */
const icsWhen = (value, params = {}) => {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(value.trim());
  if (!m) return null;
  const [y, mo, d] = [+m[1], +m[2], +m[3]];
  if (m[4] === undefined || params.VALUE === 'DATE') return { date: ymd(y, mo, d), time: '00:00', allDay: true };
  const h = +m[4], mi = +m[5], s = +(m[6] || 0);
  let ts = Date.UTC(y, mo - 1, d, h, mi, s);
  if (m[7]) { /* UTC */ }
  else if (params.TZID) {
    const tz = WIN_TZ[params.TZID] || params.TZID;
    try { ts -= tzOffset(ts, tz); ts = Date.UTC(y, mo - 1, d, h, mi, s) - tzOffset(ts, tz); }
    catch (_) { return { date: ymd(y, mo, d), time: `${pad(h)}:${pad(mi)}`, allDay: false }; }
  } else return { date: ymd(y, mo, d), time: `${pad(h)}:${pad(mi)}`, allDay: false };   // floating time: leave as written
  const L = new Date(ts);
  return { date: ymd(L.getFullYear(), L.getMonth() + 1, L.getDate()), time: `${pad(L.getHours())}:${pad(L.getMinutes())}`, allDay: false };
};
const unesc = s => s.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1');
const parseDur = v => { const m = /^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(v.trim()); return m ? ((+m[2] || 0) * 10080 + (+m[3] || 0) * 1440 + (+m[4] || 0) * 60 + (+m[5] || 0)) : 0; };

/** Text of an .ics file to a list of plain event records. */
H.parseICS = text => {
  const lines = text.replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n');
  const out = []; let cur = null, alarm = 0, vtz = 0;
  for (const raw of lines) {
    if (!raw) continue;
    if (raw === 'BEGIN:VEVENT') { cur = { ex: [], props: {} }; continue; }
    if (raw === 'END:VEVENT') { if (cur) out.push(cur); cur = null; continue; }
    if (!cur) continue;
    if (raw === 'BEGIN:VALARM') { alarm++; continue; }
    if (raw === 'END:VALARM') { alarm--; continue; }
    if (alarm) continue;
    let q = false, i = -1;
    for (let k = 0; k < raw.length; k++) { if (raw[k] === '"') q = !q; else if (raw[k] === ':' && !q) { i = k; break; } }
    if (i < 0) continue;
    const [name, ...ps] = raw.slice(0, i).split(';'), value = raw.slice(i + 1), params = {};
    ps.forEach(p => { const j = p.indexOf('='); if (j > 0) params[p.slice(0, j).toUpperCase()] = p.slice(j + 1).replace(/^"|"$/g, ''); });
    const n = name.toUpperCase();
    if (n === 'EXDATE') value.split(',').forEach(v => { const w = icsWhen(v, params); if (w) cur.ex.push(w.date); });
    else cur.props[n] = { value, params };
  }
  return out.map(v => {
    const P = v.props, s = P.DTSTART && icsWhen(P.DTSTART.value, P.DTSTART.params);
    if (!s) return null;
    let en = P.DTEND && icsWhen(P.DTEND.value, P.DTEND.params), mins = 0;
    if (!en && P.DURATION) mins = parseDur(P.DURATION.value);
    const rid = P['RECURRENCE-ID'] && icsWhen(P['RECURRENCE-ID'].value, P['RECURRENCE-ID'].params);
    const status = (P.STATUS || {}).value;
    if (status === 'CANCELLED') return null;
    const where = P.LOCATION ? unesc(P.LOCATION.value) : '', desc = P.DESCRIPTION ? unesc(P.DESCRIPTION.value) : '';
    return { uid: P.UID ? P.UID.value : '', title: P.SUMMARY ? unesc(P.SUMMARY.value).trim() : 'Untitled', start: s, end: en, mins, ex: v.ex, rrule: P.RRULE ? P.RRULE.value : '', rid,
      note: [where && 'Where: ' + where, desc].filter(Boolean).join('\n').slice(0, 1500) };
  }).filter(Boolean);
};

const DOW = { SU:0, MO:1, TU:2, WE:3, TH:4, FR:5, SA:6 };
const parseRule = r => { const o = {}; r.split(';').forEach(p => { const [k, v] = p.split('='); if (k) o[k.toUpperCase()] = v || ''; }); return o; };
const dayNum = ds => Math.round(H.pd(ds) / 864e5);
const weekIndex = ds => Math.floor((dayNum(ds) + 3) / 7);       // weeks start on Monday
const nthDow = (d) => ({ n: Math.ceil(d.getDate() / 7), last: -Math.ceil((new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate() - d.getDate() + 1) / 7) });
/** Does this date belong to a rule that started on `start`? (General fallback for rules the calendar cannot store natively.) */
const ruleHits = (r, start, ds) => {
  const d = H.pd(ds), s = H.pd(start), iv = Math.max(1, +r.INTERVAL || 1), by = (r.BYDAY || '').split(',').filter(Boolean).map(x => { const m = /^([+-]?\d+)?([A-Z]{2})$/.exec(x); return m ? { n: m[1] ? +m[1] : 0, dow: DOW[m[2]] } : null; }).filter(Boolean);
  const bmd = (r.BYMONTHDAY || '').split(',').filter(Boolean).map(Number), bm = (r.BYMONTH || '').split(',').filter(Boolean).map(Number);
  const dim = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  const dayOk = () => { if (bmd.length && !bmd.some(x => x > 0 ? x === d.getDate() : dim + x + 1 === d.getDate())) return false;
    if (by.length) { const nd = nthDow(d); if (!by.some(b => b.dow === d.getDay() && (!b.n || b.n === nd.n || b.n === nd.last))) return false; }
    return bmd.length || by.length ? true : d.getDate() === s.getDate(); };
  switch (r.FREQ) {
    case 'DAILY': return (dayNum(ds) - dayNum(start)) % iv === 0;
    case 'WEEKLY': return (weekIndex(ds) - weekIndex(start)) % iv === 0 && (by.length ? by.some(b => b.dow === d.getDay()) : d.getDay() === s.getDay());
    case 'MONTHLY': return ((d.getFullYear() - s.getFullYear()) * 12 + d.getMonth() - s.getMonth()) % iv === 0 && dayOk();
    case 'YEARLY': return (d.getFullYear() - s.getFullYear()) % iv === 0 && (bm.length ? bm.includes(d.getMonth() + 1) : d.getMonth() === s.getMonth()) && dayOk();
  }
  return false;
};
const untilDate = v => { const w = icsWhen(v); return w ? w.date : ''; };

/** Turn parsed events into the app's own event records. opts: { skipPast, skipAllDay }. */
H.icsToEvents = (list, opts = {}) => {
  const today = H.today(), horizon = H.addDaysS(today, 800), out = [], over = {};
  list.filter(x => x.rid).forEach(x => { (over[x.uid] = over[x.uid] || []).push(x.rid.date); });
  const dur = x => {                                    // start/end as local day + minutes
    const s = x.start; let end;
    if (s.allDay) { const last = x.end ? H.addDaysS(x.end.date, -1) : s.date; end = { date: last < s.date ? s.date : last, time: '23:59' }; }
    else if (x.end) end = x.end;
    else { const m = H.mins(s.time) + (x.mins || 60); end = { date: H.addDaysS(s.date, Math.floor(m / 1440)), time: `${pad(Math.floor(m % 1440 / 60))}:${pad(m % 60)}` }; }
    return end;
  };
  const make = (x, date, start, end, extra = {}, tag = '') => Object.assign({ uid: (x.uid || hash(x.title + x.start.date + x.start.time)) + tag, title: x.title, date, start, end, repeat: 'none', days: [], until: '', note: x.note, allDay: x.start.allDay }, extra);
  for (const x of list) {
    if (opts.skipAllDay && x.start.allDay) continue;
    const end = dur(x), span = Math.round((H.pd(end.date) - H.pd(x.start.date)) / 864e5);
    const exd = [...x.ex, ...(over[x.uid] || [])];
    const tag = x.rid ? '#' + x.rid.date : '';
    // A single day (or an evening that runs past midnight)
    const oneDay = span === 0 || (span === 1 && !x.start.allDay && H.mins(end.time) <= H.mins(x.start.time));
    if (!x.rrule || !oneDay) {
      const days = Math.min(span + 1, 31);
      if (!x.rrule) {
        for (let k = 0; k < days; k++) {
          const date = H.addDaysS(x.start.date, k);
          if (opts.skipPast && date < today) continue;
          if (days === 1) out.push(make(x, date, x.start.time, end.time, {}, tag));
          else out.push(make(x, date, k === 0 ? x.start.time : '00:00', k === days - 1 ? end.time : '23:59', {}, tag + (k ? '+' + k : '')));
        }
        continue;
      }
    }
    if (!x.rrule) continue;
    const r = parseRule(x.rrule), iv = +r.INTERVAL || 1, byd = (r.BYDAY || '').split(',').filter(Boolean);
    const until = r.UNTIL ? untilDate(r.UNTIL) : '', plainDays = byd.every(b => /^[A-Z]{2}$/.test(b));
    let native = null;
    if (iv === 1 && !r.BYSETPOS && !r.BYMONTH && !r.BYMONTHDAY || (iv === 1 && r.FREQ === 'MONTHLY' && !r.BYDAY && !r.BYSETPOS && (+r.BYMONTHDAY || 0) === H.pd(x.start.date).getDate())) {
      if (r.FREQ === 'DAILY' && !byd.length) native = { repeat:'daily' };
      else if (r.FREQ === 'WEEKLY' && plainDays) {
        const days = byd.length ? byd.map(b => DOW[b]) : [H.pd(x.start.date).getDay()];
        native = [1, 2, 3, 4, 5].every(d => days.includes(d)) && days.length === 5 ? { repeat:'weekdays' } : { repeat:'weekly', days: days.sort() };
      } else if (r.FREQ === 'MONTHLY' && !byd.length) native = { repeat:'monthly' };
    }
    if (native) {
      let last = until;
      if (r.COUNT) {                                          // find the date of the last occurrence
        const probe = { date: x.start.date, until: '', skip: [], repeat: native.repeat, days: native.days || [] };
        let n = 0; for (let d = x.start.date, k = 0; k < 4000 && n < +r.COUNT; d = H.addDaysS(d, 1), k++) if (H.matches(probe, d)) { n++; last = d; }
      }
      if (last && last < today && opts.skipPast) continue;
      out.push(make(x, x.start.date, x.start.time, end.time, Object.assign({ until: last, skip: exd }, native), tag));
      continue;
    }
    // Anything else (every 2 weeks, 2nd Tuesday, yearly...) becomes separate events, a couple of years ahead
    const stop = until && until < horizon ? until : horizon; let n = 0;
    for (let d = x.start.date, k = 0; d <= stop && k < 3000 && n < Math.min(+r.COUNT || 120, 120); d = H.addDaysS(d, 1), k++) {
      if (!ruleHits(r, x.start.date, d)) continue;
      n++;
      if (exd.includes(d) || (opts.skipPast && d < today)) continue;
      out.push(make(x, d, x.start.time, end.time, {}, '#' + d));
    }
  }
  return out;
};

const repeatLabel = ev => ({ none:'', daily:'Every day', weekdays:'Weekdays', weekly: 'Weekly ' + (ev.days || []).map(d => 'SMTWTFS'[d]).join(' '), monthly:'Monthly' }[ev.repeat] || '');

H.importIcs = modal => {
  let parsed = null, built = [];
  const d = modal({ title: 'Import calendar file', save: 'Import', sub: 'Works with one event or a whole calendar exported from Google, Apple, Outlook and others (.ics).',
    body: `${fileBox('.ics,.ical,.ifb,text/calendar', 'Calendar file')}
      <div data-area hidden>
        <p data-sum class="muted small"></p>
        <div><div class="muted small" style="font-weight:600;margin-bottom:6px">Who are these for?</div><div class="chips">${H.list('members').map(m => `<button type="button" class="chip" style="--c:${m.color}" data-tog data-id="${m.id}" aria-pressed="false">${e(m.name)}</button>`).join('')}</div></div>
        <div class="row"><label class="f"><span>Type</span><select name="kind">${Object.entries(H.KINDS).map(([k, v]) => `<option value="${k}" ${k === 'other' ? 'selected' : ''}>${v}</option>`).join('')}</select></label></div>
        <label class="f" style="flex-direction:row;align-items:center;gap:10px"><input type="checkbox" name="skipPast" checked style="width:auto;min-height:0"><span style="font-weight:400;color:var(--ink)">Leave out one-time events that already happened</span></label>
        <label class="f" style="flex-direction:row;align-items:center;gap:10px"><input type="checkbox" name="skipAllDay" style="width:auto;min-height:0"><span style="font-weight:400;color:var(--ink)">Leave out all-day items (birthdays, holidays)</span></label>
        <div class="list" data-prev style="max-height:260px;overflow:auto"></div>
      </div>` });
  const sum = d.querySelector('[data-sum]'), area = d.querySelector('[data-area]'), prev = d.querySelector('[data-prev]');
  const show = () => {
    const f = d.querySelector('[name=skipPast]').checked, a = d.querySelector('[name=skipAllDay]').checked;
    built = H.icsToEvents(parsed, { skipPast: f, skipAllDay: a });
    const have = new Set(H.list('events').map(x => x.uid).filter(Boolean)), fresh = built.filter(x => !have.has(x.uid));
    built.forEach(x => { x._new = !have.has(x.uid); });
    sum.textContent = `${parsed.length} event${parsed.length === 1 ? '' : 's'} in the file. ${fresh.length} will be added${built.length - fresh.length ? `, ${built.length - fresh.length} already in your calendar` : ''}.`;
    prev.innerHTML = built.slice(0, 80).map((x, i) => `<div class="item" style="padding:6px 0"><label class="grow" style="display:flex;gap:10px;align-items:flex-start"><input type="checkbox" class="check" data-i="${i}" ${x._new ? 'checked' : 'disabled'}><span><strong>${e(x.title)}</strong><span class="muted small" style="display:block">${H.fmtDate(x.date, { weekday:'short', month:'short', day:'numeric', year:'numeric' })}${x.allDay ? ', all day' : ', ' + H.t12(H.mins(x.start)) + ' – ' + H.t12(H.mins(x.end))}${x.repeat !== 'none' ? ' · ' + repeatLabel(x) : ''}${x._new ? '' : ' · already added'}</span></span></label></div>`).join('') + (built.length > 80 ? `<p class="muted small">…and ${built.length - 80} more, all included.</p>` : '');
  };
  d.addEventListener('change', async ev => {
    if (ev.target.name === 'file') {
      const f = ev.target.files[0]; if (!f) return; d.err('');
      try { parsed = H.parseICS(await readText(f)); } catch (_) { parsed = null; }
      if (!parsed || !parsed.length) { area.hidden = true; return d.err('No events found. Choose a calendar file ending in .ics.'); }
      area.hidden = false; show();
    } else if (ev.target.name === 'skipPast' || ev.target.name === 'skipAllDay') show();
  });
  d.querySelector('form').addEventListener('submit', ev => {
    ev.stopImmediatePropagation(); ev.preventDefault();
    if (!parsed) return d.err('Choose a calendar file first.');
    const members = [...d.querySelectorAll('.chips [data-tog][aria-pressed=true]')].map(b => b.dataset.id);
    if (!members.length) return d.err('Pick who these are for.');
    const off = new Set([...d.querySelectorAll('[data-prev] input[data-i]:not(:checked)')].map(c => +c.dataset.i));
    const kind = d.querySelector('[name=kind]').value; let n = 0;
    built.forEach((x, i) => { if (!x._new || off.has(i)) return; const { _new, ...rec } = x; rec.members = members; rec.kind = kind; rec.income = ''; rec.expense = ''; rec.jobId = ''; rec.needId = ''; rec.cat = ''; H.db.events.push(Object.assign(rec, { id: H.uid(), u: Date.now() })); n++; });
    H.changed(true); d.close(); H.render();
    const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = n ? `Added ${n} event${n === 1 ? '' : 's'}` : 'Nothing new to add'; document.body.append(t); setTimeout(() => t.remove(), 3000);
  }, true);
  return d;
};

/* =====================================================================
   Budgets (.csv and .xlsx)
   ===================================================================== */
const parseCSV = text => {
  const rows = []; let row = [], cell = '', q = false;
  text = text.replace(/^﻿/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
};

/** Reads an .xlsx in the browser: unzip, then pull each sheet's cells out of the XML. */
const unzip = async buf => {
  const dv = new DataView(buf), u8 = new Uint8Array(buf); let eocd = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 70000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('This is not an Excel file.');
  const n = dv.getUint16(eocd + 10, true); let p = dv.getUint32(eocd + 16, true); const files = {};
  for (let k = 0; k < n; k++) {
    const method = dv.getUint16(p + 10, true), csz = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    const name = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nl));
    files[name] = { method, csz, off }; p += 46 + nl + el + cl;
  }
  return async name => {
    const f = files[name]; if (!f) return null;
    const start = f.off + 30 + dv.getUint16(f.off + 26, true) + dv.getUint16(f.off + 28, true), data = u8.subarray(start, start + f.csz);
    if (f.method === 0) return new TextDecoder().decode(data);
    if (typeof DecompressionStream === 'undefined') throw new Error('This device cannot open Excel files. Save the sheet as CSV and import that instead.');
    const s = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new TextDecoder().decode(await new Response(s).arrayBuffer());
  };
};
const xml = s => new DOMParser().parseFromString(s, 'application/xml');
const colIndex = ref => { let n = 0; for (const c of /^[A-Z]+/.exec(ref)[0]) n = n * 26 + c.charCodeAt(0) - 64; return n - 1; };
const serialDate = v => { const t = new Date(Math.round((v - 25569) * 864e5)); return ymd(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()); };
H.readXlsx = async buf => {
  const get = await unzip(buf), wb = xml(await get('xl/workbook.xml')), rels = xml(await get('xl/_rels/workbook.xml.rels'));
  const target = {}; rels.querySelectorAll('Relationship').forEach(r => { target[r.getAttribute('Id')] = r.getAttribute('Target'); });
  const ss = await get('xl/sharedStrings.xml'), strings = ss ? [...xml(ss).querySelectorAll('si')].map(si => [...si.querySelectorAll('t')].map(t => t.textContent).join('')) : [];
  const st = await get('xl/styles.xml'), dateXf = new Set();
  if (st) {
    const sd = xml(st), custom = {}; sd.querySelectorAll('numFmts > numFmt').forEach(f => { custom[f.getAttribute('numFmtId')] = f.getAttribute('formatCode'); });
    [...sd.querySelectorAll('cellXfs > xf')].forEach((xf, i) => { const id = xf.getAttribute('numFmtId'), code = custom[id];
      if ((+id >= 14 && +id <= 22) || (+id >= 45 && +id <= 47) || (code && /[dmy]/i.test(code.replace(/"[^"]*"|\[[^\]]*\]|\\./g, '')) && !/[#0]/.test(code.replace(/"[^"]*"/g, '')))) dateXf.add(i); });
  }
  const sheets = [];
  for (const s of wb.querySelectorAll('sheets > sheet')) {
    const rid = s.getAttribute('r:id') || s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
    let path = target[rid] || ''; path = path.startsWith('/') ? path.slice(1) : 'xl/' + path.replace(/^\.?\//, '');
    const raw = await get(path); if (!raw) continue;
    const rows = [];
    xml(raw).querySelectorAll('sheetData > row').forEach(r => {
      const line = [];
      r.querySelectorAll('c').forEach(c => {
        const t = c.getAttribute('t'), v = c.querySelector('v'), idx = colIndex(c.getAttribute('r')); let val = '';
        if (t === 's') val = strings[+(v && v.textContent)] || '';
        else if (t === 'inlineStr') val = [...c.querySelectorAll('t')].map(x => x.textContent).join('');
        else if (v) val = v.textContent;
        if (!t || t === 'n') { if (val !== '' && dateXf.has(+c.getAttribute('s')) && +val > 20000 && +val < 80000) val = serialDate(+val); }
        line[idx] = val;
      });
      rows[+r.getAttribute('r') - 1] = Array.from(line, x => x == null ? '' : x);
    });
    sheets.push({ name: s.getAttribute('name'), rows: Array.from(rows, r => r || []) });
  }
  return sheets;
};

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const toDate = s => {
  s = String(s || '').trim(); let m;
  if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s))) return ymd(+m[1], +m[2], +m[3]);
  if ((m = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/.exec(s))) { let y = +m[3]; if (y < 100) y += 2000; return +m[1] > 12 ? ymd(y, +m[2], +m[1]) : ymd(y, +m[1], +m[2]); }
  if ((m = /^([A-Za-z]{3})[a-z]*\.? (\d{1,2}),? (\d{4})$/.exec(s)) && MONTHS.includes(m[1].toLowerCase())) return ymd(+m[3], MONTHS.indexOf(m[1].toLowerCase()) + 1, +m[2]);
  return '';
};
const toNum = s => { s = String(s == null ? '' : s).trim(); if (!s) return NaN; let neg = /^\(.*\)$/.test(s) || /-\s*$/.test(s); s = s.replace(/[$,()\s]/g, '').replace(/-$/, ''); const n = parseFloat(s); return isNaN(n) || !/^[-+]?\d*\.?\d+(e[-+]?\d+)?$/i.test(s) ? NaN : (neg ? -Math.abs(n) : n); };
const isText = s => { s = String(s || '').trim(); return s !== '' && isNaN(toNum(s)) && !toDate(s); };
const title = s => s.trim().replace(/\s+/g, ' ');

/** Rows of text to { kind, streams, entries } or null. "grid": a date per row and a column per category (like a paycheck-by-paycheck sheet). "list": one transaction per row. */
H.detectBudget = rows => {
  rows = rows.map(r => r.map(c => String(c == null ? '' : c).trim()));
  // List: a header with Date and Amount (or Debit/Credit) columns
  for (let h = 0; h < Math.min(rows.length, 20); h++) {
    const hd = rows[h].map(x => x.toLowerCase()), di = hd.findIndex(x => /^(purchase |transaction |posted |post )?date$/.test(x) || x === 'date'), ai = hd.findIndex(x => /^(purchase |transaction )?amount$/.test(x) || x === 'amount'),
      de = hd.findIndex(x => /^debit/.test(x)), cr = hd.findIndex(x => /^credit/.test(x));
    if (di >= 0 && (ai >= 0 || (de >= 0 && cr >= 0))) {
      const ci = hd.findIndex(x => /categor/.test(x)), ni = hd.findIndex((x, i) => i !== di && /description|memo|payee|merchant|vendor|name|details/.test(x));
      const entries = [];
      for (const r of rows.slice(h + 1)) {
        const date = toDate(r[di]); if (!date) continue;
        const amt = ai >= 0 ? toNum(r[ai]) : (toNum(r[cr]) || 0) - (toNum(r[de]) || 0); if (isNaN(amt) || amt === 0) continue;
        entries.push({ date, amount: amt, stream: ci >= 0 && r[ci] ? title(r[ci]) : '', note: ni >= 0 ? r[ni] : '' });
      }
      if (entries.length) {
        const keys = [...new Set(entries.map(x => x.stream))];
        return { kind:'list', mode: entries.some(x => x.amount < 0) && entries.some(x => x.amount > 0) ? 'signed' : 'expense', entries,
          streams: keys.map(k => ({ key: k, label: k || 'No category', role:'auto', name: k, on: true, total: entries.filter(x => x.stream === k).reduce((a, x) => a + Math.abs(x.amount), 0) })) };
      }
    }
  }
  // Grid: dates down the side, categories across the top
  for (let h = 0; h < Math.min(rows.length, 12); h++) {
    const heads = rows[h].map((x, i) => ({ x, i })).filter(o => isText(o.x));
    if (heads.length < 3) continue;
    const data = []; for (let r = h + 1; r < rows.length; r++) { const dc = rows[r].findIndex(c => toDate(c)); if (dc >= 0 && dc <= 1) data.push({ r: rows[r], date: toDate(rows[r][dc]), dc }); }
    if (data.length < 2) continue;
    const dcol = data[0].dc, entries = [], streams = [];
    heads.forEach(({ x, i }) => {
      if (i === dcol) return;
      const vals = data.map(d => toNum(d.r[i])).filter(v => !isNaN(v) && v !== 0); if (!vals.length) return;
      const skip = /^(summation|balance|total|net|sum|remaining|left)/i.test(x), income = /income|pay|salary|wage|deposit|paycheck/i.test(x);
      streams.push({ key: String(i), label: title(x), role: skip ? 'skip' : income ? 'in' : 'out', name: title(x), on: !skip, total: vals.reduce((a, v) => a + Math.abs(v), 0) });
      data.forEach(d => { const v = toNum(d.r[i]); if (!isNaN(v) && v !== 0) entries.push({ date: d.date, amount: v, stream: String(i), note: '' }); });
    });
    if (streams.length >= 2) return { kind:'grid', entries, streams, dates: [...new Set(data.map(d => d.date))].sort() };
  }
  return null;
};

H.budgetPlan = (res) => {
  // Turn detected rows plus the person's choices into transactions and categories
  const by = Object.fromEntries(res.streams.map(s => [s.key, s])), tx = [], seen = {};
  for (const en of res.entries) {
    const s = by[en.stream]; if (!s || !s.on || s.role === 'skip') continue;
    let type, cat = true;
    if (res.kind === 'grid') {
      if (s.role === 'in') { type = en.amount > 0 ? 'in' : 'out'; if (en.amount < 0) cat = false; }
      else { type = en.amount < 0 ? 'out' : 'in'; if (en.amount > 0) cat = false; }   // a positive amount in a cost column is a refund
    } else type = res.mode === 'income' ? 'in' : res.mode === 'expense' ? 'out' : en.amount > 0 ? 'in' : 'out';
    const amount = Math.round(Math.abs(en.amount) * 100) / 100, k = `${en.date}|${s.key}|${amount}|${type}|${en.note}`; seen[k] = (seen[k] || 0) + 1;
    tx.push({ id: 'imp:' + hash(k + '|' + seen[k]), date: en.date, type, amount, streamKey: s.key, useCat: cat, note: en.note || (cat ? '' : 'Refund: ' + s.name) });
  }
  return tx;
};

const gap = dates => { const g = []; for (let i = 1; i < dates.length; i++) g.push((H.pd(dates[i]) - H.pd(dates[i - 1])) / 864e5); g.sort((a, b) => a - b); return g.length ? g[Math.floor(g.length / 2)] : 0; };
const periodOf = g => g >= 6 && g <= 8 ? 'week' : g >= 13 && g <= 15 ? 'biweek' : g >= 27 && g <= 32 ? 'month' : g >= 14 && g <= 16 ? 'semimonth' : '';

H.importBudget = modal => {
  let sheets = null, res = null;
  const d = modal({ title: 'Import budget', save: 'Import', sub: 'From a spreadsheet (.xlsx) or a CSV file. A row per paycheck with a column per category works, and so does a plain list of transactions with date, description and amount.',
    body: `${fileBox('.xlsx,.csv,.tsv,text/csv', 'Spreadsheet file')}<div data-sheetbox hidden>${'<label class="f"><span>Sheet</span><select data-sheet></select></label>'}</div><div data-area hidden></div>` });
  const area = d.querySelector('[data-area]');
  const render = () => {
    if (!res) { area.hidden = false; area.innerHTML = '<p class="bad small">Could not find dates and amounts in this sheet. Pick another sheet, or check that it has a column of dates and columns of amounts.</p>'; return; }
    const cats = H.list('categories'), months = res.entries.length ? Math.max(1, (H.pd(res.entries.reduce((a, x) => x.date > a ? x.date : a, '')) - H.pd(res.entries.reduce((a, x) => x.date < a ? x.date : a, '9999'))) / 864e5 / 30.4) : 1;
    const dates = res.dates || [...new Set(res.entries.map(x => x.date))].sort(), g = gap(dates), per = res.kind === 'grid' ? periodOf(g) : '';
    area.hidden = false;
    area.innerHTML = `<p class="muted small" data-sum></p>
      <div class="list" style="max-height:300px;overflow:auto">${res.streams.map((s, i) => `<div class="item" style="gap:8px;padding:6px 0;flex-wrap:wrap">
        <input type="checkbox" class="check" data-s="${i}" data-f="on" ${s.on ? 'checked' : ''} aria-label="Import ${e(s.label)}">
        <input type="text" data-s="${i}" data-f="name" value="${e(s.name)}" style="flex:1 1 140px;min-width:0" aria-label="Category name for ${e(s.label)}">
        ${s.role === 'auto' ? '' : `<select data-s="${i}" data-f="role" style="flex:0 0 120px" aria-label="Kind"><option value="out" ${s.role === 'out' ? 'selected' : ''}>Expense</option><option value="in" ${s.role === 'in' ? 'selected' : ''}>Income</option><option value="skip" ${s.role === 'skip' ? 'selected' : ''}>Skip</option></select>`}
        <span class="muted small num" style="flex:0 0 80px;text-align:right">${H.money(s.total)}</span></div>`).join('')}</div>
      ${res.kind === 'list' ? `<label class="f"><span>Amounts in the file are</span><select data-mode><option value="signed" ${res.mode === 'signed' ? 'selected' : ''}>Income when positive, costs when negative</option><option value="expense" ${res.mode === 'expense' ? 'selected' : ''}>All costs</option><option value="income" ${res.mode === 'income' ? 'selected' : ''}>All income</option></select></label>` : ''}
      <label class="f" style="flex-direction:row;align-items:center;gap:10px"><input type="checkbox" data-opt="plan" checked style="width:auto;min-height:0"><span style="font-weight:400;color:var(--ink)">Set the planned budget of new categories from this file (average per ${per ? ({ week:'week', biweek:'two weeks', semimonth:'half month', month:'month' })[per] : 'month'})</span></label>
      ${per ? `<label class="f" style="flex-direction:row;align-items:center;gap:10px"><input type="checkbox" data-opt="pay" checked style="width:auto;min-height:0"><span style="font-weight:400;color:var(--ink)">Use these pay dates for the budget (${({ week:'every week', biweek:'every two weeks', semimonth:'twice a month', month:'every month' })[per]}, starting ${H.fmtDate(dates[0], { month:'short', day:'numeric', year:'numeric' })})</span></label>` : ''}`;
    summary();
  };
  const summary = () => {
    const tx = H.budgetPlan(res), have = new Set(H.list('transactions').map(t => t.id)), fresh = tx.filter(t => !have.has(t.id));
    const inc = fresh.filter(t => t.type === 'in').reduce((a, t) => a + t.amount, 0), out = fresh.filter(t => t.type === 'out').reduce((a, t) => a + t.amount, 0);
    area.querySelector('[data-sum]').textContent = `${fresh.length} transactions to add (${H.money(inc)} in, ${H.money(out)} out)${tx.length - fresh.length ? `, ${tx.length - fresh.length} already imported` : ''}. Names that match an existing category are merged into it.`;
  };
  const load = i => { const s = sheets[i]; res = H.detectBudget(s.rows); render(); };
  d.addEventListener('change', async ev => {
    const t = ev.target;
    if (t.name === 'file') {
      const f = t.files[0]; if (!f) return; d.err('');
      try {
        sheets = /\.xlsx$/i.test(f.name) ? await H.readXlsx(await readBuf(f)) : [{ name: f.name, rows: parseCSV(await readText(f)).map(r => /\.tsv$/i.test(f.name) ? r : r) }];
        if (/\.tsv$/i.test(f.name)) sheets[0].rows = (await readText(f)).split(/\r?\n/).map(l => l.split('\t'));
      } catch (err) { return d.err(err.message || 'Could not read that file.'); }
      const sel = d.querySelector('[data-sheet]'); sel.innerHTML = sheets.map((s, i) => `<option value="${i}">${e(s.name)}</option>`).join('');
      // start on the first sheet that looks like a budget
      let first = sheets.findIndex(s => H.detectBudget(s.rows)); if (first < 0) first = 0; sel.value = first;
      d.querySelector('[data-sheetbox]').hidden = sheets.length < 2; load(first);
    } else if (t.matches('[data-sheet]')) load(+t.value);
    else if (t.dataset.s !== undefined) { const s = res.streams[+t.dataset.s], f = t.dataset.f; if (f === 'on') s.on = t.checked; else if (f === 'name') s.name = t.value.trim() || s.label; else if (f === 'role') { s.role = t.value; s.on = t.value !== 'skip'; render(); return; } summary(); }
    else if (t.matches('[data-mode]')) { res.mode = t.value; summary(); }
  });
  d.querySelector('form').addEventListener('submit', ev => {
    ev.stopImmediatePropagation(); ev.preventDefault();
    if (!res) return d.err('Choose a spreadsheet first.');
    const tx = H.budgetPlan(res); if (!tx.length) return d.err('Nothing selected to import.');
    const plan = d.querySelector('[data-opt=plan]').checked, pay = d.querySelector('[data-opt=pay]') && d.querySelector('[data-opt=pay]').checked;
    const dates = res.dates || [...new Set(res.entries.map(x => x.date))].sort(), g = gap(dates), per = res.kind === 'grid' ? periodOf(g) : '';
    const rowsN = Math.max(1, res.kind === 'grid' ? dates.length : Math.max(1, (H.pd(dates[dates.length - 1]) - H.pd(dates[0])) / 864e5 / 30.4));
    const by = Object.fromEntries(res.streams.map(s => [s.key, s])), made = {}, catId = {}; let newCats = 0;
    // categories
    for (const s of res.streams) {
      if (!s.on || s.role === 'skip' || !s.name) continue;
      const rows = tx.filter(t => t.streamKey === s.key && t.useCat); if (!rows.length) continue;
      const type = s.role === 'in' ? 'in' : s.role === 'out' ? 'out' : (rows.filter(t => t.type === 'in').length > rows.length / 2 ? 'in' : 'out');
      let c = H.list('categories').find(x => x.name.toLowerCase() === s.name.toLowerCase() && x.type === type) || made[type + s.name.toLowerCase()];
      if (!c) {
        const total = rows.reduce((a, t) => a + t.amount * (t.type === type ? 1 : -1), 0);
        c = H.put('categories', { name: s.name, type, planned: plan ? Math.max(0, Math.round(total / rowsN * 100) / 100) : 0, freq: per || 'month' }); made[type + s.name.toLowerCase()] = c; newCats++;
      } else if (plan && made[type + s.name.toLowerCase()] === undefined && !(+c.planned)) {
        const total = rows.reduce((a, t) => a + t.amount * (t.type === type ? 1 : -1), 0); c.planned = Math.max(0, Math.round(total / rowsN * 100) / 100); c.freq = per || 'month'; H.put('categories', c);
      }
      catId[s.key] = c.id;
    }
    const have = new Set(H.list('transactions').map(t => t.id)); let n = 0;
    for (const t of tx) { if (have.has(t.id)) continue; H.db.transactions.push({ id: t.id, date: t.date, type: t.type, amount: t.amount, cat: t.useCat ? (catId[t.streamKey] || '') : '', memberId: '', note: t.note, u: Date.now() }); n++; }
    if (pay && per) { H.prefs.budgetPeriod = per; H.prefs.payAnchor = dates[0]; }
    H.prefs.view = 'money'; H.prefs.moneyMonth = H.today(); H.savePrefs && H.savePrefs();
    H.changed(true); d.close(); H.render();
    const toast = document.createElement('div'); toast.className = 'toast'; toast.setAttribute('role', 'status'); toast.textContent = `Imported ${n} transactions${newCats ? ` and ${newCats} categories` : ''}`; document.body.append(toast); setTimeout(() => toast.remove(), 4000);
  }, true);
  return d;
};
})();
