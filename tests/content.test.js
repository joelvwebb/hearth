const test = require('node:test'), assert = require('node:assert');
const { spawn } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');

test('uploads go to CONTENT_DIR, old files still open, a missing marker refuses uploads', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hc-')), content = path.join(dir, 'drive');
  fs.mkdirSync(content);
  const port = 8850 + (process.pid % 100);
  const start = async env => {
    const p = spawn(process.execPath, [path.join(__dirname, '../server/server.js')], { env: { ...process.env, PORT: port, DATA: path.join(dir, 'd.enc'), HEARTH_SECRET: 'x'.repeat(32), ...env }, stdio: 'ignore' });
    for (let i = 0; i < 60; i++) { try { await fetch(`http://127.0.0.1:${port}/api/status`); return p; } catch { await new Promise(r => setTimeout(r, 100)); } }
    throw new Error('server did not start');
  };
  const stop = p => new Promise(r => { p.on('exit', r); p.kill('SIGTERM'); });
  let token, code;
  const call = async (url, body) => { const r = await fetch(`http://127.0.0.1:${port}${url}`, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body && JSON.stringify(body) }); return { s: r.status, b: (r.headers.get('content-type') || '').includes('json') ? await r.json() : await r.text() }; };
  const up = text => call(`/api/h/${code}/file`, { name: 'a.txt', data: Buffer.from(text).toString('base64') });

  let p = await start({});
  try {
    const reg = await call('/api/register', { name: 'P', email: 'parent1', password: 'password-123' });
    token = reg.b.token; code = (await call('/api/household', { name: 'H', db: {} })).b.code;
    const old = (await up('before')).b.id;
    await stop(p); p = await start({ CONTENT_DIR: content });
    assert.equal((await up('nope')).s, 503);
    fs.writeFileSync(path.join(content, '.hearth-content'), '');
    const id = (await up('after')).b.id;
    assert.ok(fs.existsSync(path.join(content, 'files', code, id)));
    assert.equal((await call(`/api/h/${code}/file/${id}`)).b, 'after');
    assert.equal((await call(`/api/h/${code}/file/${old}`)).b, 'before');
    await call(`/api/h/${code}/file/${old}`, { delete: true });
    assert.equal((await call(`/api/h/${code}/file/${old}`)).s, 404);
  } finally { p.kill(); fs.rmSync(dir, { recursive: true, force: true }); }
});
