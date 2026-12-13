'use strict';
const crypto = require('crypto');
const { countries, governorates, isGov, isCountry } = require('./geo');
const { sendMail } = require('./mail');

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const rnd = () => crypto.randomBytes(32).toString('hex');
const hashPw = (pw) => { const salt = crypto.randomBytes(16); return `s1$${salt.toString('hex')}$${crypto.scryptSync(pw, salt, 64).toString('hex')}`; };
const checkPw = (pw, stored) => { const [, s, h] = stored.split('$'); return crypto.timingSafeEqual(crypto.scryptSync(pw, Buffer.from(s, 'hex'), 64), Buffer.from(h, 'hex')); };
const DUMMY = hashPw('not-a-real-password');
const safeEq = (a, b) => typeof a === 'string' && typeof b === 'string' && a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const S = { // [ar, en]
  register: ['إنشاء حساب', 'Create account'], login: ['تسجيل الدخول', 'Log in'], logout: ['تسجيل الخروج', 'Log out'], account: ['حسابي', 'My account'],
  fullName: ['الاسم الكامل', 'Full name'], email: ['البريد الإلكتروني', 'Email'], pass: ['كلمة المرور', 'Password'], newPass: ['كلمة المرور الجديدة', 'New password'],
  passHint: ['٨ أحرف على الأقل', 'At least 8 characters'], iam: ['أنا', 'I am'], seller: ['بايع (أعرض مشروعي)', 'Seller (listing my business)'], buyer: ['مشتري', 'Buyer'],
  gov: ['محافظة النشاط في مصر', 'Governorate in Egypt'], country: ['بلد الإقامة', 'Country of residence'],
  note: ['البيع متاح للأنشطة داخل مصر فقط، والشراء متاح من أي دولة.', 'Selling is open to businesses in Egypt only. Buying is open from any country.'],
  haveAcc: ['لديك حساب؟', 'Already have an account?'], noAcc: ['ليس لديك حساب؟', "Don't have an account?"], forgot: ['نسيت كلمة المرور؟', 'Forgot password?'],
  eName: ['أدخل اسمك (حرفان على الأقل).', 'Enter your name (2+ characters).'], eEmail: ['البريد الإلكتروني غير صحيح.', 'The email address is not valid.'],
  ePass: ['كلمة المرور يجب ألا تقل عن ٨ أحرف.', 'Password must be at least 8 characters.'], eRole: ['اختر بايع أو مشتري.', 'Choose seller or buyer.'],
  eGov: ['اختر محافظة من محافظات مصر.', 'Choose a governorate in Egypt.'], eCountry: ['اختر بلد الإقامة.', 'Choose your country.'],
  eExists: ['هذا البريد مسجّل بالفعل.', 'This email is already registered.'], eLogin: ['البريد أو كلمة المرور غير صحيحة.', 'Incorrect email or password.'],
  eUnv: ['أكّد بريدك الإلكتروني أولًا. افحص صندوق الوارد أو أعد إرسال الرسالة.', 'Confirm your email first. Check your inbox or resend the message.'],
  eSusp: ['هذا الحساب موقوف. تواصل مع الإدارة.', 'This account is suspended. Contact the administrators.'],
  eRate: ['محاولات كثيرة. حاول بعد قليل.', 'Too many attempts. Try again shortly.'], eCsrf: ['انتهت صلاحية الصفحة. حدّثها وأعد المحاولة.', 'This page expired. Reload and try again.'],
  eToken: ['الرابط غير صالح أو منتهي الصلاحية.', 'This link is invalid or has expired.'],
  ceT: ['افحص بريدك', 'Check your inbox'], ceP: ['أرسلنا رابط التأكيد إلى بريدك. افتحه لتفعيل الحساب ثم سجّل الدخول.', 'We sent a confirmation link to your email. Open it to activate your account, then log in.'],
  resend: ['إعادة إرسال رسالة التأكيد', 'Resend confirmation email'], resent: ['إن كان البريد مسجّلًا وغير مؤكَّد فقد أرسلنا رسالة جديدة.', 'If the email is registered and unconfirmed, we sent a new message.'],
  vOk: ['تم تأكيد بريدك. يمكنك تسجيل الدخول الآن.', 'Your email is confirmed. You can log in now.'],
  fT: ['استعادة كلمة المرور', 'Recover your password'], fP: ['أدخل بريدك وسنرسل لك رابطًا لتعيين كلمة مرور جديدة.', 'Enter your email and we will send you a link to set a new password.'],
  fSend: ['أرسل الرابط', 'Send link'], fSent: ['إن كان البريد مسجّلًا فقد أرسلنا رابط الاستعادة. افحص صندوق الوارد.', 'If the email is registered, we sent a recovery link. Check your inbox.'],
  rT: ['تعيين كلمة مرور جديدة', 'Set a new password'], rSave: ['حفظ كلمة المرور', 'Save password'], rDone: ['تم تغيير كلمة المرور. سجّل الدخول بها.', 'Password changed. Log in with it.'],
  role: ['الدور', 'Role'], location: ['الموقع', 'Location'], admin: ['مدير النظام', 'Administrator'],
};

module.exports = function makeAuth(db, { send: send0, readBody, layout, footer, env, port }) {
  const send = (...a) => (send0(...a), true); // handlers return true once a response was sent
  const APP_URL = (env.APP_URL || `http://localhost:${port}`).replace(/\/$/, ''), SECURE = env.COOKIE_SECURE === '1' || APP_URL.startsWith('https');
  const tr = (lang, k) => S[k][lang === 'ar' ? 0 : 1];
  const now = () => Date.now();
  const q = (sql, ...a) => db.prepare(sql).get(...a);
  const run = (sql, ...a) => db.prepare(sql).run(...a);

  const parseCookies = (req) => Object.fromEntries((req.headers.cookie || '').split(';').map((c) => c.trim().split(/=(.*)/s).slice(0, 2)).filter((c) => c[0]));
  const setCookie = (res, name, val, maxAge) => {
    const prev = res.getHeader('Set-Cookie') || [];
    res.setHeader('Set-Cookie', [...[].concat(prev), `${name}=${val}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${SECURE ? '; Secure' : ''}`]);
  };
  const userFrom = (req) => {
    const sid = parseCookies(req).nano_sid; if (!sid) return null;
    return q('SELECT u.id,u.email,u.full_name,u.role,u.country,u.governorate,u.preferred_lang FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>? AND u.status=\'active\'', sha(sid), now()) || null;
  };
  const ensureCsrf = (req, res) => {
    req.csrf = parseCookies(req).nano_csrf;
    if (!req.csrf || !/^[0-9a-f]{64}$/.test(req.csrf)) { req.csrf = rnd(); setCookie(res, 'nano_csrf', req.csrf, 86400 * 30); }
  };
  const hits = new Map();
  const limited = (ip, act) => { const k = ip + act, a = (hits.get(k) || []).filter((t) => now() - t < 600000); a.push(now()); hits.set(k, a); return a.length > 10; };

  const page = (req, res, lang, path, title, body, code = 200) => send(res, code, layout({ lang, path, title, body, footer: footer(), user: req.user, csrf: req.csrf }));
  const redirect = (res, to) => send(res, 302, '', 'text/plain', { Location: to });
  const csrf = (req) => `<input type="hidden" name="_csrf" value="${req.csrf}">`;
  const box = (title, inner) => `<section class="wrap authbox"><h1>${esc(title)}</h1>${inner}</section>`;
  const msg = (lang, title, text, href, label) => box(title, `<p class="note">${esc(text)}</p>${href ? `<p><a class="btn solid lg" href="${href}">${esc(label)}</a></p>` : ''}`);
  const err = (m) => (m ? `<p class="err" role="alert">${esc(m)}</p>` : '');
  const input = (label, name, type, val = '', extra = '') => `<label>${esc(label)}<input name="${name}" type="${type}" value="${esc(val)}" required ${extra}></label>`;
  const select = (id, label, name, opts, sel, hide = '', dis = '') => `<label id="${id}" ${hide}>${esc(label)}<select name="${name}" required ${dis}><option value="">—</option>${opts.map(([v, t]) => `<option value="${v}"${v === sel ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;

  const registerForm = (req, lang, v = {}, e = '') => box(tr(lang, 'register'), `<p class="note">${tr(lang, 'note')}</p>${err(e)}
<form method="post" action="/${lang}/register">${csrf(req)}${input(tr(lang, 'fullName'), 'full_name', 'text', v.full_name, 'maxlength="100" autocomplete="name"')}
${input(tr(lang, 'email'), 'email', 'email', v.email, 'maxlength="254" autocomplete="email"')}${input(tr(lang, 'pass'), 'password', 'password', '', 'minlength="8" maxlength="200" autocomplete="new-password"')}<span class="hint">${tr(lang, 'passHint')}</span>
<fieldset class="roles"><legend>${tr(lang, 'iam')}</legend><label><input type="radio" name="role" value="seller" ${v.role !== 'buyer' ? 'checked' : ''}>${tr(lang, 'seller')}</label><label><input type="radio" name="role" value="buyer" ${v.role === 'buyer' ? 'checked' : ''}>${tr(lang, 'buyer')}</label></fieldset>
${select('f-gov', tr(lang, 'gov'), 'governorate', governorates(lang), v.governorate, v.role === 'buyer' ? 'hidden' : '')}${select('f-country', tr(lang, 'country'), 'country', countries(lang), v.role === 'buyer' ? v.country : 'EG', '', v.role === 'buyer' ? '' : 'disabled')}
<button class="btn solid lg">${tr(lang, 'register')}</button></form><p>${tr(lang, 'haveAcc')} <a href="/${lang}/login">${tr(lang, 'login')}</a></p><script src="/static/js/register.js" defer></script>`);
  const loginForm = (req, lang, email = '', e = '', unverified = false) => box(tr(lang, 'login'), `${err(e)}<form method="post" action="/${lang}/login">${csrf(req)}
${input(tr(lang, 'email'), 'email', 'email', email, 'autocomplete="email"')}${input(tr(lang, 'pass'), 'password', 'password', '', 'autocomplete="current-password"')}<button class="btn solid lg">${tr(lang, 'login')}</button></form>
${unverified ? `<form method="post" action="/${lang}/resend">${csrf(req)}<input type="hidden" name="email" value="${esc(email)}"><button class="linkbtn">${tr(lang, 'resend')}</button></form>` : ''}
<p><a href="/${lang}/forgot">${tr(lang, 'forgot')}</a></p><p>${tr(lang, 'noAcc')} <a href="/${lang}/register">${tr(lang, 'register')}</a></p>`);
  const forgotForm = (req, lang) => box(tr(lang, 'fT'), `<p>${tr(lang, 'fP')}</p><form method="post" action="/${lang}/forgot">${csrf(req)}${input(tr(lang, 'email'), 'email', 'email', '', 'autocomplete="email"')}<button class="btn solid lg">${tr(lang, 'fSend')}</button></form>`);
  const resetForm = (req, lang, token, e = '') => box(tr(lang, 'rT'), `${err(e)}<form method="post" action="/${lang}/reset">${csrf(req)}<input type="hidden" name="token" value="${esc(token)}">${input(tr(lang, 'newPass'), 'password', 'password', '', 'minlength="8" maxlength="200" autocomplete="new-password"')}<span class="hint">${tr(lang, 'passHint')}</span><button class="btn solid lg">${tr(lang, 'rSave')}</button></form>`);

  async function mailLink(user, kind, lang, hours, route) {
    const token = rnd();
    run('INSERT INTO email_tokens(token_hash,user_id,kind,expires_at) VALUES(?,?,?,?)', sha(token), user.id, kind, now() + hours * 3600000);
    try { await sendMail(env, { to: user.email, kind, lang, link: `${APP_URL}/${lang}/${route}?token=${token}` }); } catch (e) { console.error('[mail] failed:', e.message); }
  }
  const useToken = (token, kind, consume = true) => {
    const r = q('SELECT user_id FROM email_tokens WHERE token_hash=? AND kind=? AND used_at IS NULL AND expires_at>?', sha(String(token || '')), kind, now());
    if (r && consume) run('UPDATE email_tokens SET used_at=? WHERE token_hash=?', now(), sha(token));
    return r?.user_id;
  };
  const startSession = (res, userId) => { const sid = rnd(); run('INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)', sha(sid), userId, now() + 14 * 86400000); setCookie(res, 'nano_sid', sid, 14 * 86400); };

  function seedAdmin() {
    const seed = (e0, p, name) => {
      const e = (e0 || '').trim().toLowerCase(); if (!e || !p) return;
      if (p.length < 12) return console.warn(`Admin password for ${e} must be 12+ characters; admin not created.`);
      const ex = q('SELECT id,role FROM users WHERE email=?', e);
      if (!ex) { run("INSERT INTO users(email,password_hash,full_name,role,country,email_verified_at) VALUES(?,?,?,'admin',?,CURRENT_TIMESTAMP)", e, hashPw(p), name, 'EG'); console.log(`Admin created: ${e}`); }
      else if (ex.role !== 'admin') { run("UPDATE users SET role='admin',status='active',email_verified_at=COALESCE(email_verified_at,CURRENT_TIMESTAMP),password_hash=? WHERE id=?", hashPw(p), ex.id); run('DELETE FROM sessions WHERE user_id=?', ex.id); console.log(`Existing account promoted to admin: ${e}`); }
    };
    seed(env.SUPERADMIN_EMAIL, env.SUPERADMIN_PASSWORD, 'Super Admin'); seed(env.JUDGE_EMAIL, env.JUDGE_PASSWORD, 'Judges Admin');
  }
  function purge() { run('DELETE FROM sessions WHERE expires_at<?', now()); run('DELETE FROM email_tokens WHERE expires_at<?', now() - 86400000); }

  async function handle(req, res, url, p, ip) {
    const m = p.match(/^\/(?:(ar|en)\/(register|login|forgot|reset|verify|check-email|account|resend)|(logout))$/); if (!m) return false;
    const post = req.method === 'POST', lang = m[1] || 'ar', route = m[2] || 'logout', T = (k) => tr(lang, k), tail = url.search;
    if (!post && req.method !== 'GET') return false;
    let f = new URLSearchParams();
    if (post) {
      f = new URLSearchParams(await readBody(req));
      if (!safeEq(f.get('_csrf'), req.csrf)) return page(req, res, lang, `/${route}`, 'Nano', msg(lang, 'Nano', T('eCsrf'), `/${lang}/${route === 'logout' ? '' : route}`, '↻'), 403);
      if (route !== 'logout' && limited(ip, route)) return page(req, res, lang, `/${route}`, 'Nano', msg(lang, 'Nano', T('eRate')), 429);
    }
    const g = (k) => (f.get(k) || '').trim();
    const show = (title, body, code) => page(req, res, lang, `/${route}${tail}`, `Nano — ${title}`, body, code);

    if (route === 'logout') { if (!post) return redirect(res, '/ar'); const sid = parseCookies(req).nano_sid; if (sid) run('DELETE FROM sessions WHERE token_hash=?', sha(sid)); setCookie(res, 'nano_sid', '', 0); return redirect(res, `/${g('lang') === 'en' ? 'en' : 'ar'}`); }
    if (route === 'account') {
      if (!req.user) return redirect(res, `/${lang}/login`);
      const u = req.user, place = u.role === 'seller' ? (governorates(lang).find((x) => x[0] === u.governorate)?.[1] || '') + ' · ' + (lang === 'ar' ? 'مصر' : 'Egypt') : (countries(lang).find((x) => x[0] === u.country)?.[1] || '');
      const role = u.role === 'admin' ? T('admin') : T(u.role);
      return show(T('account'), box(u.full_name, `<dl class="facts"><div><dt>${T('email')}</dt><dd dir="ltr">${esc(u.email)}</dd></div><div><dt>${T('role')}</dt><dd>${role}</dd></div><div><dt>${T('location')}</dt><dd>${esc(place)}</dd></div></dl>`));
    }
    if (route === 'register') {
      if (!post) return show(T('register'), registerForm(req, lang));
      const v = { full_name: g('full_name'), email: g('email').toLowerCase(), role: g('role'), governorate: g('governorate'), country: g('country') }, pw = f.get('password') || '';
      const e = v.full_name.length < 2 || v.full_name.length > 100 ? 'eName' : !EMAIL.test(v.email) || v.email.length > 254 ? 'eEmail' : pw.length < 8 || pw.length > 200 ? 'ePass'
        : !['seller', 'buyer'].includes(v.role) ? 'eRole' : v.role === 'seller' && !isGov(v.governorate) ? 'eGov' : v.role === 'buyer' && !isCountry(v.country) ? 'eCountry'
        : q('SELECT 1 FROM users WHERE email=?', v.email) ? 'eExists' : null;
      if (e) return show(T('register'), registerForm(req, lang, v, T(e)), 400);
      const country = v.role === 'seller' ? 'EG' : v.country, gov = v.role === 'seller' ? v.governorate : null; // seller is always Egypt
      const id = Number(run('INSERT INTO users(email,password_hash,full_name,role,preferred_lang,country,governorate) VALUES(?,?,?,?,?,?,?)', v.email, hashPw(pw), v.full_name, v.role, lang, country, gov).lastInsertRowid);
      await mailLink({ id, email: v.email }, 'verify', lang, 24, 'verify');
      return redirect(res, `/${lang}/check-email`);
    }
    if (route === 'check-email') return show(T('ceT'), msg(lang, T('ceT'), T('ceP'), `/${lang}/login`, T('login')));
    if (route === 'verify') {
      const token = url.searchParams.get('token'), uid = useToken(token, 'verify');
      if (!uid) return show(T('ceT'), msg(lang, T('ceT'), T('eToken'), `/${lang}/login`, T('login')), 400);
      run('UPDATE users SET email_verified_at=COALESCE(email_verified_at,CURRENT_TIMESTAMP) WHERE id=?', uid);
      return show(T('login'), msg(lang, T('login'), T('vOk'), `/${lang}/login`, T('login')));
    }
    if (route === 'resend') {
      if (!post) return redirect(res, `/${lang}/login`);
      const u = q('SELECT id,email,preferred_lang,email_verified_at FROM users WHERE email=?', g('email').toLowerCase());
      if (u && !u.email_verified_at) await mailLink(u, 'verify', lang, 24, 'verify');
      return show(T('ceT'), msg(lang, T('ceT'), T('resent'), `/${lang}/login`, T('login')));
    }
    if (route === 'login') {
      if (!post) return show(T('login'), loginForm(req, lang));
      const email = g('email').toLowerCase(), u = q('SELECT id,password_hash,email_verified_at,status FROM users WHERE email=?', email), pw = f.get('password') || '';
      const ok = u ? checkPw(pw, u.password_hash) : (checkPw(pw, DUMMY), false);
      if (!ok) return show(T('login'), loginForm(req, lang, email, T('eLogin')), 401);
      if (u.status === 'suspended') return show(T('login'), loginForm(req, lang, email, T('eSusp')), 403);
      if (!u.email_verified_at) return show(T('login'), loginForm(req, lang, email, T('eUnv'), true), 403);
      startSession(res, u.id); return redirect(res, `/${lang}/account`);
    }
    if (route === 'forgot') {
      if (!post) return show(T('fT'), forgotForm(req, lang));
      const u = q('SELECT id,email FROM users WHERE email=?', g('email').toLowerCase());
      if (u) await mailLink(u, 'reset', lang, 1, 'reset');
      return show(T('fT'), msg(lang, T('fT'), T('fSent')));
    }
    if (route === 'reset') {
      const token = post ? g('token') : url.searchParams.get('token') || '';
      if (!post) return useToken(token, 'reset', false) ? show(T('rT'), resetForm(req, lang, token)) : show(T('rT'), msg(lang, T('rT'), T('eToken'), `/${lang}/forgot`, T('fT')), 400);
      const pw = f.get('password') || '';
      if (pw.length < 8 || pw.length > 200) return show(T('rT'), resetForm(req, lang, token, T('ePass')), 400);
      const uid = useToken(token, 'reset'); if (!uid) return show(T('rT'), msg(lang, T('rT'), T('eToken'), `/${lang}/forgot`, T('fT')), 400);
      run('UPDATE users SET password_hash=?, email_verified_at=COALESCE(email_verified_at,CURRENT_TIMESTAMP) WHERE id=?', hashPw(pw), uid);
      run('DELETE FROM sessions WHERE user_id=?', uid); // sign out everywhere
      return show(T('login'), msg(lang, T('login'), T('rDone'), `/${lang}/login`, T('login')));
    }
    return false;
  }
  return { handle, userFrom, ensureCsrf, seedAdmin, purge };
};
