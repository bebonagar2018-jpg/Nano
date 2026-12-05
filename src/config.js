'use strict';
// Validates environment on startup: fails fast on broken mail config, warns about risky production settings.
module.exports = function checkConfig(env) {
  const prod = env.NODE_ENV === 'production', errs = [], warn = [], provider = (env.MAIL_PROVIDER || 'console').toLowerCase();
  if (!['console', 'resend', 'brevo'].includes(provider)) errs.push(`MAIL_PROVIDER must be console, resend or brevo (got "${provider}")`);
  if (provider === 'resend' && !env.RESEND_API_KEY) errs.push('RESEND_API_KEY is required when MAIL_PROVIDER=resend');
  if (provider === 'brevo' && !env.BREVO_API_KEY) errs.push('BREVO_API_KEY is required when MAIL_PROVIDER=brevo');
  if (provider !== 'console' && !/@/.test(env.MAIL_FROM || '')) errs.push('MAIL_FROM (e.g. Nano <no-reply@your-domain.com>) is required for real email');
  if (env.PORT && !/^\d{2,5}$/.test(env.PORT)) errs.push(`PORT must be a number (got "${env.PORT}")`);
  if (prod) {
    if (!/^https:\/\//.test(env.APP_URL || '')) warn.push('APP_URL should be your public https URL, otherwise email links will point to localhost');
    if (env.COOKIE_SECURE !== '1') warn.push('COOKIE_SECURE=1 is recommended in production (HTTPS)');
    if (provider === 'console') warn.push('MAIL_PROVIDER=console: no real emails are sent, links only appear in the logs');
    if (!env.DATA_DIR) warn.push('DATA_DIR is not set: the SQLite file lives in ./data and is erased on redeploy unless a persistent disk is mounted there');
    if (!env.SUPERADMIN_EMAIL || !env.SUPERADMIN_PASSWORD) warn.push('SUPERADMIN_EMAIL / SUPERADMIN_PASSWORD not set: there will be no admin account');
  }
  if (errs.length) { console.error('Configuration errors:\n - ' + errs.join('\n - ')); process.exit(1); }
  warn.forEach((w) => console.warn('[config] ' + w));
  console.log(`[config] env=${prod ? 'production' : 'development'} mail=${provider} port=${env.PORT || 3000}`);
};
