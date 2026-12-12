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
    navHome: 'الرئيسية', navBusinesses: 'المشاريع', navFranchises: 'الفرانشايز', navSelling: 'البيع', navValuation: 'التقييم', navResources: 'الموارد',
    sellCtaTop: 'اعرض مشروعك للبيع',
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
    navHome: 'Home', navBusinesses: 'Businesses', navFranchises: 'Franchises', navSelling: 'Selling', navValuation: 'Valuation', navResources: 'Resources',
    sellCtaTop: 'Sell Your Business',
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

function renderDropdown(lang, label, links = []) {
  const menuItems = links.map(([href, text]) => `<a class="drop-item" href="/${lang}${href}">${esc(text)}</a>`).join('');
  return `<div class="nav-dd">
<button type="button" class="navl dd-btn" aria-expanded="false">${esc(label)} ▾</button>
<div class="dd-menu" role="menu">${menuItems}</div>
</div>`;
}

function layout(opts) {
  const { lang, path, title, body, footer, user, csrf, notifications, unreadCount } = opts;
  const t = T[lang] || T.ar, other = lang === 'ar' ? 'en' : 'ar', ar = lang === 'ar';

  const bizMenu = ar
    ? [['/listings', 'شراء مشروع قائم'], ['/m-and-a-vault', 'فرص كبرى واستحواذ'], ['/sectors', 'تصفح حسب القطاع'], ['/locations', 'تصفح حسب المحافظة'], ['/register', 'التسجيل كمشتري']]
    : [['/listings', 'Buy a Business'], ['/m-and-a-vault', 'M&A Vault: High Value'], ['/sectors', 'Browse by Sector'], ['/locations', 'Browse by Location'], ['/register', 'Register as a Buyer']];

  const franMenu = ar
    ? [['/listings?q=فرانشايز', 'فرص فرانشايز'], ['/listings?q=امتياز', 'إعادة بيع امتياز'], ['/seller/listings/new', 'الإعلان عن فرانشايز']]
    : [['/listings?q=franchise', 'Buy a Franchise'], ['/listings?q=resale', 'Buy a Franchise Resale'], ['/seller/listings/new', 'Advertise a Franchise']];

  const sellMenu = ar
    ? [['/seller/listings/new', 'اعرض مشروعك للبيع'], ['/seller/listings', 'إدارة إعلاناتي'], ['/requests', 'طلبات الاطلاع والـ NDA'], ['/valuation', 'تقييم قيمة المشروع']]
    : [['/seller/listings/new', 'Sell Your Business'], ['/seller/listings', 'My Listings'], ['/requests', 'NDA & Access Requests'], ['/valuation', 'Business Valuation']];

  const resMenu = ar
    ? [['/guides', 'أدلة بيع وشراء المشاريع'], ['/valuation', 'أداة ومؤشرات التقييم'], ['/faqs', 'الأسئلة الشائعة']]
    : [['/guides', 'Business Guides'], ['/valuation', 'Valuation Guide'], ['/faqs', 'FAQs']];

  const roleLinks = [];
  if (user?.role === 'seller') roleLinks.push([`/${lang}/seller/listings`, ar ? 'إعلاناتي' : 'My listings'], [`/${lang}/requests`, ar ? 'الطلبات' : 'Requests']);
  if (user?.role === 'buyer') roleLinks.push([`/${lang}/requests`, ar ? 'طلباتي' : 'My requests']);
  if (user?.role === 'admin') roleLinks.push([`/${lang}/admin`, ar ? 'لوحة التحكم' : 'Admin panel']);

  const navHtml = [
    `<a class="navl" href="/${lang}">${esc(t.navHome)}</a>`,
    renderDropdown(lang, t.navBusinesses, bizMenu),
    renderDropdown(lang, t.navFranchises, franMenu),
    renderDropdown(lang, t.navSelling, sellMenu),
    `<a class="navl" href="/${lang}/valuation">${esc(t.navValuation)}</a>`,
    renderDropdown(lang, t.navResources, resMenu),
    ...roleLinks.map(([h, l]) => `<a class="navl" href="${h}">${esc(l)}</a>`),
  ].join('');

  const bellHtml = user ? renderBell(lang, t, notifications, unreadCount) : '';

  return `<!doctype html><html lang="${lang}" dir="${t.dir}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>
<link rel="icon" href="/static/img/logo.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&family=Roboto:wght@400;500;700&display=swap">
<link rel="stylesheet" href="/static/css/style.css"></head><body>
<header class="top"><div class="wrap bar">
<a class="brand" href="/${lang}"><img src="/static/img/logo.svg" alt="" width="32" height="32"><span>${t.name}</span></a>
<nav>${navHtml}<a class="lang" href="/${other}${path}" hreflang="${other}">${t.other}</a>${bellHtml}
${user ? `<a class="btn ghost" href="/${lang}/account">${lang === 'ar' ? 'حسابي' : 'My account'}</a><form class="inline" method="post" action="/logout"><input type="hidden" name="_csrf" value="${csrf}"><input type="hidden" name="lang" value="${lang}"><button class="linkbtn">${lang === 'ar' ? 'تسجيل الخروج' : 'Log out'}</button></form>` : `<a class="btn ghost" href="/${lang}/login">${t.login}</a><a class="btn solid" href="/${lang}/register">${t.sellCtaTop}</a>`}</nav></div></header>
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

function directoryPage(lang, mode, items = []) {
  const ar = lang === 'ar';
  const isSec = mode === 'sectors';
  const heading = isSec ? (ar ? 'تصفح الفرص حسب القطاع' : 'Browse Opportunities by Sector') : (ar ? 'تصفح الفرص حسب المحافظة' : 'Browse Opportunities by Governorate');
  const sub = isSec
    ? (ar ? 'اختر قطاعًا تجاريًا لعرض المشاريع المتاحة فيه.' : 'Select a business sector to view active opportunities.')
    : (ar ? 'اختر محافظة لعرض الفرص القائمة بها.' : 'Select a governorate to view active opportunities.');
  const cards = items.map((it) => {
    const href = isSec ? `/${lang}/listings?cat=${encodeURIComponent(it.id)}` : `/${lang}/listings?gov=${encodeURIComponent(it.id)}`;
    const count = Number(it.count || 0);
    return `<a class="lcard dir-card" href="${href}"><strong>${esc(it.label)}</strong><span class="lc-meta">${count} ${ar ? 'إعلان منشور' : 'published'}</span></a>`;
  }).join('');
  return `<section class="wrap pagebox"><h1>${esc(heading)}</h1><p class="lead2">${esc(sub)}</p><div class="grid">${cards || `<p class="note">${ar ? 'لا توجد عناصر متاحة حالياً.' : 'No items available right now.'}</p>`}</div></section>`;
}

function guidesPage(lang) {
  const ar = lang === 'ar';
  const title = ar ? 'أدلة البيع والشراء وتقييم المشاريع' : 'Buying, Selling & Valuation Guides';
  const lead = ar
    ? 'خطوات عملية لتقييم مشروعك أو دراسة فرصة قائمة قبل طلب غرفة البيانات وتقديم العروض.'
    : 'Practical steps for valuing a business or reviewing an active opportunity before requesting data room access.';
  const sections = ar
    ? [
        ['تقييم المشاريع القائمة', 'قارن صافي الربح السنوي واستقرار التدفقات النقدية وسنوات التشغيل مع السعر المطلوب، وراجع جاهزية الفريق التشغيلي.'],
        ['تجهيز غرفة البيانات السرية', 'أرفق القوائم المالية والسجل التجاري والبطاقة الضريبية وبيانات المقر أو الإيجار ليطلع عليها المشترون المعتمدون بعد الـ NDA.'],
        ['التفاوض وإتمام الصفقة بأمان', 'حافظ على سرية الهوية في البيانات العامة، والتزم بالتواصل داخل غرفة الصفقة، وأبرم العقود مع محاميك ومحاسبك.'],
      ]
    : [
        ['Valuing Existing Businesses', 'Compare annual net profit, cash flow consistency, operating years, and team readiness against the asking price.'],
        ['Preparing the Data Room', 'Upload financial statements, commercial register, tax card, and premises details for NDA-approved buyers.'],
        ['Negotiating & Closing Safely', 'Keep public listings blind, keep deal messages inside the deal room, and close with your legal and accounting advisors.'],
      ];
  return `<section class="wrap pagebox"><h1>${esc(title)}</h1><p class="lead2">${esc(lead)}</p><div class="cols">${sections.map(([h, p]) => `<div class="lcard"><h3>${esc(h)}</h3><p class="lc-sum">${esc(p)}</p></div>`).join('')}</div><p style="margin-top:1.5rem"><a class="btn solid" href="/${lang}/listings">${ar ? 'استعرض الفرص' : 'Browse Listings'}</a> <a class="btn plain" href="/${lang}/seller/listings/new">${ar ? 'اعرض مشروعك' : 'Sell Your Business'}</a></p></section>`;
}

function valuationPage(lang) {
  const ar = lang === 'ar';
  const title = ar ? 'تقييم قيمة المشروع التجاري' : 'Business Valuation Guide';
  const lead = ar
    ? 'كيف تُقدّر القيمة العادلة لنشاط قائم؟ يعتمد التقييم المبدئي عادة على صافي الربح السنوي أو التدفق النقدي، ومدة التشغيل، وحالة الأصول والعقود.'
    : 'How is an existing business valued? Initial valuation typically weighs annual net profit or cash flow, operating history, assets, and lease stability.';
  const points = ar
    ? [
        ['مضاعف صافي الربح والتدفق النقدي', 'يختلف المضاعف حسب القطاع وحجم النشاط واستقرار الأرباح خلال السنوات الأخيرة.'],
        ['الأصول والمخزون والملكية الفكرية', 'احتسب القيمة الفعلية للمعدات والتجهيزات والمخزون القابل للبيع والهوية أو العقود السارية.'],
        ['اعتماد التقييم والمراجعة في نانو', 'تقوم الإدارة بمراجعة الإعلانات وتقييمها وتوثيقها قبل النشر لرفع مستوى الثقة للمشترين.'],
      ]
    : [
        ['Profit & Cash Flow Multiples', 'Multiples vary by sector, scale, and earnings consistency over recent years.'],
        ['Assets, Stock & Goodwill', 'Account for equipment, inventory, active contracts, and operational goodwill.'],
        ['Nano Review & Trust Scoring', 'Listings undergo admin review and rating before publication to support buyer confidence.'],
      ];
  return `<section class="wrap pagebox"><h1>${esc(title)}</h1><p class="lead2">${esc(lead)}</p><div class="cols">${points.map(([h, p]) => `<div class="lcard"><h3>${esc(h)}</h3><p class="lc-sum">${esc(p)}</p></div>`).join('')}</div><p style="margin-top:1.5rem"><a class="btn solid" href="/${lang}/seller/listings/new">${ar ? 'ابدأ بإضافة مشروعك' : 'List Your Business'}</a> <a class="btn plain" href="/${lang}/listings">${ar ? 'تصفح الفرص' : 'View Listings'}</a></p></section>`;
}

function faqsPage(lang) {
  const ar = lang === 'ar';
  const title = ar ? 'الأسئلة الشائعة' : 'Frequently Asked Questions';
  const faqs = ar
    ? [
        ['هل يظهر اسم مشروعي للعامة في الإعلان؟', 'لا؛ الإعلان العام يوضح القطاع والمحافظة والأرقام الأساسية فقط لحماية سرية نشاطك.'],
        ['كيف يطّلع المشتري على التفاصيل السرية؟', 'بعد موافقته على اتفاقية السرية (NDA) وإرسال طلب الاطلاع، وموافقتك أنت كمالك للإعلان.'],
        ['هل تتدخل نانو في تحصيل الأموال؟', 'لا؛ نانو يوفّر بيئة عرض وطلب وغرفة بيانات وصفقات، ويتم إتمام التعاقد والتحويل بين الطرفين ومختصيهما.'],
      ]
    : [
        ['Is my business name shown publicly?', 'No; public listings show the sector, location, and key figures while keeping your business identity confidential.'],
        ['How does a buyer access confidential details?', 'Only after signing the NDA, submitting an access request, and receiving your approval as the listing owner.'],
        ['Does Nano hold deal funds?', 'No; Nano provides listing discovery, NDA access requests, data room, and deal negotiation while parties close directly.'],
      ];
  return `<section class="wrap pagebox"><h1>${esc(title)}</h1><div class="rows">${faqs.map(([q, a]) => `<div class="rowc"><div><strong>${esc(q)}</strong><p class="dsum">${esc(a)}</p></div></div>`).join('')}</div></section>`;
}

function home(lang) {
  const t = T[lang] || T.ar, ar = lang === 'ar';
  return `<section class="hero"><div class="wrap hero-grid"><div>
<span class="pill">${t.status}</span><h1>${t.h1}</h1><p class="lead">${t.lead}</p>
<form class="hero-search" method="get" action="/${lang}/listings"><input name="q" placeholder="${ar ? 'ابحث عن نشاط أو قطاع أو كلمة مفتاحية...' : 'Search business, sector, or keyword...'}"><button class="btn solid lg">${ar ? 'بحث' : 'Search'}</button><a class="btn outline lg" href="/${lang}/listings">${ar ? 'بحث متقدم' : 'Advanced'}</a></form>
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

module.exports = { T, layout, home, auth, adminSettings, adminScoreBadge, directoryPage, guidesPage, valuationPage, faqsPage };
