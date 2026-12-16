/* Hearth reports: one per section. Each returns { summary:[[label,value]], tables:[{title, cols, rows, bar?}] }.
   A cell is a string, or { t: shown text, v: raw value for CSV }. */
(() => {
const e = H.esc, R = H.reports = {};
const hr = min => ({ t: H.dur(min), v: (min / 60).toFixed(2) });
const mo = x => ({ t: H.money(x), v: (+x).toFixed(2) });
const pct = x => ({ t: Math.round(x) + '%', v: Math.round(x) });
const name = id => (H.member(id) || {}).name || 'Household';
const inR = (d, f, t) => d >= f && d <= t;
const days = (f, t) => Math.round((H.pd(t) - H.pd(f)) / 864e5) + 1;
const tsDate = u => H.ymd(new Date(u));
const top = (arr, n) => arr.slice(0, n);

H.REPORTS = { calendar:'Calendar', hours:'Hours', tasks:'Tasks', money:'Money', groceries:'Groceries', goals:'Goals & projects', ideas:'Suggestions' };
H.noRange = new Set(['goals']);

R.calendar = (f, t) => {
  const occ = H.occ(f, t), ms = H.list('members'), kinds = Object.keys(H.KINDS), total = occ.reduce((a, o) => a + o.min, 0);
  const byDay = {}; occ.forEach(o => { const d = byDay[o.date] = byDay[o.date] || { n: 0, min: 0 }; d.n++; d.min += o.min; });
  const busiest = Object.entries(byDay).sort((a, b) => b[1].min - a[1].min);
  return { summary: [['Events', occ.length], ['Hours scheduled', H.dur(total)], ['Busiest day', busiest[0] ? `${H.fmtDate(busiest[0][0])} (${H.dur(busiest[0][1].min)})` : 'None']],
    tables: [
      { title: 'Scheduled hours by person', cols: ['Person', ...kinds.map(k => H.KINDS[k]), 'Total'], rows: ms.map(m => { const mine = occ.filter(o => H.hasMember(o.ev, m.id)); return [m.name, ...kinds.map(k => hr(mine.filter(o => (o.ev.kind || 'other') === k).reduce((a, o) => a + o.min, 0))), hr(mine.reduce((a, o) => a + o.min, 0))]; }) },
      { title: 'By type', cols: ['Type', 'Events', 'Hours'], rows: kinds.map(k => { const l = occ.filter(o => (o.ev.kind || 'other') === k); return [H.KINDS[k], String(l.length), hr(l.reduce((a, o) => a + o.min, 0))]; }).filter(r => r[1] !== '0') },
      { title: 'Busiest days', cols: ['Day', 'Events', 'Hours'], rows: top(busiest, 7).map(([d, v]) => [H.fmtDate(d), String(v.n), hr(v.min)]) },
    ] };
};

R.hours = (f, t) => {
  const n = days(f, t), needs = H.list('needs'), logs = H.list('logs').filter(l => inR(l.date, f, t)), occ = H.occ(f, t);
  const target = nd => nd.period === 'week' ? nd.hours * 60 * n / 7 : nd.period === 'month' ? nd.hours * 60 * n / 30.4 : nd.hours * 60;
  const tracked = logs.reduce((a, l) => a + l.min, 0), sched = occ.reduce((a, o) => a + o.min, 0);
  const pay = occ.reduce((a, o) => a + H.evIncome(o.ev), 0);
  const byLabel = {}; logs.forEach(l => { const k = l.label || (H.get('needs', l.needId) || {}).title || (H.get('jobs', l.jobId) || {}).name || 'Other'; byLabel[k] = (byLabel[k] || 0) + l.min; });
  return { summary: [['Time tracked', H.dur(tracked)], ['Time scheduled', H.dur(sched)], ['Expected pay from jobs', H.canSeeMoney() ? H.money(pay) : 'Hidden']],
    tables: [
      { title: 'Time needs', cols: ['Need', 'Person', 'Target', 'Scheduled', 'Tracked', 'Scheduled vs target'], bar: 5, rows: needs.map(nd => { const s = occ.filter(o => o.ev.needId === nd.id).reduce((a, o) => a + o.min, 0), tr = logs.filter(l => l.needId === nd.id).reduce((a, l) => a + l.min, 0), tg = target(nd); return [nd.title, name(nd.memberId), hr(tg), hr(s), hr(tr), pct(tg ? s / tg * 100 : 0)]; }) },
      { title: 'Tracked time by person', cols: ['Person', 'Hours'], rows: H.list('members').map(m => [m.name, hr(logs.filter(l => l.memberId === m.id).reduce((a, l) => a + l.min, 0))]) },
      { title: 'Tracked time by activity', cols: ['Activity', 'Hours'], rows: Object.entries(byLabel).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, hr(v)]) },
      ...(H.canSeeMoney() ? [{ title: 'Jobs', cols: ['Job', 'Person', 'Scheduled', 'Tracked', 'Expected pay'], rows: H.list('jobs').map(j => { const o = occ.filter(x => x.ev.jobId === j.id); return [j.name, name(j.memberId), hr(o.reduce((a, x) => a + x.min, 0)), hr(logs.filter(l => l.jobId === j.id).reduce((a, l) => a + l.min, 0)), mo(o.reduce((a, x) => a + H.evIncome(x.ev), 0))]; }) }] : []),
    ] };
};

R.tasks = (f, t) => {
  const all = H.list('tasks'), today = H.today(), open = all.filter(x => !x.done), late = open.filter(x => x.due && x.due < today);
  const done = all.filter(x => x.done && inR(tsDate(x.u), f, t));
  return { summary: [['Done in this period', done.length], ['Open now', open.length], ['Overdue now', late.length]],
    tables: [
      { title: 'By person', cols: ['Person', 'Open', 'Overdue', 'Done in period'], rows: [...H.list('members').map(m => m.id), ''].map(id => [name(id) === 'Household' ? 'Anyone' : name(id), String(open.filter(x => id ? H.taskWho(x).includes(id) : !H.taskWho(x).length).length), String(late.filter(x => id ? H.taskWho(x).includes(id) : !H.taskWho(x).length).length), String(done.filter(x => id ? H.taskWho(x).includes(id) : !H.taskWho(x).length).length)]).filter(r => r[1] + r[2] + r[3] !== '000') },
      { title: 'Overdue', cols: ['Task', 'Person', 'Was due'], rows: late.sort((a, b) => a.due.localeCompare(b.due)).map(x => [x.title, H.taskWho(x).map(name).join(', ') || 'Anyone', H.fmtDate(x.due)]) },
      { title: 'Chores', cols: ['Chore', 'Person', 'Repeats', 'Next due'], rows: all.filter(x => x.repeat).map(x => [x.title, H.taskWho(x).map(name).join(', ') || 'Anyone', x.repeat, x.due ? H.fmtDate(x.due) : '']) },
      { title: 'Projects', cols: ['Project', 'Steps done', 'Progress', 'Due'], bar: 2, rows: H.list('projects').map(p => { const ts = all.filter(x => x.projectId === p.id), d = ts.filter(x => x.done).length; return [p.title, `${d} of ${ts.length}`, pct(ts.length ? d / ts.length * 100 : 0), p.due ? H.fmtDate(p.due) : '']; }) },
    ] };
};

R.money = (f, t) => {
  const n = days(f, t), tx = H.list('transactions').filter(x => inR(x.date, f, t)), cats = H.list('categories');
  const sum = (l, ty) => l.filter(x => x.type === ty).reduce((a, x) => a + x.amount, 0), inn = sum(tx, 'in'), out = sum(tx, 'out');
  const catName = id => (H.get('categories', id) || {}).name || 'No category';
  const plan = c => (+(c.planned ?? c.limit) || 0) * H.PER_YEAR[c.freq || 'month'] * n / 365;
  const byCat = (ty) => { const ids = [...new Set(tx.filter(x => x.type === ty).map(x => x.cat))]; return ids.map(id => [id, sum(tx.filter(x => x.cat === id), ty)]).sort((a, b) => b[1] - a[1]); };
  const evTx = {}; tx.filter(x => x.eventId).forEach(x => { const k = x.note || 'Event'; const r = evTx[k] = evTx[k] || { n: 0, i: 0, o: 0 }; r.n++; x.type === 'in' ? r.i += x.amount : r.o += x.amount; });
  const months = {}; tx.forEach(x => { const k = x.date.slice(0, 7), r = months[k] = months[k] || { i: 0, o: 0 }; x.type === 'in' ? r.i += x.amount : r.o += x.amount; });
  return { summary: [['Money in', H.money(inn)], ['Money out', H.money(out)], ['Net', H.money(inn - out)], ['Kept', inn ? Math.round((inn - out) / inn * 100) + '% of income' : 'No income logged']],
    tables: [
      { title: 'Spending against plan', cols: ['Category', 'Spent', 'Planned', 'Left or over', 'Used'], bar: 4, rows: cats.filter(c => c.type === 'out').map(c => { const sp = sum(tx.filter(x => x.cat === c.id), 'out'), pl = plan(c); return [c.name, mo(sp), mo(pl), mo(pl - sp), pct(pl ? sp / pl * 100 : 0)]; }) },
      { title: 'Spending by category', cols: ['Category', 'Spent'], rows: byCat('out').map(([id, v]) => [catName(id), mo(v)]) },
      { title: 'Income by category', cols: ['Category', 'Received'], rows: byCat('in').map(([id, v]) => [catName(id), mo(v)]) },
      { title: 'By person', cols: ['Person', 'In', 'Out'], rows: [...H.list('members').map(m => m.id), ''].map(id => [id ? name(id) : 'Household', mo(sum(tx.filter(x => x.memberId === id), 'in')), mo(sum(tx.filter(x => x.memberId === id), 'out'))]).filter(r => +r[1].v || +r[2].v) },
      { title: 'Money from calendar events', cols: ['Event', 'Times', 'Income', 'Cost'], rows: Object.entries(evTx).sort((a, b) => b[1].i + b[1].o - a[1].i - a[1].o).map(([k, v]) => [k, String(v.n), mo(v.i), mo(v.o)]) },
      ...(n > 45 ? [{ title: 'By month', cols: ['Month', 'In', 'Out', 'Net'], rows: Object.entries(months).sort().map(([k, v]) => [H.pd(k + '-01').toLocaleDateString('en-US', { month:'short', year:'numeric' }), mo(v.i), mo(v.o), mo(v.i - v.o)]) }] : []),
      { title: 'Largest expenses', cols: ['Date', 'What', 'Category', 'Amount'], rows: top(tx.filter(x => x.type === 'out').sort((a, b) => b.amount - a.amount), 10).map(x => [H.fmtDate(x.date), x.note || '', catName(x.cat), mo(x.amount)]) },
    ] };
};

R.groceries = (f, t) => {
  const gc = new Set(H.list('categories').filter(c => /grocer/i.test(c.name)).map(c => c.id));
  const trips = H.list('transactions').filter(x => x.type === 'out' && inR(x.date, f, t) && (gc.has(x.cat) || /grocer/i.test(x.note || '')));
  const bought = H.db.groceries.filter(g => g.del && inR(tsDate(g.u), f, t)), open = H.list('groceries'), spent = trips.reduce((a, x) => a + x.amount, 0);
  const freq = {}; bought.forEach(g => freq[g.name.toLowerCase()] = (freq[g.name.toLowerCase()] || 0) + (+g.qty || 1));
  const byWeek = {}; trips.forEach(x => { const k = H.weekRange(x.date)[0]; byWeek[k] = (byWeek[k] || 0) + x.amount; });
  const meals = H.list('meals').filter(m => H.mealText(m) && inR(m.date, f, t));
  return { summary: [['Spent on groceries', H.canSeeMoney() ? H.money(spent) : 'Hidden'], ['Trips', trips.length], ['Items bought', bought.length], ['On the list now', open.length]],
    tables: [
      { title: 'Most bought items', cols: ['Item', 'Quantity'], rows: top(Object.entries(freq).sort((a, b) => b[1] - a[1]), 12).map(([k, v]) => [k, String(v)]) },
      ...(H.canSeeMoney() ? [{ title: 'Grocery spending by week', cols: ['Week of', 'Spent'], rows: Object.entries(byWeek).sort().map(([k, v]) => [H.fmtDate(k), mo(v)]) }] : []),
      { title: 'Meals planned', cols: ['Date', 'Meal'], rows: meals.sort((a, b) => a.date.localeCompare(b.date)).map(m => [H.fmtDate(m.date) + ((m.slot || 'dinner') === 'dinner' ? '' : ' (' + m.slot + ')'), H.mealText(m)]) },
      { title: 'Still to buy', cols: ['Item', 'Aisle', 'Qty'], rows: open.map(g => [g.name, g.aisle || '', String(g.qty || 1)]) },
    ] };
};

R.goals = () => {
  const gs = H.list('goals'), today = H.today(), cat = g => H.gcat(g), label = { financial:'Financial', purchase:'Big purchase', family:'Family' };
  return { summary: [['Goals', gs.length], ['Reached', gs.filter(g => g.current >= g.target && g.target).length], ['Saved toward goals', H.canSeeMoney() ? H.money(gs.filter(g => g.kind === 'money').reduce((a, g) => a + (+g.current || 0), 0)) : 'Hidden'], ['Monthly saving planned', H.canSeeMoney() ? H.money(gs.reduce((a, g) => a + (+g.monthly || 0), 0)) : 'Hidden']],
    tables: [
      { title: 'Goals', cols: ['Goal', 'Type', 'For', 'So far', 'Target', 'Progress', 'Finish by', 'Needed per month', 'Planned per month'], bar: 5, rows: gs.map(g => { const left = Math.max(0, g.target - g.current), mths = g.due ? Math.max(1, (H.pd(g.due) - H.pd(today)) / 864e5 / 30.4) : 0; return [g.title, label[cat(g)], g.memberId ? name(g.memberId) : 'Family', String(g.current), String(g.target), pct(g.target ? g.current / g.target * 100 : 0), g.due ? H.fmtDate(g.due, { month:'short', day:'numeric', year:'numeric' }) : '', mths && left && g.kind === 'money' ? mo(left / mths) : '', +g.monthly ? mo(+g.monthly) : '']; }) },
      { title: 'Savings added', cols: ['Date', 'Goal', 'Amount', 'Note'], rows: H.list('contribs').sort((a, b) => b.date.localeCompare(a.date)).slice(0, 20).map(c => [H.fmtDate(c.date), (H.get('goals', c.goalId) || {}).title || '', mo(c.amount), c.note || '']) },
      { title: 'Projects', cols: ['Project', 'Lead', 'Steps done', 'Progress', 'Due'], bar: 3, rows: H.list('projects').map(p => { const ts = H.list('tasks').filter(x => x.projectId === p.id), d = ts.filter(x => x.done).length; return [p.title, name(p.memberId), `${d} of ${ts.length}`, pct(ts.length ? d / ts.length * 100 : 0), p.due ? H.fmtDate(p.due) : '']; }) },
    ] };
};

R.ideas = (f, t) => {
  const l = H.list('suggestions').filter(x => inR(tsDate(x.u), f, t)), by = s => l.filter(x => (x.status || 'open') === s).length;
  const people = [...new Set(l.map(x => x.byName || 'Someone'))];
  return { summary: [['Suggestions', l.length], ['Approved', by('approved')], ['Not now', by('declined')], ['Waiting', by('open')]],
    tables: [
      { title: 'By person', cols: ['Person', 'Sent', 'Approved'], rows: people.map(p => [p, String(l.filter(x => (x.byName || 'Someone') === p).length), String(l.filter(x => (x.byName || 'Someone') === p && x.status === 'approved').length)]) },
      { title: 'All suggestions', cols: ['Date', 'Kind', 'From', 'Suggestion', 'Status', 'Reply'], rows: l.sort((a, b) => b.u - a.u).map(x => [H.fmtDate(tsDate(x.u)), x.kind || '', x.byName || '', x.text, x.status || 'open', x.reply || '']) },
    ] };
};

/* ---------- presets, rendering, export ---------- */
const PRESETS = () => { const t = H.today(), d = H.pd(t), y = d.getFullYear(), m = d.getMonth(), [wf, wt] = H.weekRange(t), lm = new Date(y, m - 1, 1);
  return { week:['This week', wf, wt], lastweek:['Last week', H.addDaysS(wf, -7), H.addDaysS(wf, -1)], month:['This month', ...H.monthRange(t)], lastmonth:['Last month', H.ymd(lm), H.ymd(new Date(y, m, 0))], d30:['Last 30 days', H.addDaysS(t, -29), t], year:['This year', `${y}-01-01`, `${y}-12-31`], custom:['Custom dates', t, t] }; };
const cell = c => (c && typeof c === 'object') ? c.t : c;
const html = rep => `<div class="rsum">${rep.summary.map(([l, v]) => `<div><div class="muted small">${e(l)}</div><div class="rv num">${e(v)}</div></div>`).join('')}</div>` +
  rep.tables.map(tb => `<h3 class="rtitle">${e(tb.title)}</h3>` + (tb.rows.length ? (() => {
    const max = tb.bar != null ? Math.max(1, ...tb.rows.map(r => +r[tb.bar].v || 0)) : 0;
    return `<div class="rwrap"><table class="rt"><thead><tr>${tb.cols.map((c, i) => `<th scope="col" ${i ? 'class="n"' : ''}>${e(c)}</th>`).join('')}${tb.bar != null ? '<th aria-hidden="true"></th>' : ''}</tr></thead><tbody>${tb.rows.map(r => `<tr>${r.map((c, i) => i ? `<td class="n num">${e(cell(c))}</td>` : `<th scope="row">${e(cell(c))}</th>`).join('')}${tb.bar != null ? `<td class="rb"><div class="bar"><i style="width:${Math.min(100, (+r[tb.bar].v || 0) / Math.max(max, 100) * 100)}%"></i></div></td>` : ''}</tr>`).join('')}</tbody></table></div>`; })() : '<p class="muted small">Nothing to show for this period.</p>')).join('');
const csv = (title, range, rep) => {
  const q = c => { const v = c && typeof c === 'object' ? c.v : c; return /[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : v; };
  return [`Hearth report: ${title}`, range, '', ...rep.summary.map(([l, v]) => [q(l), q(v)].join(',')), '', ...rep.tables.flatMap(tb => [q(tb.title), tb.cols.map(q).join(','), ...tb.rows.map(r => r.map(q).join(',')), ''])].join('\n');
};

/** Open the report for a section. */
H.openReport = (section, modal) => {
  if (!R[section]) return;
  const P = PRESETS(), ranged = !H.noRange.has(section), sel = H.prefs.reportRange || 'month';
  const d = modal({ title: `${H.REPORTS[section]} report`, noSave: true, body: `${ranged ? `<div class="row" style="align-items:end"><label class="f"><span>Period</span><select data-rp>${Object.entries(P).map(([k, v]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${v[0]}</option>`).join('')}</select></label><label class="f" data-cust><span>From</span><input type="date" data-rf></label><label class="f" data-cust><span>To</span><input type="date" data-rt></label></div>` : ''}<div data-rep></div>`,
    buttons: [{ label: 'Download CSV', cls: '', fn: () => { out(true); return false; } }, ...(window.HearthNative ? [] : [{ label: 'Print or save as PDF', cls: '', fn: () => { out(false); return false; } }])] });
  d.classList.add('wide');
  let cur;
  const range = () => { if (!ranged) return ['', '', 'Current position']; const k = d.querySelector('[data-rp]').value, p = PRESETS()[k]; let f = p[1], t = p[2];
    d.querySelectorAll('[data-cust]').forEach(x => x.style.display = k === 'custom' ? '' : 'none');
    if (k === 'custom') { f = d.querySelector('[data-rf]').value || f; t = d.querySelector('[data-rt]').value || t; if (t < f) [f, t] = [t, f]; }
    return [f, t, `${p[0]}: ${H.fmtDate(f, { month:'short', day:'numeric', year:'numeric' })} to ${H.fmtDate(t, { month:'short', day:'numeric', year:'numeric' })}`]; };
  let label = '';
  const draw = () => { const [f, t, l] = range(); label = l; cur = R[section](f, t); d.querySelector('[data-rep]').innerHTML = `<p class="muted small" style="margin-bottom:10px">${e(l)}</p>` + html(cur); };
  const out = isCsv => {
    if (isCsv) { const text = csv(H.REPORTS[section], label, cur), name = `hearth-${section}-report-${H.today()}.csv`;
      if (window.HearthNative) return HearthNative.save(name, text);
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type:'text/csv' })); a.download = name; a.click(); return; }
    const pa = document.createElement('div'); pa.id = 'printarea'; pa.innerHTML = `<h1>${e(H.cfg.name || 'Hearth')}: ${e(H.REPORTS[section])} report</h1><p>${e(label)}</p>${html(cur)}`;
    document.body.append(pa); document.body.classList.add('printing'); window.print(); document.body.classList.remove('printing'); pa.remove();
  };
  d.addEventListener('change', ev => { if (ev.target.matches('[data-rp]')) { H.prefs.reportRange = ev.target.value; H.savePrefs(); } draw(); });
  draw();
};
})();
