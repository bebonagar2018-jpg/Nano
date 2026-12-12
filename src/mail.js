'use strict';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const COPY = {
  verify: { ar: ['أكّد بريدك الإلكتروني في نانو', 'أهلًا بك في نانو. اضغط الزر لتأكيد بريدك وتفعيل حسابك. الرابط صالح لمدة ٢٤ ساعة.', 'تأكيد البريد'],
            en: ['Confirm your email for Nano', 'Welcome to Nano. Press the button to confirm your email and activate your account. The link is valid for 24 hours.', 'Confirm email'] },
  alert:  { ar: ['نشاط جديد يطابق بحثك في نانو', 'تم نشر نشاط جديد يطابق التنبيه الذي أنشأته. اضغط الزر لعرضه. يمكنك إدارة تنبيهاتك من حسابك.', 'عرض النشاط'],
            en: ['A new listing matches your Nano search', 'A new listing matching your saved alert was just published. Press the button to view it. You can manage alerts from your account.', 'View listing'] },
  reset:  { ar: ['إعادة تعيين كلمة المرور في نانو', 'وصلنا طلب لإعادة تعيين كلمة مرورك. الرابط صالح لمدة ساعة. إن لم تطلب ذلك فتجاهل هذه الرسالة.', 'تعيين كلمة مرور جديدة'],
            en: ['Reset your Nano password', 'We received a request to reset your password. The link is valid for 1 hour. If you did not ask for this, ignore this email.', 'Set a new password'] },
};
function template(kind, lang, link) {
  const [subject, text, btn] = COPY[kind][lang], dir = lang === 'ar' ? 'rtl' : 'ltr';
  const font = lang === 'ar' ? "'IBM Plex Sans Arabic',Tahoma,Arial,sans-serif" : "Roboto,Arial,sans-serif";
  const html = `<div dir="${dir}" style="background:#F3EFFC;padding:24px;font-family:${font}"><div style="max-width:480px;margin:auto;background:#fff;border-radius:16px;overflow:hidden">
<div style="background:#1F1740;color:#fff;padding:18px 24px;font-size:22px;font-weight:700">${lang === 'ar' ? 'نانو' : 'Nano'}</div>
<div style="padding:24px;color:#1F1740;line-height:1.8"><p style="margin:0 0 20px">${esc(text)}</p>
<a href="${esc(link)}" style="display:inline-block;background:#7054D1;color:#fff;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:10px">${esc(btn)}</a>
<p style="margin:20px 0 0;font-size:13px;color:#5a4f86;word-break:break-all">${esc(link)}</p></div></div></div>`;
  return { subject, html, text: `${text}\n\n${link}` };
}
async function post(url, headers, body) {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`mail provider ${r.status}: ${(await r.text()).slice(0, 200)}`);
}
async function sendMail(env, { to, kind, lang, link }) {
  const m = template(kind, lang, link), provider = (env.MAIL_PROVIDER || 'console').toLowerCase(), from = env.MAIL_FROM || 'Nano <onboarding@resend.dev>';
  if (provider === 'resend') return post('https://api.resend.com/emails', { Authorization: `Bearer ${env.RESEND_API_KEY}` }, { from, to: [to], subject: m.subject, html: m.html, text: m.text });
  if (provider === 'brevo') {
    const [, name = 'Nano', email = from] = from.match(/^\s*(.*?)\s*<(.+)>\s*$/) || [];
    return post('https://api.brevo.com/v3/smtp/email', { 'api-key': env.BREVO_API_KEY }, { sender: { name, email }, to: [{ email: to }], subject: m.subject, htmlContent: m.html, textContent: m.text });
  }
  console.log(`\n[mail:console] to=${to} kind=${kind}\n  ${link}\n`);
}
module.exports = { sendMail };
