#!/usr/bin/env node
/* Hearth server: accounts, encrypted storage, per-household sync, and the web app itself. No dependencies.

   Security model
   - Passwords: scrypt with a per-user salt. Only the hash is stored.
   - Sessions: random 256-bit tokens; only their SHA-256 is stored. Sent as "Authorization: Bearer".
   - Data at rest: the whole store is encrypted with AES-256-GCM using a key derived (scrypt) from HEARTH_SECRET.
   - In transit: run behind HTTPS (see deploy/Caddyfile). With NODE_ENV=production plain HTTP requests are refused.
   - Household codes only work for signed-in people, or when creating an account. Wrong guesses are rate limited.

   Run:  HEARTH_SECRET="a long random string" node server/server.js */
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const PORT = +process.env.PORT || 8787, HOST = process.env.HOST || '0.0.0.0';
const PROD = process.env.NODE_ENV === 'production', TRUST_PROXY = process.env.TRUST_PROXY === '1';
const DATA = process.env.DATA || path.join(__dirname, PROD ? 'data.enc' : 'data.dev');
const SECRET = process.env.HEARTH_SECRET || '';
const WEB = path.join(__dirname, '..', 'web');
const COLS = ['members','events','jobs','needs','logs','tasks','projects','goals','categories','transactions','groceries','meals','comments','suggestions','chat','recurring','contribs','recipes','occasions','files','photos','checkins','pings','kidcfg','kidstats','settings'];
const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript', '.css':'text/css', '.woff2':'font/woff2', '.json':'application/json', '.webmanifest':'application/manifest+json', '.svg':'image/svg+xml', '.png':'image/png' };
const DAY = 864e5;

if (PROD && SECRET.length < 24) { console.error('Refusing to start: set HEARTH_SECRET to a random string of at least 24 characters (openssl rand -base64 48).'); process.exit(1); }
if (!SECRET) console.warn('WARNING: no HEARTH_SECRET set. Data is stored unencrypted. Fine for trying it out, not for real use.');

/* ---------- encrypted store ---------- */
let store = { users: {}, sessions: {}, houses: {} }, salt = crypto.randomBytes(16), dirty = false;
const keyFor = s => crypto.scryptSync(SECRET, s, 32);
let key = SECRET ? keyFor(salt) : null;
try {
  const raw = fs.readFileSync(DATA, 'utf8'), f = JSON.parse(raw);
  if (f.enc) {
    if (!SECRET) throw new Error('This data file is encrypted. Set HEARTH_SECRET to the same value used before.');
    salt = Buffer.from(f.salt, 'base64'); key = keyFor(salt);
    const d = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(f.iv, 'base64')); d.setAuthTag(Buffer.from(f.tag, 'base64'));
    store = JSON.parse(Buffer.concat([d.update(Buffer.from(f.data, 'base64')), d.final()]).toString());
  } else store = f;
} catch (e) { if (e.code !== 'ENOENT') { console.error('Could not open the data file:', e.message); process.exit(1); } }
const persist = () => {
  const json = JSON.stringify(store); let out = json;
  if (key) { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key, iv), data = Buffer.concat([c.update(json), c.final()]);
    out = JSON.stringify({ enc: 1, salt: salt.toString('base64'), iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), data: data.toString('base64') }); }
  fs.writeFileSync(DATA + '.tmp', out, { mode: 0o600 }); fs.renameSync(DATA + '.tmp', DATA); dirty = false;
};
setInterval(() => { if (dirty) persist(); }, 1500);

/* ---------- attachments: one encrypted file per upload, next to the data file or in CONTENT_DIR ---------- */
const OLD_FILES = path.join(path.dirname(path.resolve(DATA)), 'files');
const CONTENT = process.env.CONTENT_DIR ? path.resolve(process.env.CONTENT_DIR) : '';
const FILES = CONTENT ? path.join(CONTENT, 'files') : OLD_FILES;
// The marker file proves the drive is really mounted: without it uploads would silently fill the disk underneath.
const contentReady = () => !CONTENT || fs.existsSync(path.join(CONTENT, '.hearth-content'));
if (!contentReady()) console.warn(`WARNING: ${CONTENT} has no .hearth-content file (drive not mounted?). Uploads are refused until it does.`);
// Files uploaded before CONTENT_DIR was set stay where they are and are still served.
const filePath = (code, id) => { const p = path.join(FILES, code, id); return fs.existsSync(p) ? p : path.join(OLD_FILES, code, id); };
const INLINE = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf']);
const MAX_FILE = 6e6, MAX_HOUSE = 1.5e9;
const fileDir = code => path.join(FILES, code);
const putFile = (code, id, meta, buf) => {
  fs.mkdirSync(fileDir(code), { recursive: true, mode: 0o700 });
  const head = Buffer.from(JSON.stringify(meta) + '\n'), plain = Buffer.concat([head, buf]);
  let out = plain;
  if (key) { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key, iv), d = Buffer.concat([c.update(plain), c.final()]); out = Buffer.concat([iv, c.getAuthTag(), d]); }
  fs.writeFileSync(path.join(fileDir(code), id), out, { mode: 0o600 });
};
const getFile = (code, id) => {
  let raw; try { raw = fs.readFileSync(filePath(code, id)); } catch { return null; }
  if (key) { const d = crypto.createDecipheriv('aes-256-gcm', key, raw.subarray(0, 12)); d.setAuthTag(raw.subarray(12, 28)); raw = Buffer.concat([d.update(raw.subarray(28)), d.final()]); }
  const nl = raw.indexOf(10); return { meta: JSON.parse(raw.subarray(0, nl).toString()), buf: raw.subarray(nl + 1) };
};
const dirBytes = d => { try { return fs.readdirSync(d).reduce((n, f) => n + fs.statSync(path.join(d, f)).size, 0); } catch { return 0; } };
const houseBytes = code => dirBytes(fileDir(code)) + (CONTENT ? dirBytes(path.join(OLD_FILES, code)) : 0);
setInterval(() => { const n = Date.now(); for (const [k, s] of Object.entries(store.sessions)) if (s.exp < n) { delete store.sessions[k]; dirty = true; } }, 3600e3);
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { if (dirty) persist(); process.exit(); });

/* ---------- helpers ---------- */
const merge = (a, b) => {
  const out = {};
  for (const c of COLS) {
    const m = new Map();
    for (const r of (a[c] || [])) if (r && r.id) m.set(r.id, r);
    for (const r of (b[c] || [])) if (r && r.id) { const o = m.get(r.id); if (!o || (r.u || 0) > (o.u || 0)) m.set(r.id, r); }
    out[c] = [...m.values()];
  }
  return out;
};
/* ---------- roles ---------- */
// admin: parents. adult: full use, cannot manage people. kid: tasks, groceries and time logs, no money. viewer: read-only (wall display).
const ROLES = ['admin', 'adult', 'kid', 'viewer'];
const WRITE = { admin: COLS, adult: COLS.filter(c => c !== 'members'), kid: ['tasks', 'logs', 'groceries', 'goals', 'comments', 'suggestions', 'chat', 'files', 'photos', 'checkins', 'kidstats'], viewer: [] };
const STAMPED = ['comments', 'suggestions', 'chat', 'checkins', 'pings']; // posts carry the author; the server sets it so names cannot be faked
const HIDDEN = { admin: [], adult: [], kid: ['transactions', 'categories', 'jobs', 'recurring', 'contribs'], viewer: ['transactions', 'categories', 'jobs', 'recurring', 'contribs', 'checkins', 'pings', 'kidcfg', 'kidstats'] };
for (const h of Object.values(store.houses)) h.members = h.members.map((m, i) => typeof m === 'string' ? { uid: m, role: i === 0 ? 'admin' : 'kid' } : m);
const roleOf = (h, uid) => (h.members.find(m => m.uid === uid) || {}).role;
const COLOR = /^#[0-9a-fA-F]{6}$/;
/** What a role is allowed to see: money records and pay figures are removed for kid and viewer. */
const view = (db, role, uid) => {
  const out = {};
  for (const c of COLS) out[c] = HIDDEN[role].includes(c) ? [] : db[c] || [];
  // Money goals and big purchases are for adults; kids and displays see family goals only.
  if (role === 'kid') { out.checkins = out.checkins.filter(r => r.by === uid); out.pings = out.pings.filter(r => r.to === uid); out.kidcfg = out.kidcfg.filter(r => r.for === uid); out.kidstats = out.kidstats.filter(r => r.for === uid); }   // a child sees only their own check-ins and the pings sent to them
  if (HIDDEN[role].length) out.goals = out.goals.filter(g => (g.category || (g.kind === 'money' ? 'financial' : 'family')) === 'family');
  if (HIDDEN[role].length) out.events = out.events.map(e => ({ ...e, income: '', expense: '', cat: '', jobId: '' }));
  return out;
};
const apply = (h, incoming, role, user) => {
  const sub = {};
  for (const c of WRITE[role]) {
    let list = incoming[c] || [];
    if (c === 'kidstats') list = list.filter(r => r && typeof r === 'object').slice(0, 1).map(r => ({ ...r, id: 'st-' + user.id, for: user.id, installed: (r.installed || []).slice(0, 400), usage: Object.fromEntries(Object.entries(r.usage || {}).sort().slice(-8)) }));   // a device reports only about itself: one record per account
    if (c === 'members') list = list.map(r => r && !COLOR.test(r.color || '') ? { ...r, color: '#64748B' } : r);
    if (STAMPED.includes(c)) {
      const have = new Map((h.db[c] || []).map(r => [r.id, r]));
      list = list.flatMap(r => {
        if (!r || !r.id) return [];
        const old = have.get(r.id);
        if (old) return role === 'kid' ? [] : [{ ...r, by: old.by, byName: old.byName }];   // kids can post, not edit what is already there
        const fresh = { ...r, by: user.id, byName: user.name, del: false };
        if (c === 'suggestions') { fresh.status = 'open'; fresh.reply = ''; }
        if (c === 'checkins') {   // a location must be a real position; text is trimmed
          const lat = +r.lat, lon = +r.lon;
          if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) return [];
          Object.assign(fresh, { lat, lon, acc: Math.max(0, Math.round(+r.acc || 0)), place: clean(r.place).slice(0, 40), note: clean(r.note).slice(0, 140), re: clean(r.re).slice(0, 20) });
        }
        if (c === 'pings') { fresh.to = clean(r.to).slice(0, 120); fresh.force = !!r.force; }
        return [fresh];
      });
    }
    sub[c] = list;
  }
  h.db = merge(h.db, sub);
  for (const c of ['checkins', 'pings']) h.db[c] = h.db[c].filter(r => Date.now() - (r.u || 0) < 30 * DAY);   // locations are kept for 30 days
};
const admins = h => h.members.filter(m => m.role === 'admin').length;
const roles = u => Object.fromEntries(u.houses.map(c => [c, store.houses[c] ? roleOf(store.houses[c], u.id) : 'kid']));
const checkNew = (body, res) => {
  const name = body.name = String(body.name || '').trim().slice(0, 60), id = body.email = String(body.email || '').trim().toLowerCase().slice(0, 120), pw = String(body.password || '');
  if (!name || !/^\S{3,}$/.test(id)) { err(res, 400, 'Enter a name and an email or username (no spaces).'); return false; }
  if (pw.length < 10) { err(res, 400, 'Choose a password with at least 10 characters.'); return false; }
  if (store.users[id]) { err(res, 409, 'That email or username is already taken.'); return false; }
  return true;
};
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const hashPw = (pw, salt) => crypto.scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1 });
const DUMMY = { salt: crypto.randomBytes(16), hash: hashPw('dummy', Buffer.alloc(16)) };
const newCode = () => { for (;;) { const c = String(crypto.randomInt(0, 1000000)).padStart(6, '0'); if (!store.houses[c]) return c; } };
const clean = s => String(s || '').trim();
const pub = u => ({ id: u.id, name: u.name, email: u.email, houses: u.houses, roles: roles(u) });

// Failure counters: [timestamps]. Used for logins, and for wrong household codes.
const pairs = new Map();
const fails = new Map();
const failCount = (k, win) => (fails.get(k) || []).filter(t => Date.now() - t < win).length;
const fail = (k, win) => fails.set(k, [...(fails.get(k) || []).filter(t => Date.now() - t < win), Date.now()]);
setInterval(() => { for (const [k, v] of fails) if (!v.some(t => Date.now() - t < 36e5)) fails.delete(k); }, 36e5);

const SEC = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY', 'Cross-Origin-Opener-Policy': 'same-origin',
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://tile.openstreetmap.org; font-src 'self'; connect-src *; frame-ancestors 'none'; base-uri 'none'; form-action 'self'" };
if (PROD) SEC['Strict-Transport-Security'] = 'max-age=63072000; includeSubDomains';
const send = (res, code, body, type = 'application/json') => {
  res.writeHead(code, { ...SEC, 'Content-Type': type, 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,POST,PUT,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
};
const readBody = req => new Promise((ok, no) => {
  let n = 0; const chunks = [];
  req.on('data', c => { n += c.length; if (n > 9e6) { no(new Error('That upload is too large.')); req.destroy(); } else chunks.push(c); });
  req.on('end', () => { try { ok(JSON.parse(Buffer.concat(chunks).toString() || '{}')); } catch { no(new Error('Bad request.')); } });
});
const auth = req => { const m = (req.headers.authorization || '').match(/^Bearer ([\w-]{20,})$/); if (!m) return null; const s = store.sessions[sha(m[1])]; if (!s || s.exp < Date.now()) return null; return store.users[s.uid] || null; };
const session = u => { const t = crypto.randomBytes(32).toString('base64url'); store.sessions[sha(t)] = { uid: u.id, exp: Date.now() + 90 * DAY }; dirty = true; return t; };
const err = (res, code, msg) => send(res, code, { error: msg });

http.createServer(async (req, res) => {
  const ip = (TRUST_PROXY && (req.headers['x-forwarded-for'] || '').split(',').pop().trim()) || req.socket.remoteAddress, url = new URL(req.url, 'http://x');
  if (req.method === 'OPTIONS') return send(res, 204, '');
  if (PROD && TRUST_PROXY && req.headers['x-forwarded-proto'] !== 'https') return err(res, 403, 'Use https.');
  try {
    const p = url.pathname;
    if (p.startsWith('/api/')) {
      const body = req.method === 'GET' ? {} : await readBody(req);
      if (p === '/api/status') return send(res, 200, { users: Object.keys(store.users).length, openSignup: process.env.HEARTH_OPEN_SIGNUP === '1', encrypted: !!key });

      if (p === '/api/register' && req.method === 'POST') {
        if (failCount('reg:' + ip, 36e5) >= 20) return err(res, 429, 'Too many tries. Wait an hour and try again.');
        const name = clean(body.name).slice(0, 60), email = clean(body.email).toLowerCase().slice(0, 120), pw = String(body.password || ''), code = clean(body.code);
        if (!checkNew({ name, email, password: pw }, res)) return;
        const first = !Object.keys(store.users).length, house = code && store.houses[code];
        if (!first && process.env.HEARTH_OPEN_SIGNUP !== '1' && !house) { fail('reg:' + ip, 36e5); return err(res, 403, code ? 'No household has that code.' : 'New accounts need a household code from someone already in the household.'); }
        const s = crypto.randomBytes(16), u = { id: email, name, email, salt: s.toString('base64'), hash: hashPw(pw, s).toString('base64'), houses: [], made: Date.now(), admin: first };
        store.users[email] = u;
        if (house) { u.houses.push(code); house.members.push({ uid: email, role: 'kid' }); } // new joiners start with the least access; a parent can promote them
        dirty = true; return send(res, 200, { token: session(u), user: pub(u) });
      }
      if (p === '/api/login' && req.method === 'POST') {
        const email = clean(body.email).toLowerCase(), pw = String(body.password || '');
        if (failCount('login:' + ip, 9e5) >= 30 || failCount('acct:' + email, 9e5) >= 8) return err(res, 429, 'Too many failed sign-ins. Wait 15 minutes and try again.');
        const u = store.users[email], s = u ? Buffer.from(u.salt, 'base64') : DUMMY.salt, h = hashPw(pw, s), good = u ? Buffer.from(u.hash, 'base64') : DUMMY.hash;
        if (!u || !crypto.timingSafeEqual(h, good)) { fail('login:' + ip, 9e5); fail('acct:' + email, 9e5); return err(res, 401, 'That email and password do not match.'); }
        fails.delete('acct:' + email); return send(res, 200, { token: session(u), user: pub(u) });
      }

      /* Pair a TV: the TV enters the household code and shows a short pairing code; a parent approves it from a signed-in device.
         The household code alone never signs anything in. Pairings live in memory for ten minutes and are never saved. */
      if (p === '/api/pair/start' && req.method === 'POST') {
        const code = clean(body.code);
        if (failCount('pair:' + ip, 36e5) >= 30) return err(res, 429, 'Too many tries. Wait an hour and try again.');
        fail('pair:' + ip, 36e5);
        if (!/^\d{6}$/.test(code) || !store.houses[code]) return err(res, 404, 'No household has that code. Check the six digits and try again.');
        for (const [k, v] of pairs) if (v.exp < Date.now()) pairs.delete(k);
        if (pairs.size >= 50) return err(res, 429, 'Too many pairings are waiting. Try again in a few minutes.');
        let pin; do { pin = String(crypto.randomInt(0, 1000000)).padStart(6, '0'); } while ([...pairs.values()].some(v => v.pin === pin));
        const id = crypto.randomBytes(12).toString('hex'), secret = crypto.randomBytes(24).toString('base64url');
        pairs.set(id, { pin, code, secret: sha(secret), exp: Date.now() + 10 * 60e3, done: null });
        return send(res, 200, { id, secret, pin, ttl: 10 * 60e3 });
      }
      if (p === '/api/pair/poll' && req.method === 'POST') {
        const v = pairs.get(clean(body.id));
        if (v && v.exp < Date.now()) pairs.delete(clean(body.id));
        if (!v || v.exp < Date.now() || v.secret !== sha(String(body.secret || ''))) return err(res, 410, 'That pairing code expired. Start again.');
        if (!v.done) return send(res, 200, { status: 'pending' });
        pairs.delete(clean(body.id)); return send(res, 200, { status: 'ok', ...v.done });
      }

      const user = auth(req);
      if (!user) return err(res, 401, 'Sign in to continue.');
      if (p === '/api/logout' && req.method === 'POST') { delete store.sessions[sha(req.headers.authorization.slice(7))]; dirty = true; return send(res, 200, {}); }
      if (p === '/api/me') return send(res, 200, { user: pub(user) });
      if (p === '/api/password' && req.method === 'POST') {
        const old = String(body.old || ''), nw = String(body.password || '');
        if (!crypto.timingSafeEqual(hashPw(old, Buffer.from(user.salt, 'base64')), Buffer.from(user.hash, 'base64'))) return err(res, 403, 'Your current password is not right.');
        if (nw.length < 10) return err(res, 400, 'Choose a password with at least 10 characters.');
        const s = crypto.randomBytes(16); user.salt = s.toString('base64'); user.hash = hashPw(nw, s).toString('base64');
        const keep = sha(req.headers.authorization.slice(7)); for (const [k, v] of Object.entries(store.sessions)) if (v.uid === user.id && k !== keep) delete store.sessions[k];
        dirty = true; return send(res, 200, {});
      }
      if (p === '/api/household' && req.method === 'POST') {
        const code = newCode(); store.houses[code] = { name: clean(body.name).slice(0, 60), made: Date.now(), members: [{ uid: user.id, role: 'admin' }], db: merge({}, body.db || {}) };
        user.houses.push(code); dirty = true; return send(res, 200, { code, role: 'admin' });
      }
      if (p === '/api/join' && req.method === 'POST') {
        const code = clean(body.code), k = 'join:' + user.id;
        if (failCount(k, 36e5) >= 10 || failCount('join:' + ip, 36e5) >= 20) return err(res, 429, 'Too many wrong codes. Try again in an hour.');
        const h = /^\d{6}$/.test(code) && store.houses[code];
        if (!h) { fail(k, 36e5); fail('join:' + ip, 36e5); return err(res, 404, 'No household has that code. Check the six digits and try again.'); }
        if (!roleOf(h, user.id)) { h.members.push({ uid: user.id, role: 'kid' }); user.houses.push(code); dirty = true; }
        const role = roleOf(h, user.id); return send(res, 200, { code, name: h.name, role, db: view(h.db, role, user.id) });
      }
      const m = p.match(/^\/api\/h\/(\d{6})(?:\/(people|role|remove|user|board|notify|pair|file))?(?:\/([a-f0-9]{16}))?$/);
      if (m) {
        const h = store.houses[m[1]], role = h && roleOf(h, user.id);
        if (!role) return err(res, 404, 'This household is not available to your account.');
        const sub = m[2];
        if (!sub) {
          if (req.method === 'GET') { const only = url.searchParams.get('only'), db = view(h.db, role, user.id); return send(res, 200, { name: h.name, role, db: only ? Object.fromEntries(only.split(',').filter(k => k in db).map(k => [k, db[k]])) : db }); }   // ?only=a,b lets a small client fetch just those collections
          if (req.method === 'PUT') { if (role === 'viewer') return err(res, 403, 'This account can view the household but not change it.'); apply(h, body.db || {}, role, user); dirty = true; return send(res, 200, { name: h.name, role, db: view(h.db, role, user.id) }); }
        }
        if (sub === 'board' && req.method === 'GET') {   // plain-HTML board for tiny displays (Pi Zero); renews the display's sign-in while it polls
          const tok = (req.headers.authorization || '').slice(7), ses = store.sessions[sha(tok)];
          if (ses && ses.exp - Date.now() < 60 * DAY) { ses.exp = Date.now() + 90 * DAY; dirty = true; }
          return send(res, 200, require('./board').render(view(h.db, role, user.id), h.name, { tz: url.searchParams.get('tz'), refresh: url.searchParams.get('refresh') }), 'text/html; charset=utf-8');
        }
        if (sub === 'file') {   // attachments for events, tasks, projects and so on
          if (req.method === 'POST' && !m[3]) {
            if (role === 'viewer') return err(res, 403, 'This account can view the household but not change it.');
            const buf = Buffer.from(String(body.data || ''), 'base64'), name = clean(body.name).slice(0, 120) || 'file';
            if (!buf.length || buf.length > MAX_FILE) return err(res, 413, 'Files can be up to 6 MB.');
            if (!contentReady()) return err(res, 503, 'The storage drive is not connected. Try again once it is.');
            if (houseBytes(m[1]) + buf.length > MAX_HOUSE) return err(res, 413, 'This household has used up its file space. Delete some attachments first.');
            const id = crypto.randomBytes(8).toString('hex'), type = INLINE.has(body.type) ? body.type : 'application/octet-stream';
            putFile(m[1], id, { name, type, by: user.id }, buf); return send(res, 200, { id, name, type, size: buf.length });
          }
          if (!m[3]) return err(res, 404, 'Not found');
          if (req.method === 'POST' && body.delete) {
            if (role === 'viewer') return err(res, 403, 'This account can view the household but not change it.');
            const f = getFile(m[1], m[3]); if (f && role === 'kid' && f.meta.by !== user.id) return err(res, 403, 'You can only remove files you added.');
            try { fs.unlinkSync(filePath(m[1], m[3])); } catch {} return send(res, 200, { ok: true });
          }
          if (req.method === 'GET') {
            const f = getFile(m[1], m[3]); if (!f) return err(res, 404, 'That file is no longer on the server.');
            res.writeHead(200, { ...SEC, 'Content-Type': f.meta.type, 'Content-Length': f.buf.length, 'Content-Disposition': (INLINE.has(f.meta.type) ? 'inline' : 'attachment') + '; filename="' + f.meta.name.replace(/[^\w. -]/g, '_') + '"', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'private, max-age=86400' });
            return res.end(f.buf);
          }
          return err(res, 404, 'Not found');
        }
        if (sub === 'notify' && req.method === 'GET') {   // what the Android app should alert about; the app polls this and remembers what it has shown
          const q = k => url.searchParams.get(k);
          return send(res, 200, require('./notify').build(view(h.db, role, user.id), role, user, { tz: q('tz'), chat: q('chat') === '1', sug: q('sug') === '1', ev: q('ev'), tasks: q('tasks') === '1', brief: q('brief') === '1', next: q('next') === '1', wx: q('wx') }));
        }
        if (role !== 'admin') return err(res, 403, 'Only a parent (admin) can manage accounts.');
        if (sub === 'pair' && req.method === 'POST') {   // a parent approves the pairing code shown on a TV; it becomes a view-only Display account
          const k = 'pairpin:' + user.id;
          if (failCount(k, 36e5) >= 10) return err(res, 429, 'Too many wrong pairing codes. Try again in an hour.');
          const pin = clean(body.pin), v = [...pairs.values()].find(x => x.pin === pin && x.code === m[1] && x.exp > Date.now() && !x.done);
          if (!v) { fail(k, 36e5); return err(res, 404, 'No TV is waiting with that code. Check the six digits shown on the TV; they expire after ten minutes.'); }
          const s = crypto.randomBytes(16), id = 'tv-' + crypto.randomBytes(5).toString('hex'), u = { id, name: 'TV', email: id, salt: s.toString('base64'), hash: hashPw(crypto.randomBytes(24).toString('base64'), s).toString('base64'), houses: [m[1]], made: Date.now(), admin: false };
          store.users[id] = u; h.members.push({ uid: id, role: 'viewer' }); v.done = { token: session(u), user: pub(u) }; dirty = true;
          return send(res, 200, { ok: true });
        }
        const people = () => h.members.map(x => ({ uid: x.uid, role: x.role, name: (store.users[x.uid] || {}).name || x.uid, email: x.uid }));
        if (sub === 'people') return send(res, 200, { people: people() });
        const tgt = h.members.find(x => x.uid === body.uid);
        if (sub === 'role') {
          if (!tgt || !ROLES.includes(body.role)) return err(res, 400, 'Pick a person and a role.');
          if (tgt.role === 'admin' && body.role !== 'admin' && admins(h) < 2) return err(res, 400, 'A household needs at least one admin. Make someone else an admin first.');
          tgt.role = body.role; dirty = true; return send(res, 200, { people: people() });
        }
        if (sub === 'remove') {
          if (!tgt) return err(res, 400, 'Pick a person.');
          if (tgt.role === 'admin' && admins(h) < 2) return err(res, 400, 'A household needs at least one admin.');
          h.members = h.members.filter(x => x !== tgt); const u = store.users[tgt.uid]; if (u) u.houses = u.houses.filter(c => c !== m[1]);
          dirty = true; return send(res, 200, { people: people() });
        }
        if (sub === 'user') {   // a parent creates an account for a kid, partner or the TV display
          if (!ROLES.includes(body.role)) return err(res, 400, 'Pick a role.');
          if (!checkNew(body, res)) return;
          const s = crypto.randomBytes(16), u = { id: body.email, name: body.name, email: body.email, salt: s.toString('base64'), hash: hashPw(String(body.password), s).toString('base64'), houses: [m[1]], made: Date.now(), admin: false };
          store.users[u.id] = u; h.members.push({ uid: u.id, role: body.role }); dirty = true; return send(res, 200, { people: people() });
        }
      }
      return err(res, 404, 'Not found');
    }
    // static web app
    let f = decodeURIComponent(p); if (f.endsWith('/')) f += 'index.html';
    const file = path.normalize(path.join(WEB, f));
    if (!file.startsWith(WEB + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return send(res, 404, 'Not found', 'text/plain');
    res.writeHead(200, { ...SEC, 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    fs.createReadStream(file).pipe(res);
  } catch (e) { err(res, 400, e.message); }
}).listen(PORT, HOST, () => console.log(`Hearth is running on http://${HOST}:${PORT}  (${key ? 'encrypted' : 'UNENCRYPTED'} data: ${DATA})`));
