'use strict';
const { icon } = require('./icons');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const T = {
  ar: {
    dir: 'rtl', name: 'نانو', other: 'English', login: 'تسجيل الدخول', register: 'إنشاء حساب',
    title: 'نانو — بيع واشترِ المشاريع القائمة في مصر',
    status: 'قيد التأسيس',
    h1: 'بيع مشروعك أو اشترِ مشروعًا قائمًا، دون أن يعرف السوق اسمك',
    lead: 'نانو سوق للمشاريع والشركات القائمة في مصر. الإعلان لا يكشف اسم النشاط، والتفاصيل تُفتح فقط للمشتري الذي يوافق عليه المالك.',
    cardTag: 'مثال توضيحي', cardSector: 'مطاعم وكافيهات · القاهرة', cardRows: [['سنوات التشغيل', '٦'], ['صافي الربح السنوي', '٤٨٠ ألف ج.م'], ['سعر الطلب', '١٫٢ مليون ج.م'], ['السجل التجاري', 'مرفوع']], cardHidden: 'اسم النشاط مخفي حتى توافق',
    whyH: 'ما الذي يميز نانو',
    why: [['إعلان بلا اسم', 'يظهر القطاع والمنطقة والأرقام الأساسية فقط. اسم النشاط وبياناته تبقى عندك.'], ['التفاصيل بموافقتك', 'المشتري يوقّع اتفاقية سرية ويرسل طلبًا، وأنت وحدك تقرر من يرى المستندات.'], ['مستندات مصرية واضحة', 'السجل التجاري والبطاقة الضريبية والتراخيص وعقد الإيجار، وشارة تبيّن ما تم رفعه منها.']],
    howH: 'كيف تتم الصفقة', how: ['أضف نشاطك بدون اسمه، مع الأرقام والمستندات.', 'يطلب المشتري الاطلاع ويوقّع اتفاقية السرية.', 'توافق أنت، وتُفتح غرفة البيانات للمشتري.', 'تُنهيان الصفقة مع محاميكما ومحاسبكما. نانو لا يمسك الأموال.'],
    ctaH: 'ابدأ بحساب مجاني', ctaP: 'سجّل الآن لتكون من أوائل من يعرضون أو يتابعون الفرص عند الإطلاق.',
    authSoon: 'التسجيل وتسجيل الدخول يُفعَّلان في المرحلة التالية.', email: 'البريد الإلكتروني', pass: 'كلمة المرور', fullName: 'الاسم الكامل',
    loginTitle: 'تسجيل الدخول', regTitle: 'إنشاء حساب', haveAcc: 'لديك حساب؟', noAcc: 'ليس لديك حساب؟',
  },
  en: {
    dir: 'ltr', name: 'Nano', other: 'العربية', login: 'Log in', register: 'Create account',
    title: 'Nano — Buy and sell businesses in Egypt',
    status: 'In development',
    h1: 'Sell your business or buy one that already runs, without your name going around',
    lead: 'Nano is a marketplace for existing businesses and companies in Egypt. Listings never show the business name, and details open only to buyers the owner approves.',
    cardTag: 'Illustrative example', cardSector: 'Restaurants & cafés · Cairo', cardRows: [['Years operating', '6'], ['Annual net profit', 'EGP 480K'], ['Asking price', 'EGP 1.2M'], ['Commercial register', 'Uploaded']], cardHidden: 'Business name hidden until you approve',
    whyH: 'What makes Nano different',
    why: [['Listings without a name', 'Only the sector, area and key numbers are public. The name and details stay with you.'], ['Details with your approval', 'Buyers sign an NDA and send a request. You alone decide who sees the documents.'], ['Clear Egyptian documents', 'Commercial register, tax card, licences and lease, with a badge showing what was uploaded.']],
    howH: 'How a deal works', how: ['Add your business without its name, with numbers and documents.', 'A buyer requests access and signs the NDA.', 'You approve, and the buyer gets the data room.', 'You close with your lawyers and accountants. Nano never holds money.'],
    ctaH: 'Start with a free account', ctaP: 'Sign up now to be among the first to list or follow opportunities at launch.',
    authSoon: 'Sign-up and log-in are enabled in the next phase.', email: 'Email', pass: 'Password', fullName: 'Full name',
    loginTitle: 'Log in', regTitle: 'Create account', haveAcc: 'Already have an account?', noAcc: "Don't have an account?",
  },
};

function layout({ lang, path, title, body, footer, user, csrf }) {
  const t = T[lang], other = lang === 'ar' ? 'en' : 'ar', ar = lang === 'ar';
  const L2 = (h, a, e) => [h, ar ? a : e], role = user?.role;
  const buy = [L2(`/${lang}/listings`, 'تصفّح الأنشطة', 'Browse businesses')];
  if (role === 'buyer') buy.push(L2(`/${lang}/saved`, 'الإعلانات المحفوظة', 'Saved listings'), L2(`/${lang}/alerts`, 'تنبيهاتي', 'My alerts'), L2(`/${lang}/requests`, 'طلبات الاطلاع', 'Access requests'), L2(`/${lang}/purchases`, 'طلبات الشراء', 'Purchase requests'));
  if (!user) buy.push(L2(`/${lang}/register`, 'سجّل كمشتري', 'Register as a buyer'));
  const sell = [L2(role === 'seller' ? `/${lang}/seller/listings/new` : `/${lang}/register`, 'أضف إعلانًا', 'Create a listing')];
  if (role === 'seller') sell.push(L2(`/${lang}/seller/listings`, 'إعلاناتي', 'My listings'), L2(`/${lang}/requests`, 'طلبات الاطلاع', 'Access requests'), L2(`/${lang}/purchases`, 'طلبات الشراء', 'Purchase requests'));
  sell.push(L2(`/${lang}/guides/prepare-documents`, 'جهّز مستنداتك', 'Prepare your documents'));
  const guides = [L2(`/${lang}/guides/how-it-works`, 'كيف تعمل نانو', 'How Nano works'), L2(`/${lang}/guides/buyer-safety`, 'أمان المشتري', 'Buyer safety'), L2(`/${lang}/guides/seller-safety`, 'أمان البائع', 'Seller safety'), L2(`/${lang}/guides`, 'كل الأدلة', 'All guides')];
  const dd = (label, items) => `<details class="dd"><summary>${label}</summary><div class="dd-menu">${items.map(([h, l]) => `<a href="${h}">${l}</a>`).join('')}</div></details>`;
  const navLinks = dd(ar ? 'اشترِ نشاطًا' : 'Buy', buy) + dd(ar ? 'بِع نشاطك' : 'Sell', sell) + `<a class="navl" href="/${lang}/valuation">${ar ? 'قيّم نشاطك' : 'Valuation'}</a>` + dd(ar ? 'الأدلة' : 'Guides', guides)
    + (role === 'admin' ? `<a class="navl" href="/${lang}/admin">${ar ? 'لوحة التحكم' : 'Admin panel'}</a>` : '');
  const col = (h, items) => `<div><h4>${h}</h4>${items.map(([u2, l]) => `<a href="${u2}">${l}</a>`).join('')}</div>`;
  const fcols = col(ar ? 'اشترِ' : 'Buy', [L2(`/${lang}/listings`, 'تصفّح الأنشطة', 'Browse businesses'), L2(`/${lang}/register`, 'إنشاء حساب', 'Create account'), L2(`/${lang}/guides/buyer-safety`, 'أمان المشتري', 'Buyer safety')])
    + col(ar ? 'بِع' : 'Sell', [L2(`/${lang}/register`, 'أضف إعلانًا', 'Create a listing'), L2(`/${lang}/valuation`, 'قيّم نشاطك', 'Value your business'), L2(`/${lang}/guides/prepare-documents`, 'جهّز مستنداتك', 'Prepare your documents')])
    + col(ar ? 'الأدلة' : 'Resources', [L2(`/${lang}/guides/how-it-works`, 'كيف تعمل نانو', 'How Nano works'), L2(`/${lang}/guides/seller-safety`, 'أمان البائع', 'Seller safety'), L2(`/${lang}/guides`, 'كل الأدلة', 'All guides')])
    + col(ar ? 'حسابي' : 'Account', user ? [L2(`/${lang}/account`, 'حسابي', 'My account')] : [L2(`/${lang}/login`, 'تسجيل الدخول', 'Log in'), L2(`/${lang}/register`, 'إنشاء حساب', 'Create account')]);
  return `<!doctype html><html lang="${lang}" dir="${t.dir}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>
<link rel="icon" href="/static/img/logo.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&family=Roboto:wght@400;500;700&display=swap">
<link rel="stylesheet" href="/static/css/style.css"></head><body>
<header class="top"><div class="wrap bar">
<a class="brand" href="/${lang}"><img src="/static/img/logo.svg" alt="" width="32" height="32"><span>${t.name}</span></a>
<nav>${navLinks}<a class="lang" href="/${other}${path}" hreflang="${other}">${t.other}</a>
${user ? `<a class="btn ghost" href="/${lang}/account">${lang === 'ar' ? 'حسابي' : 'My account'}</a><form class="inline" method="post" action="/logout"><input type="hidden" name="_csrf" value="${csrf}"><input type="hidden" name="lang" value="${lang}"><button class="linkbtn">${lang === 'ar' ? 'تسجيل الخروج' : 'Log out'}</button></form>` : `<a class="btn ghost" href="/${lang}/login">${t.login}</a><a class="btn solid" href="/${lang}/register">${t.register}</a>`}</nav></div></header>
<main>${body}</main>
<footer class="foot"><div class="wrap foot-cols">${fcols}</div><div class="wrap foot-line" dir="ltr">${esc(footer)}</div></footer><script src="/static/js/app.js" defer></script></body></html>`;
}

function home(lang, cats = []) {
  const t = T[lang], ar = lang === 'ar';
  const sectors = `<section class="wrap sectors"><h2>${ar ? 'تصفّح حسب القطاع' : 'Browse by sector'}</h2>
<form class="quick" method="get" action="/${lang}/listings"><input name="q" maxlength="80" placeholder="${ar ? 'ابحث عن نشاط: مطعم، صيدلية، مصنع...' : 'Search a business: café, pharmacy, factory...'}" aria-label="${ar ? 'بحث' : 'Search'}"><button class="btn solid lg">${ar ? 'بحث' : 'Search'}</button></form>
<div class="tiles">${cats.map((c) => `<a class="tile" href="/${lang}/listings?cat=${c.id}">${icon(c.slug, 30)}<strong>${esc(ar ? c.name_ar : c.name_en)}</strong></a>`).join('')}</div></section>`;
  return `<section class="hero"><div class="wrap hero-grid"><div>
<span class="pill">${t.status}</span><h1>${t.h1}</h1><p class="lead">${t.lead}</p>
<div class="cta"><a class="btn solid lg" href="/${lang}/register">${t.register}</a><a class="btn outline lg" href="/${lang}/login">${t.login}</a></div></div>
<aside class="card" aria-label="${t.cardTag}"><div class="card-top"><span>${t.cardSector}</span><em>${t.cardTag}</em></div>
<div class="redact" role="img" aria-label="${t.cardHidden}"><span>${t.cardHidden}</span></div>
<dl>${t.cardRows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></aside></div></section>
${sectors}
<section class="band"><div class="wrap"><h2>${t.whyH}</h2><div class="cols">${t.why.map(([h, p]) => `<div><h3>${h}</h3><p>${p}</p></div>`).join('')}</div></div></section>
<section class="wrap how"><h2>${t.howH}</h2><ol>${t.how.map((s) => `<li>${s}</li>`).join('')}</ol></section>
<section class="final"><div class="wrap"><h2>${t.ctaH}</h2><p>${t.ctaP}</p><a class="btn solid lg" href="/${lang}/register">${t.register}</a></div></section>`;
}

function auth(lang, kind) {
  const t = T[lang], reg = kind === 'register';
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

module.exports = { T, layout, home, auth, adminSettings };
