const test = require('node:test'), assert = require('node:assert/strict');
const { spawn } = require('node:child_process'), path = require('node:path'), os = require('node:os');

/* Kids launcher data: parents set rules, the child's device reports usage; each child sees only their own. */
test('kid config and device stats', async () => {
  const port = 19300 + Math.floor(Math.random() * 500), base = `http://127.0.0.1:${port}`;
  const srv = spawn('node', [path.join(__dirname, '../server/server.js')], { env: { ...process.env, PORT: String(port), DATA: path.join(os.tmpdir(), `kids-${port}.enc`), HEARTH_SECRET: '' }, stdio: 'ignore' });
  try {
    for (let i = 0; i < 40; i++) { try { await fetch(base + '/api/status'); break; } catch { await new Promise(r => setTimeout(r, 150)); } }
    const call = async (url, body, token, method) => { const r = await fetch(base + url, { method: method || (body ? 'POST' : 'GET'), headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { s: r.status, j: await r.json().catch(() => ({})) }; };
    const pw = 'a-long-test-password';
    const mom = (await call('/api/register', { name: 'Mom', email: 'mom', password: pw })).j;
    const code = (await call('/api/household', { name: 'T', db: {} }, mom.token)).j.code;
    for (const k of ['kid1', 'kid2']) await call(`/api/h/${code}/user`, { name: k, email: k, password: pw, role: 'kid' }, mom.token);
    const login = async u => (await call('/api/login', { email: u, password: pw })).j.token;
    const [t1, t2] = [await login('kid1'), await login('kid2')];
    const put = (tok, db) => call(`/api/h/${code}`, { db }, tok, 'PUT'), get = (tok, q = '') => call(`/api/h/${code}${q}`, null, tok).then(r => r.j.db);
    const now = Date.now();
    await put(mom.token, { kidcfg: [{ id: 'cfg-kid1', for: 'kid1', apps: [{ p: 'com.x', l: 'X', lim: 30 }], contacts: [{ n: 'Dad', t: '5551234' }], bed: { on: true, from: '21:00', to: '07:00' }, web: 'cloudflare', block: true, u: now }, { id: 'cfg-kid2', for: 'kid2', apps: [], contacts: [], u: now }] });
    await put(t1, { kidcfg: [{ id: 'cfg-kid1', for: 'kid1', apps: [{ p: 'evil', l: 'Everything', lim: 0 }], u: now + 5 }] });   // a child cannot change the rules
    await put(t1, { kidstats: [{ id: 'st-kid2', for: 'kid2', u: now, installed: [{ p: 'com.x', l: 'X' }], usage: { '2026-12-21': { 'com.x': 12 } } }] });   // and cannot report as someone else
    const d1 = await get(t1), dm = await get(mom.token);
    assert.deepEqual(d1.kidcfg.map(r => r.id), ['cfg-kid1']);
    assert.equal(d1.kidcfg[0].apps[0].p, 'com.x', 'the child cannot edit their own rules');
    assert.deepEqual([d1.kidcfg[0].bed.on, d1.kidcfg[0].web, d1.kidcfg[0].block], [true, 'cloudflare', true], 'the phone receives bedtime, web filter and call blocking settings')
    assert.deepEqual(d1.kidstats.map(r => r.id), ['st-kid1'], 'a device report is always filed under its own account');
    assert.deepEqual((await get(t2)).kidstats, [], 'a child cannot see another child\'s report');
    assert.deepEqual(dm.kidstats.map(r => r.for), ['kid1'], 'parents see the reports');
    assert.deepEqual(Object.keys(await get(t1, '?only=kidcfg,pings')).sort(), ['kidcfg', 'pings'], '?only= returns just those collections');
  } finally { srv.kill(); }
});
