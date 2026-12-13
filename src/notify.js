'use strict';
// Transactional emails to users / all active admins. Failures are logged and never break the request.
const { sendMail } = require('./mail');
module.exports = function makeNotify(db, env, port) {
  const APP = (env.APP_URL || `http://localhost:${port}`).replace(/\/$/, '');
  const user = (to, kind, lang, path, detail = '') => sendMail(env, { to, kind, lang: lang === 'en' ? 'en' : 'ar', link: `${APP}${path}`, detail }).catch((e) => console.error(`[mail:${kind}] ${e.message}`));
  const admins = (kind, path, detail = '') => db.prepare("SELECT email,preferred_lang lang FROM users WHERE role='admin' AND status='active'").all().forEach((a) => user(a.email, kind, a.lang, path, detail));
  return { user, admins, APP };
};
