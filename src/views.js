'use strict';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const T = {
  ar: {
    dir: 'rtl', name: 'نانو', other: 'English', login: 'تسجيل الدخول', register: 'إنشاء حساب',
    title: 'نانو — بيع واشترِ المشاريع القائمة في مصر',
    status: 'منصة 2026 للمشاريع الموثّقة',
    h1: 'بيع مشروعك أو اشترِ مشروعًا قائمًا، دون أن يعرف السوق اسمك',
    lead: 'نانو سوق للمشاريع والشركات القائمة في مصر. الإعلان لا يكشف اسم النشاط، والتفاصيل تُفتح فقط للمشتري الذي يوافق عليه المالك.',
    cardTag: 'مثال توضيحي', cardSector: 'مطاعم وكافيهات · القاهرة', cardRows: [['سنوات التشغيل', '٦'], ['صافي الربح السنوي', '٤٨٠ ألف ج.م'], ['سعر الطلب', '١٫٢ مليون ج.م'], ['تقييم الإدارة', '٤.٨ / ٥ · موثّق']], cardHidden: 'اسم النشاط مخفي حتى توافق',
    whyH: 'ما الذي يميز نانو',
    why: [['إعلان بلا اسم', 'يظهر القطاع والمنطقة والأرقام الأساسية فقط. اسم النشاط وبياناته تبقى عندك.'], ['التفاصيل بموافقتك', 'المشتري يوقّع اتفاقية سرية ويرسل طلبًا، وأنت وحدك تقرر من يرى المستندات.'], ['تقييم ومصداقية واضحة', 'فحص ومراجعة من الإدارة مع تقييم بالنجوم ومستندات السجل التجاري والبطاقة الضريبية.']],
    howH: 'كيف تتم الصفقة', how: ['أضف نشاطك بدون اسمه، مع الأرقام والمستندات.', 'يطلب المشتري الاطلاع ويوقّع اتفاقية السرية.', 'توافق أنت، وتُفتح غرفة البيانات للمشتري.', 'تُنهيان الصفقة مع محاميكما ومحاسبكما. نانو لا يمسك الأموال.'],
    ctaH: 'ابدأ بحساب مجاني', ctaP: 'سجّل الآن لتكون من أوائل من يعرضون أو يتابعون الفرص عند الإطلاق.',
    authSoon: 'التسجيل وتسجيل الدخول يُفعَّلان في المرحلة التالية.', email: 'البريد الإلكتروني', pass: 'كلمة المرور', fullName: 'الاسم الكامل',
    loginTitle: 'تسجيل الدخول', regTitle: 'إنشاء حساب', haveAcc: 'لديك حساب؟', noAcc: 'ليس لديك حساب؟',
    notifTitle: 'الإشعارات', noNotifs: 'لا توجد إشعارات جديدة حالياً.', markRead: 'تحديد الكل كمقروء',
    verifiedBadge: 'موثّق من نانو', unverifiedBadge: 'قيد المراجعة',
  },
  en: {
    dir: 'ltr', name: 'Nano', other: 'العربية', login: 'Log in', register: 'Create account',
    title: 'Nano — Buy and sell businesses in Egypt',
    status: '2026 Verified Deal Platform',
    h1: 'Sell your business or buy one that already runs, without your name going around',
    lead: 'Nano is a marketplace for existing businesses and companies in Egypt. Listings never show the business name, and details open only to buyers the owner approves.',
    cardTag: 'Illustrative example', cardSector: 'Restaurants & cafés · Cairo', cardRows: [['Years operating', '6'], ['Annual net profit', 'EGP 480K'], ['Asking price', 'EGP 1.2M'], ['Admin rating', '4.8 / 5 · Verified']], cardHidden: 'Business name hidden until you approve',
    whyH: 'What makes Nano different',
    why: [['Listings without a name', 'Only the sector, area and key numbers are public. The name and details stay with you.'], ['Details with your approval', 'Buyers sign an NDA and send a request. You alone decide who sees the documents.'], ['Verified credibility', 'Admin review with star ratings, commercial register, tax card, licences, and lease status.']],
    howH: 'How a deal works', how: ['Add your business without its name, with numbers and documents.', 'A buyer requests access and signs the NDA.', 'You approve, and the buyer gets the data room.', 'You close with your lawyers and accountants. Nano never holds money.'],
    ctaH: 'Start with a free account', ctaP: 'Sign up now to be among the first to list or follow opportunities at launch.',
    authSoon: 'Sign-up and log-in are enabled in the next phase.', email: 'Email', pass: 'Password', fullName: 'Full name',
    loginTitle: 'Log in', regTitle: 'Create account', haveAcc: 'Already have an account?', noAcc: "Don't have an account?",
    notifTitle: 'Notifications', noNotifs: 'No new notifications right now.', markRead: 'Mark all as read',
    verifiedBadge: 'Verified by Nano', unverifiedBadge: 'Under review',
  },
};

function renderBell(lang, t, notifications = [], unreadCount = 0) {
  const count = Number(unreadCount) || 0;
  const badge = count > 0 ? `<span class="notif-badge" aria-label="${count}">${count > 99 ? '99+' : count}</span>` : '';
  const items = Array.isArray(notifications) && notifications.length
    ? notifications.slice(0, 8).map((n) => {
      const title = lang === 'ar' ? (n.title_ar || n.title || '') : (n.title_en || n.title_ar || n.title || '');
      const body = lang === 'ar' ? (n.body_ar || n.body || '') : (n.body_en || n.body_ar || n.body || '');
      const href = n.link_path ? `/${lang}${n.link_path.startsWith('/') ? n.link_path : `/${n.link_path}`}` : `/${lang}/requests`;
      const cls = n.is_read ? 'notif-item' : 'notif-item unread';
      return `<a class="${cls}" href="${esc(href)}"><strong>${esc(title)}</strong><span>${esc(body)}</span><small>${esc(String(n.created_at || '').slice(0, 16))}</small></a>`;
    }).join('')
    : `<p class="notif-empty">${esc(t.noNotifs)}</p>`;

  return `<details class="notif-wrap">
<summary class="notif-btn" aria-label="${esc(t.notifTitle)}">🔔 ${badge}</summary>
<div class="notif-menu" role="region" aria-label="${esc(t.notifTitle)}">
<div class="notif-head"><strong>${esc(t.notifTitle)}</strong><span>${count}</span></div>
<div class="notif-list">${items}</div>
</div>
</details>`;
}

function layout(opts) {
  const { lang, path, title, body, footer, user, csrf, notifications, unreadCount } = opts;
  const t = T[lang] || T.ar, other = lang === 'ar' ? 'en' : 'ar', ar = lang === 'ar';
  const links = [[`/${lang}/listings`, ar ? 'الإعلانات' : 'Listings']];
  if (user?.role === 'seller') links.push([`/${lang}/seller/listings`, ar ? 'إعلاناتي' : 'My listings'], [`/${lang}/requests`, ar ? 'الطلبات' : 'Requests']);
  if (user?.role === 'buyer') links.push([`/${lang}/requests`, ar ? 'طلباتي' : 'My requests']);
  if (user?.role === 'admin') links.push([`/${lang}/admin`, ar ? 'لوحة التحكم' : 'Admin panel']);
  const navLinks = links.map(([h, l]) => `<a class="navl" href="${h}">${l}</a>`).join('');
  const bellHtml = user ? renderBell(lang, t, notifications, unreadCount) : '';

  return `<!doctype html><html lang="${lang}" dir="${t.dir}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>
<link rel="icon" href="/static/img/logo.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&family=Roboto:wght@400;500;700&display=swap">
<link rel="stylesheet" href="/static/css/style.css"></head><body>
<header class="top"><div class="wrap bar">
<a class="brand" href="/${lang}"><img src="/static/img/logo.svg" alt="" width="32" height="32"><span>${t.name}</span></a>
<nav>${navLinks}<a class="lang" href="/${other}${path}" hreflang="${other}">${t.other}</a>${bellHtml}
${user ? `<a class="btn ghost" href="/${lang}/account">${lang === 'ar' ? 'حسابي' : 'My account'}</a><form class="inline" method="post" action="/logout"><input type="hidden" name="_csrf" value="${csrf}"><input type="hidden" name="lang" value="${lang}"><button class="linkbtn">${lang === 'ar' ? 'تسجيل الخروج' : 'Log out'}</button></form>` : `<a class="btn ghost" href="/${lang}/login">${t.login}</a><a class="btn solid" href="/${lang}/register">${t.register}</a>`}</nav></div></header>
<main>${body}</main>
<footer class="foot"><div class="wrap" dir="ltr">${esc(footer)}</div></footer><script src="/static/js/app.js" defer></script></body></html>`;
}

function adminScoreBadge(lang, listing = {}) {
  const t = T[lang] || T.ar;
  const rating = Number(listing.admin_rating || 0);
  const verified = Number(listing.verification_level || 0) >= 2 || rating >= 4;
  const stars = rating > 0 ? `★ ${rating.toFixed(1)}/5` : '';
  const cls = verified ? 'trust-badge verified' : 'trust-badge';
  const label = verified ? t.verifiedBadge : t.unverifiedBadge;
  const note = listing.admin_review_note ? `<p class="trust-note">${esc(listing.admin_review_note)}</p>` : '';
  return `<div class="${cls}"><span>${esc(label)}</span>${stars ? `<strong>${esc(stars)}</strong>` : ''}${note}</div>`;
}

function home(lang) {
  const t = T[lang] || T.ar;
  return `<section class="hero"><div class="wrap hero-grid"><div>
<span class="pill">${t.status}</span><h1>${t.h1}</h1><p class="lead">${t.lead}</p>
<div class="cta"><a class="btn solid lg" href="/${lang}/register">${t.register}</a><a class="btn outline lg" href="/${lang}/login">${t.login}</a></div></div>
<aside class="card" aria-label="${t.cardTag}"><div class="card-top"><span>${t.cardSector}</span><em>${t.cardTag}</em></div>
<div class="redact" role="img" aria-label="${t.cardHidden}"><span>${t.cardHidden}</span></div>
<dl>${t.cardRows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></aside></div></section>
<section class="band"><div class="wrap"><h2>${t.whyH}</h2><div class="cols">${t.why.map(([h, p]) => `<div><h3>${h}</h3><p>${p}</p></div>`).join('')}</div></div></section>
<section class="wrap how"><h2>${t.howH}</h2><ol>${t.how.map((s) => `<li>${s}</li>`).join('')}</ol></section>
<section class="final"><div class="wrap"><h2>${t.ctaH}</h2><p>${t.ctaP}</p><a class="btn solid lg" href="/${lang}/register">${t.register}</a></div></section>`;
}

function auth(lang, kind) {
  const t = T[lang] || T.ar, reg = kind === 'register';
  return `<section class="wrap authbox"><h1>${reg ? t.regTitle : t.loginTitle}</h1><p class="note">${t.authSoon}</p>
<form onsubmit="return false">${reg ? `<label>${t.fullName}<input disabled></label>` : ''}<label>${t.email}<input type="email" disabled></label>
<label>${t.pass}<input type="password" disabled></label><button class="btn solid lg" disabled>${reg ? t.register : t.login}</button></form>
<p>${reg ? t.haveAcc : t.noAcc} <a href="/${lang}/${reg ? 'login' : 'register'}">${reg ? t.login : t.register}</a></p></section>`;
}

function adminSettings(footer, msg) {
  return `<section class="wrap authbox"><h1>إعدادات النظام</h1>${msg ? `<p class="note">${esc(msg)}</p>` : ''}
<form method="post" action="/admin/settings"><label>رمز المسؤول (ADMIN_TOKEN)<input type="password" name="token" required autocomplete="off"></label>
<label>نص التذييل / Footer text<input name="footer_text" value="${esc(footer)}" maxlength="200" required dir="auto"></label>
<button class="btn solid lg">حفظ التغييرات</button></form></section>`;
}

module.exports = { T, layout, home, auth, adminSettings, adminScoreBadge };
