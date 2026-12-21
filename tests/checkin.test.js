const test = require('node:test'), assert = require('node:assert/strict');
const { spawn } = require('node:child_process'), path = require('node:path'), os = require('node:os');

/* End to end against a real server: a child sees only their own check-ins and pings; a parent sees everyone's. */
test('check-in privacy and validation', async () => {
  const port = 18700 + Math.floor(Math.random() * 500), base = `http://127.0.0.1:${port}`;
  const srv = spawn('node', [path.join(__dirname, '../server/server.js')], { env: { ...process.env, PORT: String(port), DATA: path.join(os.tmpdir(), `ci-${port}.enc`), HEARTH_SECRET: '' }, stdio: 'ignore' });
  try {
    for (let i = 0; i < 40; i++) { try { await fetch(base + '/api/status'); break; } catch { await new Promise(r => setTimeout(r, 150)); } }
    const call = async (url, body, token, method) => { const r = await fetch(base + url, { method: method || (body ? 'POST' : 'GET'), headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { s: r.status, j: await r.json().catch(() => ({})) }; };
    const pw = 'a-long-test-password';
    const mom = (await call('/api/register', { name: 'Mom', email: 'mom', password: pw })).j;
    const code = (await call('/api/household', { name: 'T', db: {} }, mom.token)).j.code;
    for (const k of ['kid1', 'kid2']) assert.equal((await call(`/api/h/${code}/user`, { name: k, email: k, password: pw, role: 'kid' }, mom.token)).s, 200);
    const login = async u => (await call('/api/login', { email: u, password: pw })).j.token;
    const [t1, t2] = [await login('kid1'), await login('kid2')];
    const put = (tok, db) => call(`/api/h/${code}`, { db }, tok, 'PUT');
    const get = tok => call(`/api/h/${code}`, null, tok).then(r => r.j.db);
    const now = Date.now();
    await put(t1, { checkins: [{ id: 'a1', lat: 40.7, lon: -74, acc: 12, place: 'School', u: now }, { id: 'bad', lat: 999, lon: 0, u: now }] });
    await put(t2, { checkins: [{ id: 'b1', lat: 41, lon: -73, acc: 5, u: now }] });
    await put(mom.token, { pings: [{ id: 'p1', to: 'kid1', u: now }, { id: 'p2', to: 'kid2', u: now }] });
    const d1 = await get(t1), dm = await get(mom.token);
    assert.deepEqual(d1.checkins.map(c => c.id), ['a1'], 'a child sees only their own check-ins, and an impossible position is rejected');
    assert.deepEqual(d1.pings.map(p => p.id), ['p1'], 'a child sees only the pings sent to them');
    assert.equal(d1.checkins[0].by, 'kid1', 'the server stamps who checked in');
    assert.deepEqual(dm.checkins.map(c => c.id).sort(), ['a1', 'b1'], 'a parent sees every check-in');
    await put(t1, { pings: [{ id: 'fake', to: 'kid2', u: now }] });
    assert.ok(!(await get(mom.token)).pings.some(p => p.id === 'fake'), 'a child cannot send pings');
  } finally { srv.kill(); }
});
