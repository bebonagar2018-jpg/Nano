'use strict';
const crypto = require('crypto');
const { governorates, isGov } = require('./geo');

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeEq = (a, b) => typeof a === 'string' && typeof b === 'string' && a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const ascii = (s) => String(s).replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 0x6f0);

const DEAL = { full_sale: ['بيع كامل', 'Full sale'], partner_stake: ['بيع حصة شريك', 'Partner stake'], asset_sale: ['بيع أصول', 'Asset sale'], dormant_company: ['شركة خاملة بسجل', 'Dormant company'] };
const LEGAL = { sole_proprietorship: ['منشأة فردية', 'Sole proprietorship'], llc: ['ذات مسؤولية محدودة', 'LLC'], one_person_company: ['شركة الشخص الواحد', 'One-person company'], joint_stock: ['شركة مساهمة', 'Joint stock'], unregistered: ['غير مسجّل', 'Unregistered'] };
const PREM = { owned: ['ملك', 'Owned'], leased: ['إيجار', 'Leased'], none: ['بدون مقر', 'No premises'] };
const STATUS = { draft: ['مسودة', 'Draft'], published: ['منشور', 'Published'], sold: ['تم البيع', 'Sold'], archived: ['مؤرشف', 'Archived'], pending_review: ['قيد المراجعة', 'In review'] };
const REQ = { pending: ['قيد المراجعة', 'Pending'], approved: ['تمت الموافقة', 'Approved'], rejected: ['مرفوض', 'Rejected'] };
const DOC_TYPES = { commercial_reg: ['سجل تجاري', 'Commercial register'], tax_card: ['بطاقة ضريبية', 'Tax card'], financial: ['قوائم مالية', 'Financials'], lease: ['عقد مقر / إيجار', 'Lease / premises'], other: ['مستند آخر', 'Other document'] };
const PRICE = [250e3, 1e6, 5e6, 20e6], REVENUE = [500e3, 2e6, 10e6, 50e6], PAGE = 12;

const L = { // [ar, en]
  listings: ['الإعلانات', 'Listings'], mine: ['إعلاناتي', 'My listings'], requests: ['الطلبات', 'Requests'], myReq: ['طلباتي', 'My requests'],
  feedSub: ['مشاريع قائمة للبيع في مصر. الأسماء والتفاصيل الدقيقة مخفية حتى موافقة المالك.', 'Businesses for sale in Egypt. Names and exact details stay hidden until the owner approves.'],
  search: ['بحث', 'Search'], searchPh: ['ابحث في العناوين والملخصات', 'Search titles and summaries'], allGov: ['كل المحافظات', 'All governorates'], allCat: ['كل القطاعات', 'All sectors'], allPrice: ['أي سعر', 'Any price'],
  sort: ['الترتيب', 'Sort'], sNew: ['الأحدث', 'Newest'], sPA: ['السعر: الأقل أولًا', 'Price: low to high'], sPD: ['السعر: الأعلى أولًا', 'Price: high to low'],
  apply: ['تطبيق', 'Apply'], reset: ['إعادة ضبط', 'Reset'], none: ['لا توجد إعلانات مطابقة.', 'No listings match.'], prev: ['السابق', 'Previous'], next: ['التالي', 'Next'],
  blind: ['إعلان سري', 'Blind listing'], revealed: ['تفاصيل مكشوفة', 'Details revealed'], price: ['السعر المطلوب', 'Asking price'], revenue: ['الإيراد السنوي', 'Annual revenue'], years: ['سنوات التشغيل', 'Years operating'],
  deal: ['نوع الصفقة', 'Deal type'], view: ['عرض التفاصيل', 'View details'], sector: ['القطاع', 'Sector'], location: ['المحافظة', 'Governorate'], summary: ['الملخص', 'Summary'],
  blindNote: ['الاسم والأرقام الدقيقة والتفاصيل مخفية حتى يوافق المالك على طلبك.', 'The name, exact figures and details stay hidden until the owner approves your request.'],
  name: ['اسم النشاط', 'Business name'], phone: ['هاتف المالك', 'Owner phone'], net: ['صافي الربح السنوي', 'Annual net profit'], employees: ['عدد الموظفين', 'Employees'], legal: ['الشكل القانوني', 'Legal form'],
  register: ['السجل التجاري', 'Commercial register'], tax: ['البطاقة الضريبية', 'Tax card'], premises: ['المقر', 'Premises'], ownerDep: ['اعتماد النشاط على المالك', 'Owner dependence'], reason: ['سبب البيع', 'Reason for sale'], notes: ['تفاصيل إضافية', 'Additional details'],
  yes: ['نعم', 'Yes'], no: ['لا', 'No'], loginReq: ['سجّل الدخول كمشتري لطلب الاطلاع.', 'Log in as a buyer to request access.'], login: ['تسجيل الدخول', 'Log in'], registerBtn: ['إنشاء حساب', 'Create account'],
  reqT: ['طلب الاطلاع وتوقيع اتفاقية السرية', 'Request access and sign the NDA'],
  nda: ['أتعهد بالحفاظ على سرية كل ما يُكشف لي عن هذا النشاط، وبعدم مشاركته مع أي طرف أو استخدامه لغير تقييم الصفقة. هذا إقرار إلكتروني بسيط ولا يغني عن عقد سرية يراجعه محامٍ.', 'I will keep everything revealed to me about this business confidential, not share it, and use it only to evaluate the deal. This is a simple electronic acknowledgement and does not replace an NDA reviewed by a lawyer.'],
  agree: ['أوافق على اتفاقية السرية أعلاه', 'I agree to the NDA above'], msg: ['رسالة للمالك (اختياري)', 'Message to the owner (optional)'], send: ['إرسال الطلب', 'Send request'],
  pending: ['طلبك قيد المراجعة لدى المالك.', 'Your request is awaiting the owner.'], rejected: ['رفض المالك طلبك.', 'The owner declined your request.'],
  approved: ['وافق المالك على طلبك. التفاصيل التالية سرّية.', 'The owner approved your request. The details below are confidential.'],
  sellerCant: ['حسابات البايع لا تطلب الاطلاع على إعلانات الآخرين.', 'Seller accounts cannot request access to other listings.'],
  owner: ['هذا إعلانك. تراه كاملًا، والجمهور يرى النسخة السرية.', 'This is your listing. You see everything; the public sees the blind version.'], admin: ['عرض المدير: كل التفاصيل ظاهرة.', 'Admin view: all details visible.'],
  dealLink: ['العروض والرسائل', 'Offers & messages'], edit: ['تعديل', 'Edit'], preview: ['معاينة كما يراه الجمهور', 'Preview as the public sees it'], draftNote: ['هذا الإعلان غير منشور.', 'This listing is not published.'],
  newL: ['إعلان جديد', 'New listing'], editL: ['تعديل الإعلان', 'Edit listing'], none2: ['لا توجد إعلانات بعد.', 'No listings yet.'], reqCount: ['طلب معلّق', 'pending'],
  publish: ['نشر', 'Publish'], unpublish: ['إلغاء النشر', 'Unpublish'], sold: ['تم البيع', 'Mark sold'], archive: ['أرشفة', 'Archive'],
  pub: ['البيانات العامة (تظهر للجميع)', 'Public details (visible to everyone)'], priv: ['البيانات السرية (تُكشف فقط بموافقتك)', 'Private details (revealed only with your approval)'],
  warn: ['لا تكتب اسم النشاط أو هاتفًا أو بريدًا أو رابطًا في الحقول العامة. الأرقام تظهر للجمهور كنطاقات فقط.', 'Do not write the business name, phone, email or link in public fields. Figures are shown publicly as ranges only.'],
  titleAr: ['عنوان عام بالعربية', 'Public title (Arabic)'], titleEn: ['عنوان عام بالإنجليزية (اختياري)', 'Public title (English, optional)'], sumAr: ['ملخص عام بالعربية', 'Public summary (Arabic)'], sumEn: ['ملخص عام بالإنجليزية (اختياري)', 'Public summary (English, optional)'],
  priceIn: ['السعر المطلوب (ج.م)', 'Asking price (EGP)'], revIn: ['الإيراد السنوي (ج.م)', 'Annual revenue (EGP)'], netIn: ['صافي الربح السنوي (ج.م)', 'Annual net profit (EGP)'],
  save: ['حفظ', 'Save'], pick: ['اختر', 'Choose'], none3: ['—', '—'], noReq: ['لا توجد طلبات.', 'No requests.'], approve: ['موافقة', 'Approve'], reject: ['رفض', 'Reject'], revoke: ['سحب الموافقة', 'Revoke'],
  from: ['من', 'From'], country: ['الدولة', 'Country'], on: ['بتاريخ', 'On'], forL: ['الإعلان', 'Listing'], email: ['البريد', 'Email'], open: ['فتح', 'Open'],
  adminScore: ['تقييم ومصداقية الإدارة', 'Admin rating & trust'], verifiedTxt: ['موثّق من نانو', 'Verified by Nano'], unverifiedTxt: ['قيد التقييم', 'Pending review'],
  dataRoom: ['غرفة البيانات السرية (بعد موافقة NDA)', 'Confidential Data Room (Post-NDA)'],
  dataRoomNote: ['هذه الأوراق والتفاصيل متاحة لك لأن طلب الـ NDA الخاص بك تمت الموافقة عليه.', 'These documents and details are unlocked because your NDA request was approved.'],
  noDocs: ['لا توجد مستندات إضافية مرفقة حالياً؛ راجع التفاصيل السرية وغرفة الصفقة.', 'No additional files attached yet; review confidential details and the deal room.'],
  docOpen: ['فتح المستند', 'Open document'],
  docsMgr: ['مستندات غرفة البيانات السرية (تظهر للمشتري بعد موافقة NDA)', 'Confidential Data Room Documents (shown post-NDA)'],
  docTitle: ['اسم المستند', 'Document title'], docType: ['نوع المستند', 'Document type'], docUrl: ['رابط المستند (https:// أو /...)', 'Document URL (https:// or /...)'], docNotes: ['ملاحظة مختصرة (اختياري)', 'Short note (optional)'],
  docAdd: ['إضافة مستند', 'Add document'], docDel: ['حذف', 'Delete'], docSaved: ['تم تحديث مستندات غرفة البيانات.', 'Data room documents updated.'],
  eDoc: ['أدخل اسم المستند ورابطاً صحيحاً يبدأ بـ https:// أو http:// أو /.', 'Enter a document title and a valid URL starting with https://, http://, or /.'],
  eTitle: ['العنوان العام (٥ أحرف على الأقل) والملخص (٢٠ حرفًا على الأقل) مطلوبان.', 'A public title (5+ chars) and summary (20+ chars) are required.'],
  eCat: ['اختر القطاع.', 'Choose a sector.'], eGov: ['اختر محافظة مصرية.', 'Choose an Egyptian governorate.'], eDeal: ['اختر نوع الصفقة.', 'Choose a deal type.'],
  eNum: ['تحقق من الأرقام (أرقام صحيحة فقط، والسعر مطلوب).', 'Check the numbers (whole numbers only; price is required).'], eName: ['اسم النشاط وهاتف المالك مطلوبان.', 'Business name and owner phone are required.'],
  eLeak: ['الحقول العامة تحتوي على اسم النشاط أو هاتف أو بريد أو رابط. أزلها للحفاظ على السرية.', 'Public fields contain the business name, a phone, email or link. Remove it to keep the listing blind.'],
  eForbid: ['غير مسموح لهذا الحساب.', 'Not allowed for this account.'], eNda: ['يجب الموافقة على اتفاقية السرية.', 'You must agree to the NDA.'], eCsrf: ['انتهت صلاحية الصفحة. حدّثها وأعد المحاولة.', 'This page expired. Reload and try again.'], e404: ['غير موجود.', 'Not found.'],
};

module.exports = function makeListings(db, { send: send0, readBody, layout, footer, notifyMail }) {
  const send = (...a) => (send0(...a), true);
  const q = (sql, ...a) => db.prepare(sql).get(...a), all = (sql, ...a) => db.prepare(sql).all(...a), run = (sql, ...a) => db.prepare(sql).run(...a);
  const tr = (lang) => (k) => L[k][lang === 'ar' ? 0 : 1];
  const pick = (map, k, lang) => (map[k] || ['', ''])[lang === 'ar' ? 0 : 1];
  const nf = (lang) => new Intl.NumberFormat(lang === 'ar' ? 'ar-EG' : 'en-US');
  const cur = (lang) => (lang === 'ar' ? 'ج.م' : 'EGP');
  const money = (n, lang) => (n == null ? '—' : `${nf(lang).format(n)}${cur(lang)}`);
  const short = (n, lang) => { const f = (x) => nf(lang).format(x); return n >= 1e6 ? f(n / 1e6) + (lang === 'ar' ? ' مليون' : 'M') : n >= 1e3 ? f(n / 1e3) + (lang === 'ar' ? ' ألف' : 'K') : f(n); };
  const bucket = (v, e) => { const i = e.findIndex((x) => v < x); return i < 0 ? e.length : i; };
  const range = (v, e, lang) => { if (v == null) return '—'; const i = bucket(v, e), c = cur(lang), s = (n) => short(n, lang), ar = lang === 'ar';
    return i === 0 ? (ar ? `أقل من ${s(e[0])}${c}` : `Under ${c}${s(e[0])}`) : i === e.length ? (ar ? `أكثر من ${s(e[i - 1])}${c}` : `Over ${c}${s(e[i - 1])}`) : (ar ? `${s(e[i - 1])} –${s(e[i])} ${c}` : `${c} ${s(e[i - 1])}–${s(e[i])}`); };
  const yearsLbl = (y, lang) => y == null ? '—' : [['أقل من سنتين', 'Under 2 years'], ['من ٢ إلى ٥ سنوات', '2–5 years'], ['من ٥ إلى ١٠ سنوات', '5–10 years'], ['أكثر من ١٠ سنوات', 'Over 10 years']][y < 2 ? 0 : y < 5 ? 1 : y < 10 ? 2 : 3][lang === 'ar' ? 0 : 1];
  const govName = (id, lang) => governorates(lang).find((g) => g[0] === id)?.[1] || id;
  const cats = () => all('SELECT id,name_ar,name_en FROM categories ORDER BY id');
  const safeDocUrl = (raw) => {
    const s = String(raw || '').trim();
    if (!s || s.length > 500) return '';
    if (/^\/(?!\/)/.test(s)) return s;
    try {
      const u = new URL(s);
      if (u.protocol === 'https:' || u.protocol === 'http:') return u.toString();
    } catch (_) {}
    return '';
  };

  function pushNotif(userId, type, titleAr, titleEn, bodyAr, bodyEn, linkPath) {
    if (!userId) return;
    try {
      run(
        `INSERT INTO notifications(user_id, type, title_ar, title_en, body_ar, body_en, link_path) VALUES(?,?,?,?,?,?,?)`,
        userId, type, titleAr, titleEn, bodyAr, bodyEn, linkPath
      );
    } catch (_) {}
    if (typeof notifyMail === 'function') {
      try { notifyMail({ userId, type, titleAr, titleEn, bodyAr, bodyEn, linkPath }); } catch (_) {}
    }
  }

  // The ONLY shape that ever reaches a public/blind view. No name, phone, exact figures or owner identity.
  const teaser = (r, lang) => ({ id: r.id, title: (lang === 'en' && r.title_en) || r.title_ar, summary: (lang === 'en' && r.description_en) || r.description_ar || '',
    sector: lang === 'ar' ? r.name_ar : r.name_en, gov: govName(r.governorate, lang), price: range(r.asking_price_egp, PRICE, lang), revenue: range(r.annual_revenue_egp, REVENUE, lang),
    years: yearsLbl(r.years_operating, lang), deal: pick(DEAL, r.deal_type, lang) });

  const isStaff = (u) => u?.role === 'admin';
  const canManage = (u, r) => u && (isStaff(u) || (u.role === 'seller' && u.id === r.owner_id));

  async function handle(req, res, url, p) {
    const mm = p.match(/^\/(ar|en)\/((?:listings|seller\/listings|requests)(?:\/[a-z0-9]+)*)$/); if (!mm) return false;
    const lang = mm[1], seg = mm[2].split('/'), t = tr(lang), post = req.method === 'POST', u = req.user;
    if (!post && req.method !== 'GET') return false;
    const page = (title, body, code = 200) => send(res, code, layout({ lang, path: p.slice(3) + url.search, title: `Nano — ${title}`, body, footer: footer(), user: u, csrf: req.csrf }), 'text/html; charset=utf-8');
    const box = (title, inner, wide) => `<section class="wrap ${wide ? 'pagebox' : 'authbox'}"><h1>${esc(title)}</h1>${inner}</section>`;
    const fail = (code, k) => page('Nano', box('Nano', `<p class="err" role="alert">${esc(t(k))}</p>`), code);
    const go = (to) => send(res, 302, '', 'text/plain', { Location: to });
    const csrf = `<input type="hidden" name="_csrf" value="${req.csrf}">`; let f = new URLSearchParams(); if (post) { f = new URLSearchParams(await readBody(req)); if (!safeEq(f.get('_csrf'), req.csrf)) return fail(403, 'eCsrf'); } const g = (k) => (f.get(k) \vert{}\vert{} '').trim(); const needLogin = () => go(`/${lang}/login`);
    const sellerOk = u && u.role === 'seller' && u.country === 'EG';

    const card = (r) => {
      const c = teaser(r, lang);
      const rVal = Number(r.admin_rating || 0);
      const rBadge = rVal > 0 ? ` <span class="badge ok">★ ${rVal.toFixed(1)}/5</span>` : '';
      return `<article class="lcard"><div class="lc-top"><span class="badge">${t('blind')}</span>${rBadge}<span class="lc-meta">${esc(c.sector)} ·${esc(c.gov)}</span></div>
<h3><a href="/${lang}/listings/${c.id}">${esc(c.title)}</a></h3><p class="lc-sum">${esc(c.summary)}</p>
<dl><div><dt>${t('price')}</dt><dd>${esc(c.price)}</dd></div><div><dt>${t('revenue')}</dt><dd>${esc(c.revenue)}</dd></div><div><dt>${t('years')}</dt><dd>${esc(c.years)}</dd></div></dl>
<a class="btn solid" href="/${lang}/listings/${c.id}">${t('view')}</a></article>`;
    };
    const opt = (v, label, sel) => `<option value="${esc(v)}"${String(v) === String(sel) ? ' selected' : ''}>${esc(label)}</option>`;

    // ---------- public feed ----------
    if (seg[0] === 'listings' && seg.length === 1) {
      const qs = url.searchParams, qv = (qs.get('q') || '').trim().slice(0, 80), gv = qs.get('gov') || '', cat = /^\d+$/.test(qs.get('cat') || '') ? qs.get('cat') : '', pr = qs.get('price') ?? '', sort = ['new', 'pa', 'pd'].includes(qs.get('sort')) ? qs.get('sort') : 'new';
      const page_ = Math.max(1, parseInt(qs.get('page'), 10) || 1), w = ["l.status='published'", "l.owner_id IN (SELECT id FROM users WHERE status='active')"], a = [];
      if (qv) { const like = `%${qv.replace(/[\\%_]/g, '\\$&')}%`; w.push("(l.title_ar LIKE ? ESCAPE '\\' OR l.title_en LIKE ? ESCAPE '\\' OR l.description_ar LIKE ? ESCAPE '\\' OR l.description_en LIKE ? ESCAPE '\\')"); a.push(like, like, like, like); }
      if (isGov(gv)) { w.push('l.governorate=?'); a.push(gv); }
      if (cat) { w.push('l.category_id=?'); a.push(Number(cat)); }
      if (/^[0-4]$/.test(pr)) { const i = +pr; if (i > 0) { w.push('l.asking_price_egp>=?'); a.push(PRICE[i - 1]); } if (i < PRICE.length) { w.push('l.asking_price_egp<?'); a.push(PRICE[i]); } }
      const where = w.join(' AND '), total = q(`SELECT COUNT(*) n FROM listings l WHERE ${where}`, ...a).n, order = { new: 'l.id DESC', pa: 'l.asking_price_egp ASC, l.id DESC', pd: 'l.asking_price_egp DESC, l.id DESC' }[sort];
      const rows = all(`SELECT l.id,l.governorate,l.title_ar,l.title_en,l.description_ar,l.description_en,l.asking_price_egp,l.annual_revenue_egp,l.years_operating,l.deal_type,l.admin_rating,c.name_ar,c.name_en FROM listings l JOIN categories c ON c.id=l.category_id WHERE ${where} ORDER BY${order} LIMIT ${PAGE} OFFSET${(page_ - 1) * PAGE}`, ...a);
      const pages = Math.max(1, Math.ceil(total / PAGE)), link = (n) => { const s = new URLSearchParams(qs); s.set('page', n); return `/${lang}/listings?${s}`; };
      const filters = `<form class="filters" method="get" action="/${lang}/listings"><label>${t('search')}<input name="q" value="${esc(qv)}" placeholder="${t('searchPh')}" maxlength="80"></label>
<label>${t('location')}<select name="gov"><option value="">${t('allGov')}</option>${governorates(lang).map(([v, n]) => opt(v, n, gv)).join('')}</select></label>
<label>${t('sector')}<select name="cat"><option value="">${t('allCat')}</option>${cats().map((c) => opt(c.id, lang === 'ar' ? c.name_ar : c.name_en, cat)).join('')}</select></label>
<label>${t('price')}<select name="price"><option value="">${t('allPrice')}</option>${[0, 1, 2, 3, 4].map((i) => opt(i, range(i === 0 ? PRICE[0] - 1 : PRICE[i - 1], PRICE, lang), pr)).join('')}</select></label>
<label>${t('sort')}<select name="sort">${opt('new', t('sNew'), sort)}${opt('pa', t('sPA'), sort)}${opt('pd', t('sPD'), sort)}</select></label>
<div class="fbtn"><button class="btn solid">${t('apply')}</button><a class="btn plain" href="/${lang}/listings">${t('reset')}</a></div></form>`;
      const nav = pages > 1 ? `<nav class="pager">${page_ > 1 ? `<a class="btn plain" href="${link(page_ - 1)}">${t('prev')}</a>` : ''}<span>${page_} / ${pages}</span>${page_ < pages ? `<a class="btn plain" href="${link(page_ + 1)}">${t('next')}</a>` : ''}</nav>` : '';
      return page(t('listings'), box(t('listings'), `<p class="lead2">${t('feedSub')}</p>${filters}<div class="grid">${rows.map(card).join('') || `<p class="note">${t('none')}</p>`}</div>${nav}`, true)); }  // ---------- listing details (blind vs revealed) ---------- if (seg[0] === 'listings' && /^\d+$/.test(seg[1] \vert{}\vert{} '') && (seg.length === 2 \vert{}\vert{} (seg.length === 3 && seg[2] === 'request'))) { const id = +seg[1], r = q('SELECT l.*,c.name_ar,c.name_en,p.business_name,p.contact_phone,p.notes FROM listings l JOIN categories c ON c.id=l.category_id LEFT JOIN listing_private p ON p.listing_id=l.id WHERE l.id=?', id); const ownerOn = r && q('SELECT status FROM users WHERE id=?', r.owner_id)?.status === 'active'; if (!r \vert{}\vert{} (r.status !== 'published' && !canManage(u, r)) \vert{}\vert{} (!ownerOn && !canManage(u, r))) return fail(404, 'e404'); if (seg.length === 3) { // buyer asks for access + signs NDA if (!post) return go(`/${lang}/listings/${id}`); if (!u) return needLogin(); if (u.role !== 'buyer' \vert{}\vert{} r.status !== 'published') return fail(403, 'eForbid'); if (f.get('agree') !== '1') return fail(400, 'eNda'); const info = run("INSERT OR IGNORE INTO nda_requests(listing_id,buyer_id,status,nda_accepted_at,message) VALUES(?,?,'pending',CURRENT_TIMESTAMP,?)", id, u.id, g('message').slice(0, 500)); if (info.changes > 0) { pushNotif( r.owner_id, 'nda_request', `طلب NDA جديد على: ${r.title_ar}`,
            `New NDA request on: ${r.title_en || r.title_ar}`,
            `قدّم ${u.full_name} طلب اطلاع وتوقيع اتفاقية سرية.`, `${u.full_name} submitted an NDA access request.`,
            `/requests`
          );
        }
        return go(`/${lang}/listings/${
