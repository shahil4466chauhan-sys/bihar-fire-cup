// Bihar Fire Cup server. Koi npm install nahi chahiye, sirf Node.js 18+ chahiye.
// Chalane ke liye: node server.js
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

if (!ADMIN_PASSWORD) {
    throw new Error("ADMIN_PASSWORD environment variable is required");
}
const MAX_TEAMS = 12;
const PUBLIC_DIR = path.join(__dirname, 'public');
const DB_FILE = path.join(__dirname, 'data.json');

let db = { teams: [], results: [] };
try { db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); } catch (e) { /* pehli baar chal raha hai */ }
function save() {
  fs.writeFileSync(DB_FILE + '.tmp', JSON.stringify(db, null, 2));
  fs.renameSync(DB_FILE + '.tmp', DB_FILE);
}

const tokens = new Set();
const attempts = new Map(); // ip -> {n, t}

const TYPES = { '.html': 'text/html; charset=utf-8', '.png': 'image/png', '.css': 'text/css', '.js': 'text/javascript', '.ico': 'image/x-icon', '.svg': 'image/svg+xml' };

function send(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let b = '';
    req.on('data', c => { b += c; if (b.length > 100000) { reject(new Error('too big')); req.destroy(); } });
    req.on('end', () => { try { resolve(b ? JSON.parse(b) : {}); } catch (e) { reject(e); } });
  });
}
const clean = (s, n = 200) => String(s == null ? '' : s).trim().slice(0, n);
const sha = s => crypto.createHash('sha256').update(String(s)).digest();
const slotOf = uid => db.teams.findIndex(t => t.uid === uid) + 1;
const isAdmin = req => tokens.has(req.headers['x-token']);

async function api(req, res, url) {
  const route = req.method + ' ' + url.pathname;

  if (route === 'GET /api/status') return send(res, 200, { max: MAX_TEAMS, count: db.teams.length });

  if (route === 'POST /api/register') {
    const b = await readBody(req);
    const t = {
      team: clean(b.team, 40), igl: clean(b.igl, 40), uid: clean(b.uid, 12),
      wa: clean(b.wa, 15).replace(/\D/g, ''), mates: clean(b.mates, 300),
      utr: clean(b.utr, 12), payer: clean(b.payer, 60), paid: false, at: Date.now()
    };
    if (!t.team || !t.igl || !t.mates || !t.payer) return send(res, 400, { error: 'Sabhi fields bharna zaroori hai.' });
    if (!/^\d{8,12}$/.test(t.uid)) return send(res, 400, { error: 'UID sirf numbers mein hona chahiye (8 se 12 digits).' });
    if (t.wa.length < 10) return send(res, 400, { error: 'Sahi WhatsApp number daalo.' });
    if (!/^\d{12}$/.test(t.utr)) return send(res, 400, { error: 'UTR 12 digit ka number hota hai.' });
    if (db.teams.length >= MAX_TEAMS) return send(res, 409, { error: 'Saare ' + MAX_TEAMS + ' slots full ho gaye hain.' });
    if (db.teams.some(x => x.uid === t.uid)) return send(res, 409, { error: 'Ye UID pehle se registered hai.' });
    if (db.teams.some(x => x.utr === t.utr)) return send(res, 409, { error: 'Ye Transaction ID pehle use ho chuki hai.' });
    db.teams.push(t); save();
    return send(res, 200, { slot: db.teams.length, team: t.team });
  }

  if (route === 'GET /api/lookup') {
    const uid = clean(url.searchParams.get('uid'), 12);
    const i = db.teams.findIndex(t => t.uid === uid);
    if (i < 0) return send(res, 404, { error: 'Is UID se koi registration nahi mila.' });
    return send(res, 200, { slot: i + 1, team: db.teams[i].team, paid: !!db.teams[i].paid });
  }

  if (route === 'GET /api/results') {
    return send(res, 200, db.results.map(r => ({ slot: slotOf(r.uid), team: r.team, match: r.match, rank: r.rank, kills: r.kills })));
  }

  if (route === 'POST /api/admin/login') {
    const ip = req.socket.remoteAddress, now = Date.now();
    const a = attempts.get(ip) || { n: 0, t: now };
    if (now - a.t > 60000) { a.n = 0; a.t = now; }
    if (a.n >= 10) return send(res, 429, { error: 'Bahut zyada koshish. Ek minute baad try karo.' });
    a.n++; attempts.set(ip, a);
    const b = await readBody(req);
    if (!crypto.timingSafeEqual(sha(b.password), sha(ADMIN_PASSWORD))) return send(res, 401, { error: 'Password galat hai.' });
    const token = crypto.randomBytes(24).toString('hex');
    tokens.add(token);
    return send(res, 200, { token });
  }

  if (url.pathname.startsWith('/api/admin/')) {
    if (!isAdmin(req)) return send(res, 401, { error: 'Login zaroori hai.' });

    if (route === 'GET /api/admin/data') return send(res, 200, { teams: db.teams, results: db.results });

    if (route === 'POST /api/admin/logout') { tokens.delete(req.headers['x-token']); return send(res, 200, { ok: true }); }

    if (route === 'POST /api/admin/paid') {
      const b = await readBody(req);
      const t = db.teams.find(x => x.uid === clean(b.uid, 12));
      if (!t) return send(res, 404, { error: 'Team nahi mili.' });
      t.paid = !!b.paid; save();
      return send(res, 200, { ok: true });
    }

    if (route === 'POST /api/admin/team/delete') {
      const b = await readBody(req);
      const uid = clean(b.uid, 12);
      const i = db.teams.findIndex(x => x.uid === uid);
      if (i < 0) return send(res, 404, { error: 'Team nahi mili.' });
      db.teams.splice(i, 1);
      db.results = db.results.filter(r => r.uid !== uid);
      save();
      return send(res, 200, { ok: true });
    }

    if (route === 'POST /api/admin/team/edit') {
      const b = await readBody(req);
      const t = db.teams.find(x => x.uid === clean(b.uid, 12));
      if (!t) return send(res, 404, { error: 'Team nahi mili.' });
      const n = {
        team: clean(b.team, 40), igl: clean(b.igl, 40), wa: clean(b.wa, 15).replace(/\D/g, ''),
        mates: clean(b.mates, 300), utr: clean(b.utr, 12), payer: clean(b.payer, 60)
      };
      if (!n.team || !n.igl || !n.mates || !n.payer) return send(res, 400, { error: 'Sabhi fields bharna zaroori hai.' });
      if (n.wa.length < 10) return send(res, 400, { error: 'Sahi WhatsApp number daalo.' });
      if (!/^\d{12}$/.test(n.utr)) return send(res, 400, { error: 'UTR 12 digit ka number hota hai.' });
      if (db.teams.some(x => x !== t && x.utr === n.utr)) return send(res, 409, { error: 'Ye Transaction ID kisi aur team ki hai.' });
      Object.assign(t, n);
      db.results.forEach(r => { if (r.uid === t.uid) r.team = t.team; });
      save();
      return send(res, 200, { ok: true });
    }

    if (route === 'POST /api/admin/reset') {
      const b = await readBody(req);
      if (b.confirm !== 'RESET') return send(res, 400, { error: 'Confirm ke liye RESET likho.' });
      db = { teams: [], results: [] };
      save();
      return send(res, 200, { ok: true });
    }

    if (route === 'POST /api/admin/results') {
      const b = await readBody(req);
      const m = parseInt(b.match, 10);
      if (!(m >= 1 && m <= 4)) return send(res, 400, { error: 'Match 1 se 4 ke beech hona chahiye.' });
      const rows = Array.isArray(b.rows) ? b.rows : [];
      const used = new Set(), out = [];
      for (const r of rows) {
        const t = db.teams.find(x => x.uid === clean(r.uid, 12));
        const rank = parseInt(r.rank, 10), kills = parseInt(r.kills || 0, 10);
        if (!t || !(rank >= 1 && rank <= MAX_TEAMS) || !(kills >= 0) || used.has(rank))
          return send(res, 400, { error: 'Har team ka rank 1 se ' + MAX_TEAMS + ' ke beech alag hona chahiye.' });
        used.add(rank);
        out.push({ uid: t.uid, team: t.team, match: m, rank, kills });
      }
      if (!out.length) return send(res, 400, { error: 'Kam se kam ek team ka rank daalo.' });
      db.results = db.results.filter(r => r.match !== m).concat(out); save();
      return send(res, 200, { ok: true });
    }
  }

  return send(res, 404, { error: 'Not found' });
}

function serveStatic(req, res, url) {
  let p = decodeURIComponent(url.pathname);
  if (p === '/') p = '/index.html';
  const file = path.normalize(path.join(PUBLIC_DIR, p));
  if (!file.startsWith(PUBLIC_DIR + path.sep)) { res.writeHead(403); return res.end('Forbidden'); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname.startsWith('/api/')) await api(req, res, url);
    else serveStatic(req, res, url);
  } catch (e) {
    send(res, 400, { error: 'Request sahi nahi hai.' });
  }
}).listen(PORT, '0.0.0.0', () => {
  console.log('Bihar Fire Cup chal raha hai: http://localhost:' + PORT);
  if (ADMIN_PASSWORD === 'admin123') console.log('Dhyan do: ADMIN_PASSWORD abhi default (admin123) hai. Isse badal do.');
});
