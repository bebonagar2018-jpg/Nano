'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { openDb, getSetting, setSetting } = require('./src/db');
const { T, layout, home, auth, adminSettings } = require('./src/views');
const makeAuth = require('./src/auth');
const makeListings = require('./src/listings'), makeAdmin = require('./src/admin'), makeDeals = require('./src/deals');
let makeMail = null;
try { makeMail = require('./src/mail'); } catch (_) { makeMail = null; }

if (fs.existsSync('.env')) for (const l of fs.readFileSync('.env', 'utf8').split('\n')) {
  const m = l.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/); if (m && !(m[1] in process.env)) process.env[m[1]] = m[2];
}
require('./src/config')(process.env);
const PORT = +process.env.PORT || 3000, HTTPS = /^https:/.test(process.env.APP_URL || '');
let TOKEN = process.env.ADMIN_TOKEN;
const generated = !TOKEN && process.env.NODE_ENV !== 'production'; if (generated) TOKEN = crypto.randomBytes(16).toString('hex');
const db = openDb(path.join(process.env.DATA_DIR || path.join(__dirname, 'data'), 'nano.db'));
const MIME = { '.css': 'text/css', '.svg': 'image/svg+xml', '.js': 'text/javascript', '.png': 'image/png' };
const sha = (s) => crypto.createHash('sha256').update(s).digest();
const tokenOk = (t) => !!TOKEN && typeof t === 'string' && crypto.timingSafeEqual(sha(t), sha(TOKEN));
const fails = new Map();
const blocked = (ip) => (fails.get(ip) || []).filter((t) => Date.now() - t < 600000).length >= 10;
const noteFail = (ip) => fails.set(ip, [...(fails.get(ip) || []), Date.now()]);

const send = (res, code, body, type = 'text/html; charset=utf-8', extra = {}) => {
  res.writeHead(code, { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff', ...(HTTPS ? { 'Strict-Transport-Security': 'max-age=31536000' } : {}), 'Referrer-Policy': 'same-origin',
    'Content-Security-Policy': "default-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; form-action 'self'; frame-ancestors 'none'", ...extra });
  res.end(body);
};
const json = (res, code, obj) => send(res, code, JSON.stringify(obj), 'application/json');
const readBody = (req) => new Promise((ok, no) => {
  let b = ''; req.on('data', (c) => { b += c; if (b.length > 10240) { no(new Error('too large')); req.destroy(); } }); req.on('end', () => ok(b));
});

const mail_ = typeof makeMail === 'function' ? makeMail(process.env) : null;
async function notifyMail({ userId, titleAr, titleEn, bodyAr, bodyEn, linkPath }) {
  if (!mail_ || !userId) return;
  const u = db.prepare('SELECT email, preferred_lang FROM users WHERE id=?').get(userId);
  if (!u?.email) return;
  const ar = u.preferred_lang !== 'en';
  const subject = ar ? titleAr : titleEn;
  const text = ar ? bodyAr : bodyEn;
  const baseUrl = (process.env.APP_URL || `http://localhost:${PORT}`).replace(/\/+$/, '');
  const link = linkPath ? `${baseUrl}/${ar ? 'ar' : 'en'}${linkPath.startsWith('/') ? linkPath : `/${linkPath}`}` : '';
  const body = link ? `${text}\n\n${link}` : text;
  if (typeof mail_.sendMail === 'function') await mail_.sendMail({ to: u.email, subject, text: body });
  else if (typeof mail_.send === 'function') await mail_.send(u.email, subject, body);
}

function getUserNotifs(userId) {
  if (!userId) return { notifications: [], unreadCount: 0 };
  try {
    const notifications = db.prepare('SELECT id, type, title_ar, title_en, body_ar, body_en, link_path, is_read, created_at FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 12').all(userId);
    const unreadCount = db.prepare('SELECT COUNT(*) n FROM notifications WHERE user_id=? AND is_read=0').get(userId)?.n || 0;
    return { notifications, unreadCount };
  } catch (_) {
    return { notifications: [], unreadCount: 0 };
  }
}

const baseRender = (lang, p, title, body, req) => {
  const { notifications, unreadCount } = getUserNotifs(req?.user?.id);
  return layout({ lang, path: p, title, body, footer: getSetting(db, 'footer_text'), user: req?.user, csrf: req?.csrf, notifications, unreadCount });
};

const auth_ = makeAuth(db, { send, readBody, layout, footer: () => getSetting(db, 'footer_text'), env: process.env, port: PORT });
auth_.seedAdmin();
const ctx_ = { send, readBody, layout, footer: () => getSetting(db, 'footer_text'), notifyMail };
const listings_ = makeListings(db, ctx_), admin_ = makeAdmin(db, ctx_), deals_ = makeDeals(db, ctx_);

const server = http.createServer(async (req, res) => {
  try {
    req.user = auth_.userFrom(req); auth_.ensureCsrf(req, res);
    const render = (l, pa, ti, bo) => baseRender(l, pa, ti, bo, req);
    const url = new URL(req.url, 'http://x'), p = url.pathname.replace(/\/+$/, '') || '/', ip = process.env.TRUST_PROXY === '1' ? ((req.headers['x-forwarded-for'] || '').split(',').pop().trim() || req.socket.remoteAddress) : req.socket.remoteAddress;
    if (p.startsWith('/static/')) {
      const f = path.join(__dirname, 'public', path.normalize(p.slice(8)));
      if (!f.startsWith(path.join(__dirname, 'public') + path.sep) || !fs.existsSync(f)) return send(res, 404, 'Not found', 'text/plain');
      return send(res, 200, fs.readFileSync(f), MIME[path.extname(f)] || 'application/octet-stream', { 'Cache-Control': 'public, max-age=3600' });
    }
    if (p === '/') return send(res, 302, '', 'text/plain', { Location: /^en/i.test(req.headers['accept-language'] || '') ? '/en' : '/ar' });
    if (p === '/api/health') return json(res, 200, { ok: true, db: db.prepare('SELECT 1 v').get().v === 1 });
    if (p === '/api/settings') return json(res, 200, { footer_text: getSetting(db, 'footer_text') });
    if (p === '/api/notifications/read' && req.method === 'POST') {
      if (!req.user) return json(res, 401, { error: 'unauthorized' });
      try { db.prepare('UPDATE notifications SET is_read=1 WHERE user_id=? AND is_read=0').run(req.user.id); } catch (_) {}
      return json(res, 200, { ok: true });
    }
    if (p === '/api/admin/settings' && req.method === 'PUT' && TOKEN) {
      if (blocked(ip)) return json(res, 429, { error: 'too many attempts' });
      if (!tokenOk(req.headers['x-admin-token'])) { noteFail(ip); return json(res, 401, { error: 'invalid token' }); }
      const { footer_text } = JSON.parse(await readBody(req) || '{}');
      if (typeof footer_text !== 'string' || !footer_text.trim() || footer_text.length > 200) return json(res, 400, { error: 'footer_text must be 1-200 chars' });
      setSetting(db, 'footer_text', footer_text.trim()); return json(res, 200, { footer_text: footer_text.trim() });
    }
    if (p === '/admin/settings' && TOKEN) {
      let msg = '';
      if (req.method === 'POST') {
        const f = new URLSearchParams(await readBody(req)), text = (f.get('footer_text') || '').trim();
        if (blocked(ip)) msg = 'محاولات كثيرة، حاول لاحقًا.';
        else if (!tokenOk(f.get('token'))) { noteFail(ip); msg = 'الرمز غير صحيح.'; }
        else if (!text || text.length > 200) msg = 'النص يجب أن يكون بين 1 و200 حرف.';
        else { setSetting(db, 'footer_text', text); msg = 'تم حفظ التغييرات.'; }
      }
      return send(res, 200, render('ar', '/admin/settings', 'إعدادات النظام', adminSettings(getSetting(db, 'footer_text'), msg)));
    }
    if (await auth_.handle(req, res, url, p, ip)) return;
    if (await listings_.handle(req, res, url, p, ip)) return;
    if (await deals_.handle(req, res, url, p, ip)) return;
    if (await admin_.handle(req, res, url, p, ip)) return;
    const m = p.match(/^\/(ar|en)(\/login|\/register)?$/);
    if (m && req.method === 'GET') {
      const [, lang, sub] = m, t = T[lang];
      if (!sub) return send(res, 200, render(lang, '', t.title, home(lang)));
      const kind = sub.slice(1);
      return send(res, 200, render(lang, sub, `${t.name} — ${kind === 'login' ? t.loginTitle : t.regTitle}`, auth(lang, kind)));
    }
    send(res, 404, render('ar', '', '404', '<section class="wrap authbox"><h1>404</h1><p><a href="/ar">الرئيسية / Home</a></p></section>'));
  } catch (e) { console.error(e); send(res, 500, 'Server error', 'text/plain'); }
}).listen(PORT, '0.0.0.0', () => {
  console.log(`Nano running on http://localhost:${PORT}`);
  if (generated) console.log(`ADMIN_TOKEN (generated, set it in .env to keep): ${TOKEN}`);
});

auth_.purge(); setInterval(auth_.purge, 3600000).unref();
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => { console.log(`${sig}: shutting down`); server.close(() => { try { db.close(); } catch {} process.exit(0); }); setTimeout(() => process.exit(0), 5000).unref(); });
