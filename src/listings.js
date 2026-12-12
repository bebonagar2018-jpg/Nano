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

const L = {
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
  const money = (n, lang) => (n == null ? '—' : `${nf(lang).format(n)} ${cur(lang)}`);
  const short = (n, lang) => { const f = (x) => nf(lang).format(x); return n >= 1e6 ? f(n / 1e6) + (lang === 'ar' ? ' مليون' : 'M') : n >= 1e3 ? f(n / 1e3) + (lang === 'ar' ? ' ألف' : 'K') : f(n); };
  const bucket = (v, e) => { const i = e.findIndex((x) => v < x); return i < 0 ? e.length : i; };
  const range = (v, e, lang) => { if (v == null) return '—'; const i = bucket(v, e), c = cur(lang), s = (n) => short(n, lang), ar = lang === 'ar';
    return i === 0 ? (ar ? `أقل من ${s(e[0])} ${c}` : `Under ${c} ${s(e[0])}`) : i === e.length ? (ar ? `أكثر من ${s(e[i - 1])} ${c}` : `Over ${c} ${s(e[i - 1])}`) : (ar ? `${s(e[i - 1])} – ${s(e[i])} ${c}` : `${c} ${s(e[i - 1])}–${s(e[i])}`); };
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
        'INSERT INTO notifications(user_id, type, title_ar, title_en, body_ar, body_en, link_path) VALUES(?,?,?,?,?,?,?)',
        userId, type, titleAr, titleEn, bodyAr, bodyEn, linkPath
      );
    } catch (_) {}
    if (typeof notifyMail === 'function') {
      try { notifyMail({ userId, type, titleAr, titleEn, bodyAr, bodyEn, linkPath }); } catch (_) {}
    }
  }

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
    const csrf = `<input type="hidden" name="_csrf" value="${req.csrf}">`;
    let f = new URLSearchParams();
    if (post) { f = new URLSearchParams(await readBody(req)); if (!safeEq(f.get('_csrf'), req.csrf)) return fail(403, 'eCsrf'); }
    const g = (k) => (f.get(k) || '').trim();
    const needLogin = () => go(`/${lang}/login`);
    const sellerOk = u && u.role === 'seller' && u.country === 'EG';

    const card = (r) => {
      const c = teaser(r, lang);
      const rVal = Number(r.admin_rating || 0);
      const rBadge = rVal > 0 ? ` <span class="badge ok">★ ${rVal.toFixed(1)}/5</span>` : '';
      return `<article class="lcard"><div class="lc-top"><span class="badge">${t('blind')}</span>${rBadge}<span class="lc-meta">${esc(c.sector)} · ${esc(c.gov)}</span></div>
<h3><a href="/${lang}/listings/${c.id}">${esc(c.title)}</a></h3><p class="lc-sum">${esc(c.summary)}</p>
<dl><div><dt>${t('price')}</dt><dd>${esc(c.price)}</dd></div><div><dt>${t('revenue')}</dt><dd>${esc(c.revenue)}</dd></div><div><dt>${t('years')}</dt><dd>${esc(c.years)}</dd></div></dl>
<a class="btn solid" href="/${lang}/listings/${c.id}">${t('view')}</a></article>`;
    };
    const opt = (v, label, sel) => `<option value="${esc(v)}"${String(v) === String(sel) ? ' selected' : ''}>${esc(label)}</option>`;

    if (seg[0] === 'listings' && seg.length === 1) {
      const qs = url.searchParams, qv = (qs.get('q') || '').trim().slice(0, 80), gv = qs.get('gov') || '', cat = /^\d+$/.test(qs.get('cat') || '') ? qs.get('cat') : '', pr = qs.get('price') ?? '', sort = ['new', 'pa', 'pd'].includes(qs.get('sort')) ? qs.get('sort') : 'new';
      const page_ = Math.max(1, parseInt(qs.get('page'), 10) || 1), w = ["l.status='published'", "l.owner_id IN (SELECT id FROM users WHERE status='active')"], a = [];
      if (qv) { const like = `%${qv.replace(/[\\%_]/g, '\\$&')}%`; w.push("(l.title_ar LIKE ? ESCAPE '\\' OR l.title_en LIKE ? ESCAPE '\\' OR l.description_ar LIKE ? ESCAPE '\\' OR l.description_en LIKE ? ESCAPE '\\')"); a.push(like, like, like, like); }
      if (isGov(gv)) { w.push('l.governorate=?'); a.push(gv); }
      if (cat) { w.push('l.category_id=?'); a.push(Number(cat)); }
      if (/^[0-4]$/.test(pr)) { const i = +pr; if (i > 0) { w.push('l.asking_price_egp>=?'); a.push(PRICE[i - 1]); } if (i < PRICE.length) { w.push('l.asking_price_egp<?'); a.push(PRICE[i]); } }
      const where = w.join(' AND '), total = q(`SELECT COUNT(*) n FROM listings l WHERE ${where}`, ...a).n, order = { new: 'l.id DESC', pa: 'l.asking_price_egp ASC, l.id DESC', pd: 'l.asking_price_egp DESC, l.id DESC' }[sort];
      const rows = all(`SELECT l.id,l.governorate,l.title_ar,l.title_en,l.description_ar,l.description_en,l.asking_price_egp,l.annual_revenue_egp,l.years_operating,l.deal_type,l.admin_rating,c.name_ar,c.name_en FROM listings l JOIN categories c ON c.id=l.category_id WHERE ${where} ORDER BY ${order} LIMIT ${PAGE} OFFSET ${(page_ - 1) * PAGE}`, ...a);
      const pages = Math.max(1, Math.ceil(total / PAGE)), link = (n) => { const s = new URLSearchParams(qs); s.set('page', n); return `/${lang}/listings?${s}`; };
      const filters = `<form class="filters" method="get" action="/${lang}/listings"><label>${t('search')}<input name="q" value="${esc(qv)}" placeholder="${t('searchPh')}" maxlength="80"></label>
<label>${t('location')}<select name="gov"><option value="">${t('allGov')}</option>${governorates(lang).map(([v, n]) => opt(v, n, gv)).join('')}</select></label>
<label>${t('sector')}<select name="cat"><option value="">${t('allCat')}</option>${cats().map((c) => opt(c.id, lang === 'ar' ? c.name_ar : c.name_en, cat)).join('')}</select></label>
<label>${t('price')}<select name="price"><option value="">${t('allPrice')}</option>${[0, 1, 2, 3, 4].map((i) => opt(i, range(i === 0 ? PRICE[0] - 1 : PRICE[i - 1], PRICE, lang), pr)).join('')}</select></label>
<label>${t('sort')}<select name="sort">${opt('new', t('sNew'), sort)}${opt('pa', t('sPA'), sort)}${opt('pd', t('sPD'), sort)}</select></label>
<div class="fbtn"><button class="btn solid">${t('apply')}</button><a class="btn plain" href="/${lang}/listings">${t('reset')}</a></div></form>`;
      const nav = pages > 1 ? `<nav class="pager">${page_ > 1 ? `<a class="btn plain" href="${link(page_ - 1)}">${t('prev')}</a>` : ''}<span>${page_} / ${pages}</span>${page_ < pages ? `<a class="btn plain" href="${link(page_ + 1)}">${t('next')}</a>` : ''}</nav>` : '';
      return page(t('listings'), box(t('listings'), `<p class="lead2">${t('feedSub')}</p>${filters}<div class="grid">${rows.map(card).join('') || `<p class="note">${t('none')}</p>`}</div>${nav}`, true));
    }

    if (seg[0] === 'listings' && /^\d+$/.test(seg[1] || '') && (seg.length === 2 || (seg.length === 3 && seg[2] === 'request'))) {
      const id = +seg[1], r = q('SELECT l.*,c.name_ar,c.name_en,p.business_name,p.contact_phone,p.notes FROM listings l JOIN categories c ON c.id=l.category_id LEFT JOIN listing_private p ON p.listing_id=l.id WHERE l.id=?', id);
      const ownerOn = r && q('SELECT status FROM users WHERE id=?', r.owner_id)?.status === 'active';
      if (!r || (r.status !== 'published' && !canManage(u, r)) || (!ownerOn && !canManage(u, r))) return fail(404, 'e404');
      if (seg.length === 3) {
        if (!post) return go(`/${lang}/listings/${id}`);
        if (!u) return needLogin();
        if (u.role !== 'buyer' || r.status !== 'published') return fail(403, 'eForbid');
        if (f.get('agree') !== '1') return fail(400, 'eNda');
        const info = run("INSERT OR IGNORE INTO nda_requests(listing_id,buyer_id,status,nda_accepted_at,message) VALUES(?,?,'pending',CURRENT_TIMESTAMP,?)", id, u.id, g('message').slice(0, 500));
        if (info.changes > 0) {
          pushNotif(
            r.owner_id,
            'nda_request',
            `طلب NDA جديد على: ${r.title_ar}`,
            `New NDA request on: ${r.title_en || r.title_ar}`,
            `قدّم ${u.full_name} طلب اطلاع وتوقيع اتفاقية سرية.`,
            `${u.full_name} submitted an NDA access request.`,
            '/requests'
          );
        }
        return go(`/${lang}/listings/${id}`);
      }
      const reqRow = u?.role === 'buyer' ? q('SELECT id,status FROM nda_requests WHERE listing_id=? AND buyer_id=?', id, u.id) : null;
      const asPublic = url.searchParams.get('view') === 'public' && canManage(u, r);
      const reveal = !asPublic && (canManage(u, r) || reqRow?.status === 'approved'), c = teaser(r, lang);
      const row = (k, v) => `<div><dt>${t(k)}</dt><dd>${v}</dd></div>`, yn = (v) => (v == null ? '—' : v ? t('yes') : t('no'));
      let bar = '', side = '';
      if (r.status !== 'published') bar += `<p class="note">${t('draftNote')} (${pick(STATUS, r.status, lang)})</p>`;
      if (canManage(u, r)) bar += `<p class="note">${isStaff(u) ? t('admin') : t('owner')} <a href="/${lang}/seller/listings/${id}/edit">${t('edit')}</a> · <a href="/${lang}/listings/${id}${asPublic ? '' : '?view=public'}">${asPublic ? t('revealed') : t('preview')}</a></p>`;
      if (!reveal && !canManage(u, r)) {
        if (!u) side = `<p>${t('loginReq')}</p><p><a class="btn solid" href="/${lang}/login">${t('login')}</a> <a class="btn plain" href="/${lang}/register">${t('registerBtn')}</a></p>`;
        else if (u.role !== 'buyer') side = `<p class="note">${t('sellerCant')}</p>`;
        else if (reqRow?.status === 'pending') side = `<p class="note">${t('pending')}</p>`;
        else if (reqRow?.status === 'rejected') side = `<p class="note">${t('rejected')}</p>`;
        else side = `<h2>${t('reqT')}</h2><p class="nda">${t('nda')}</p><form method="post" action="/${lang}/listings/${id}/request">${csrf}<label class="chk"><input type="checkbox" name="agree" value="1" required> ${t('agree')}</label><label>${t('msg')}<textarea name="message" rows="3" maxlength="500"></textarea></label><button class="btn solid lg">${t('send')}</button></form>`;
      }
      if (reveal && reqRow?.status === 'approved') bar += `<p class="note">${t('approved')} <a class="btn solid" href="/${lang}/deals/${reqRow.id}">${esc(t('dealLink'))}</a></p>`;

      const ratingVal = Number(r.admin_rating || 0);
      const isVerified = Number(r.verification_level || 0) >= 2 || ratingVal >= 4;
      const scoreHtml = `<div class="trust-box"><strong>${t('adminScore')}:</strong> <span class="badge ${isVerified ? 'ok' : ''}">${isVerified ? t('verifiedTxt') : t('unverifiedTxt')}</span>${ratingVal > 0 ? ` <strong>★ ${ratingVal.toFixed(1)} / 5</strong>` : ''}${r.admin_review_note ? `<p class="hint">${esc(r.admin_review_note)}</p>` : ''}</div>`;

      let docsHtml = '';
      if (reveal) {
        let docs = [];
        try { docs = all('SELECT id,title,doc_type,doc_url,notes FROM listing_documents WHERE listing_id=? ORDER BY id DESC', id); } catch (_) { docs = []; }
        const docList = docs.length
          ? `<div class="rows">${docs.map((d) => `<div class="rowc"><div><strong>${esc(d.title)}</strong> <span class="hint">(${esc(pick(DOC_TYPES, d.doc_type, lang) || d.doc_type)})</span>${d.notes ? `<br><span class="hint">${esc(d.notes)}</span>` : ''}</div><div class="acts"><a class="btn plain" href="${esc(d.doc_url)}" target="_blank" rel="noopener noreferrer">${t('docOpen')}</a></div></div>`).join('')}</div>`
          : `<p class="note">${t('noDocs')}</p>`;
        docsHtml = `<section class="dataroom"><h3>${t('dataRoom')}</h3><p class="note">${t('dataRoomNote')}</p>${docList}</section>`;
      }

      const pubRows = row('sector', esc(c.sector)) + row('location', esc(c.gov)) + row('deal', esc(c.deal)) + row('years', esc(c.years)) + row('price', esc(c.price)) + row('revenue', esc(c.revenue));
      const privRows = reveal ? row('name', esc(r.business_name)) + row('phone', `<span dir="ltr">${esc(r.contact_phone)}</span>`) + row('price', money(r.asking_price_egp, lang)) + row('revenue', money(r.annual_revenue_egp, lang)) + row('net', money(r.annual_net_profit_egp, lang))
        + row('employees', r.employees_count ?? '—') + row('legal', r.legal_form ? pick(LEGAL, r.legal_form, lang) : '—') + row('register', yn(r.has_commercial_register)) + row('tax', yn(r.has_tax_card)) + row('premises', r.premises_tenure ? pick(PREM, r.premises_tenure, lang) : '—')
        + row('ownerDep', yn(r.owner_dependent)) + row('reason', esc(r.reason_for_sale || '—')) : '';
      const body = `${bar}<div class="detail"><div><span class="badge ${reveal ? 'ok' : ''}">${reveal ? t('revealed') : t('blind')}</span><h2 class="dtitle">${esc(c.title)}</h2>${scoreHtml}<p class="dsum">${esc(c.summary)}</p>
<dl class="facts">${reveal ? privRows : pubRows}</dl>${reveal && r.notes ? `<h3>${t('notes')}</h3><p class="dsum">${esc(r.notes)}</p>` : ''}${docsHtml}${reveal ? '' : `<p class="note">${t('blindNote')}</p>`}</div><aside class="side">${side}</aside></div>`;
      return page(c.title, box(c.title, body, true));
    }

    if (seg[0] === 'seller') {
      if (!u) return needLogin();
      if (!(sellerOk || isStaff(u))) return fail(403, 'eForbid');
      const sub = seg[2], lid = /^\d+$/.test(sub || '') ? +sub : null, act = seg[3];
      const own = lid ? q('SELECT l.*,p.business_name,p.contact_phone,p.notes FROM listings l LEFT JOIN listing_private p ON p.listing_id=l.id WHERE l.id=?', lid) : null;
      if (lid && (!own || !canManage(u, own))) return fail(404, 'e404');
      if (!sub) {
        const rows = all(`SELECT l.id,l.title_ar,l.status,l.moderation_note,l.asking_price_egp,u.email,(SELECT COUNT(*) FROM nda_requests n WHERE n.listing_id=l.id AND n.status='pending') pend FROM listings l JOIN users u ON u.id=l.owner_id ${isStaff(u) ? '' : 'WHERE l.owner_id=?'} ORDER BY l.id DESC`, ...(isStaff(u) ? [] : [u.id]));
        const act2 = (r) => [['draft', 'unpublish', r.status === 'published'], ['published', 'publish', r.status !== 'published'], ['sold', 'sold', r.status !== 'sold'], ['archived', 'archive', r.status !== 'archived']].filter((x) => x[2])
          .map(([s, k]) => `<form class="inline" method="post" action="/${lang}/seller/listings/${r.id}/status">${csrf}<input type="hidden" name="status" value="${s}"><button class="linkbtn">${t(k)}</button></form>`).join(' · ');
        return page(t('mine'), box(t('mine'), `${sellerOk ? `<p><a class="btn solid" href="/${lang}/seller/listings/new">${t('newL')}</a></p>` : ''}<div class="rows">${rows.map((r) => `<div class="rowc"><div><strong>${esc(r.title_ar)}</strong>${isStaff(u) ? ` <span class="hint">${esc(r.email)}</span>` : ''}<br><span class="pill2 s-${r.status}">${pick(STATUS, r.status, lang)}</span>${r.moderation_note ? ` <span class="hint">${esc(r.moderation_note)}</span>` : ''}${r.pend ? ` <a href="/${lang}/requests">${r.pend} ${t('reqCount')}</a>` : ''}</div><div class="acts"><a href="/${lang}/listings/${r.id}">${t('open')}</a> · <a href="/${lang}/seller/listings/${r.id}/edit">${t('edit')}</a> · ${act2(r)}</div></div>`).join('') || `<p class="note">${t('none2')}</p>`}</div>`, true));
      }
      if (act === 'status') {
        if (!post) return go(`/${lang}/seller/listings`);
        const s = g('status'); if (!['draft', 'published', 'sold', 'archived'].includes(s)) return fail(400, 'eForbid');
        const need = s === 'published' && !isStaff(u) && q("SELECT value v FROM settings WHERE key='listing_approval'")?.v === '1';
        run('UPDATE listings SET status=?, updated_at=CURRENT_TIMESTAMP WHERE id=?', need ? 'pending_review' : s, lid); return go(`/${lang}/seller/listings`);
      }
      if (sub === 'new' && !sellerOk) return fail(403, 'eForbid');
      if (sub !== 'new' && act !== 'edit') return false;
      const values = (r) => r || {};
      const L2 = (m) => Object.entries(m).map(([k2, a]) => [k2, a[lang === 'ar' ? 0 : 1]]);
      const docsSection = (editId, docErr, docSaved) => {
        if (!editId) return '';
        let docs = [];
        try { docs = all('SELECT id,title,doc_type,doc_url,notes FROM listing_documents WHERE listing_id=? ORDER BY id DESC', editId); } catch (_) { docs = []; }
        const list = docs.map((d) => `<div class="rowc"><div><strong>${esc(d.title)}</strong> <span class="hint">(${esc(pick(DOC_TYPES, d.doc_type, lang) || d.doc_type)})</span><br><span class="hint" dir="ltr">${esc(d.doc_url)}</span>${d.notes ? `<br><span class="hint">${esc(d.notes)}</span>` : ''}</div><div class="acts"><form class="inline" method="post" action="/${lang}/seller/listings/${editId}/edit">${csrf}<input type="hidden" name="doc_act" value="delete"><input type="hidden" name="doc_id" value="${d.id}"><button class="btn plain">${t('docDel')}</button></form></div></div>`).join('');
        return `<section class="dataroom"><h2>${t('docsMgr')}</h2>${docSaved ? `<p class="note">${t('docSaved')}</p>` : ''}${docErr ? `<p class="err" role="alert">${esc(t(docErr))}</p>` : ''}<form method="post" action="/${lang}/seller/listings/${editId}/edit">${csrf}<input type="hidden" name="doc_act" value="add"><label>${t('docTitle')}<input name="doc_title" type="text" maxlength="160" required></label><label>${t('docType')}<select name="doc_type">${L2(DOC_TYPES).map(([val, lbl]) => opt(val, lbl, 'financial')).join('')}</select></label><label>${t('docUrl')}<input name="doc_url" type="url" maxlength="500" dir="ltr" required></label><label>${t('docNotes')}<input name="doc_notes" type="text" maxlength="300"></label><button class="btn solid">${t('docAdd')}</button></form>${list ? `<div class="rows">${list}</div>` : ''}</section>`;
      };
      const form = (v, e, docErr = '', docSaved = false) => {
        const inp = (k, name, type = 'text', x = '') => `<label>${t(k)}<input name="${name}" type="${type}" value="${esc(v[name] ?? '')}" ${x}></label>`;
        const area = (k, name, rows, max) => `<label>${t(k)}<textarea name="${name}" rows="${rows}" maxlength="${max}">${esc(v[name] ?? '')}</textarea></label>`;
        const sel = (k, name, entries, cur_) => `<label>${t(k)}<select name="${name}"><option value="">—</option>${entries.map(([val, lbl]) => opt(val, lbl, cur_)).join('')}</select></label>`;
        return `${e ? `<p class="err" role="alert">${esc(t(e))}</p>` : ''}<p class="note">${t('warn')}</p><form method="post" action="/${lang}/seller/listings/${sub === 'new' ? 'new' : `${lid}/edit`}">${csrf}
<h2>${t('pub')}</h2>${inp('titleAr', 'title_ar', 'text', 'required maxlength="120"')}${inp('titleEn', 'title_en', 'text', 'maxlength="120"')}${area('sumAr', 'description_ar', 4, 1200)}${area('sumEn', 'description_en', 4, 1200)}
${sel('sector', 'category_id', cats().map((c) => [c.id, lang === 'ar' ? c.name_ar : c.name_en]), v.category_id)}${sel('location', 'governorate', governorates(lang), v.governorate || u.governorate)}${sel('deal', 'deal_type', L2(DEAL), v.deal_type || 'full_sale')}
${inp('years', 'years_operating', 'number', 'min="0" max="200"')}${inp('priceIn', 'asking_price_egp', 'text', 'required inputmode="numeric"')}${inp('revIn', 'annual_revenue_egp', 'text', 'inputmode="numeric"')}
<h2>${t('priv')}</h2>${inp('name', 'business_name', 'text', 'required maxlength="120"')}${inp('phone', 'contact_phone', 'tel', 'required maxlength="25" dir="ltr"')}${inp('netIn', 'annual_net_profit_egp', 'text', 'inputmode="numeric"')}${inp('employees', 'employees_count', 'number', 'min="0"')}
${sel('legal', 'legal_form', L2(LEGAL), v.legal_form)}${sel('premises', 'premises_tenure', L2(PREM), v.premises_tenure)}
<label class="chk"><input type="checkbox" name="has_commercial_register" value="1" ${v.has_commercial_register ? 'checked' : ''}> ${t('register')}</label><label class="chk"><input type="checkbox" name="has_tax_card" value="1" ${v.has_tax_card ? 'checked' : ''}> ${t('tax')}</label>
${sel('ownerDep', 'owner_dependent', [['1', t('yes')], ['0', t('no')]], v.owner_dependent == null ? '' : String(v.owner_dependent))}${area('reason', 'reason_for_sale', 2, 300)}${area('notes', 'notes', 5, 3000)}
<button class="btn solid lg">${t('save')}</button></form>${docsSection(lid, docErr, docSaved)}`;
      };
      if (!post) return page(sub === 'new' ? t('newL') : t('editL'), box(sub === 'new' ? t('newL') : t('editL'), form(values(own), '', '', url.searchParams.get('doc_saved') === '1'), true));
      if (act === 'edit' && g('doc_act')) {
        const docAct = g('doc_act');
        if (docAct === 'delete') {
          const docId = Number(g('doc_id')) || 0;
          if (docId) run('DELETE FROM listing_documents WHERE id=? AND listing_id=?', docId, lid);
          return go(`/${lang}/seller/listings/${lid}/edit?doc_saved=1`);
        }
        if (docAct === 'add') {
          const dTitle = g('doc_title').slice(0, 160);
          const dType = DOC_TYPES[g('doc_type')] ? g('doc_type') : 'other';
          const dUrl = safeDocUrl(g('doc_url'));
          const dNotes = g('doc_notes').slice(0, 300) || null;
          if (dTitle.length < 2 || !dUrl) {
            return page(t('editL'), box(t('editL'), form(values(own), '', 'eDoc', false), true), 400);
          }
          run('INSERT INTO listing_documents(listing_id,uploaded_by,title,doc_type,doc_url,notes) VALUES(?,?,?,?,?,?)', lid, u.id, dTitle, dType, dUrl, dNotes);
          return go(`/${lang}/seller/listings/${lid}/edit?doc_saved=1`);
        }
      }
      const n = (k) => { const s = ascii(g(k)).replace(/[,\s]/g, ''); return s === '' ? null : /^\d{1,13}$/.test(s) ? Number(s) : NaN; };
      const d = { title_ar: g('title_ar'), title_en: g('title_en'), description_ar: g('description_ar'), description_en: g('description_en'), category_id: Number(g('category_id')) || null, governorate: g('governorate'), deal_type: g('deal_type'),
        years_operating: n('years_operating'), asking_price_egp: n('asking_price_egp'), annual_revenue_egp: n('annual_revenue_egp'), annual_net_profit_egp: n('annual_net_profit_egp'), employees_count: n('employees_count'),
        business_name: g('business_name'), contact_phone: g('contact_phone'), legal_form: g('legal_form'), premises_tenure: g('premises_tenure'), has_commercial_register: f.get('has_commercial_register') ? 1 : 0, has_tax_card: f.get('has_tax_card') ? 1 : 0,
        owner_dependent: g('owner_dependent') === '' ? null : g('owner_dependent') === '1' ? 1 : 0, reason_for_sale: g('reason_for_sale').slice(0, 300), notes: g('notes').slice(0, 3000) };
      const publicText = [d.title_ar, d.title_en, d.description_ar, d.description_en].join(' \n ').toLowerCase(), nm = d.business_name.toLowerCase();
      const e = d.title_ar.length < 5 || d.title_ar.length > 120 || d.title_en.length > 120 || d.description_ar.length < 20 || d.description_ar.length > 1200 || d.description_en.length > 1200 ? 'eTitle'
        : !d.category_id || !q('SELECT 1 FROM categories WHERE id=?', d.category_id) ? 'eCat' : !isGov(d.governorate) ? 'eGov' : !DEAL[d.deal_type] ? 'eDeal'
        : [d.years_operating, d.asking_price_egp, d.annual_revenue_egp, d.annual_net_profit_egp, d.employees_count].some(Number.isNaN) || !d.asking_price_egp ? 'eNum'
        : d.business_name.length < 2 || d.business_name.length > 120 || (ascii(d.contact_phone).match(/\d/g) || []).length < 7 ? 'eName'
        : (nm.length >= 3 && publicText.includes(nm)) || /\d[\d\s().-]{6,}\d/.test(ascii(publicText)) || /@|https?:|www\./.test(publicText) ? 'eLeak' : null;
      if (e) return page(t('editL'), box(t('editL'), form({ ...d, notes: d.notes }, e), true), 400);
      if (d.legal_form && !LEGAL[d.legal_form]) d.legal_form = ''; if (d.premises_tenure && !PREM[d.premises_tenure]) d.premises_tenure = '';
      const cols = ['title_ar', 'title_en', 'description_ar', 'description_en', 'category_id', 'governorate', 'deal_type', 'years_operating', 'asking_price_egp', 'annual_revenue_egp', 'annual_net_profit_egp', 'employees_count', 'legal_form', 'premises_tenure', 'has_commercial_register', 'has_tax_card', 'owner_dependent', 'reason_for_sale'];
      const vals = cols.map((k) => (d[k] === '' ? null : d[k]));
      db.exec('BEGIN');
      try {
        let id2 = lid;
        if (sub === 'new') id2 = Number(run(`INSERT INTO listings(owner_id,${cols.join(',')}) VALUES(?,${cols.map(() => '?').join(',')})`, u.id, ...vals).lastInsertRowid);
        else run(`UPDATE listings SET ${cols.map((k) => `${k}=?`).join(',')}, updated_at=CURRENT_TIMESTAMP WHERE id=?`, ...vals, lid);
        run('INSERT INTO listing_private(listing_id,business_name,contact_phone,notes) VALUES(?,?,?,?) ON CONFLICT(listing_id) DO UPDATE SET business_name=excluded.business_name,contact_phone=excluded.contact_phone,notes=excluded.notes', id2, d.business_name, d.contact_phone, d.notes || null);
        db.exec('COMMIT');
      } catch (err) { db.exec('ROLLBACK'); throw err; }
      return go(`/${lang}/seller/listings`);
    }

    if (seg[0] === 'requests') {
      if (!u) return needLogin();
      if (seg.length === 3 && seg[2] === 'decision') {
        if (!post) return go(`/${lang}/requests`);
        const r = q('SELECT n.id,n.status,n.buyer_id,n.listing_id,l.owner_id,l.title_ar,l.title_en FROM nda_requests n JOIN listings l ON l.id=n.listing_id WHERE n.id=?', Number(seg[1]));
        if (!r || !(isStaff(u) || (u.role === 'seller' && u.id === r.owner_id))) return fail(404, 'e404');
        const s = g('action') === 'approve' ? 'approved' : g('action') === 'reject' ? 'rejected' : null; if (!s) return fail(400, 'eForbid');
        run('UPDATE nda_requests SET status=?, decided_at=CURRENT_TIMESTAMP, decided_by=? WHERE id=?', s, u.id, r.id);
        const stAr = s === 'approved' ? 'تمت الموافقة' : 'تم الرفض';
        const stEn = s === 'approved' ? 'Approved' : 'Rejected';
        pushNotif(
          r.buyer_id,
          'nda_decision',
          `${stAr} على طلب NDA: ${r.title_ar}`,
          `${stEn} NDA request: ${r.title_en || r.title_ar}`,
          s === 'approved' ? 'فُتحت لك التفاصيل وغرفة الصفقة.' : 'تم تحديث حالة طلب الاطلاع الخاص بك.',
          s === 'approved' ? 'Confidential details and deal room are now unlocked.' : 'Your access request status was updated.',
          s === 'approved' ? `/listings/${r.listing_id}` : '/requests'
        );
        return go(`/${lang}/requests`);
      }
      if (seg.length !== 1) return false;
      const buyer = u.role === 'buyer', base = 'SELECT n.id,n.status,n.message,n.created_at,l.id lid,l.title_ar,l.title_en,b.full_name,b.email,b.country FROM nda_requests n JOIN listings l ON l.id=n.listing_id JOIN users b ON b.id=n.buyer_id';
      const rows = buyer ? all(`${base} WHERE n.buyer_id=? ORDER BY n.id DESC`, u.id) : isStaff(u) ? all(`${base} ORDER BY (n.status='pending') DESC, n.id DESC`) : all(`${base} WHERE l.owner_id=? ORDER BY (n.status='pending') DESC, n.id DESC`, u.id);
      const dn = new Intl.DisplayNames([lang], { type: 'region' });
      const dec = (r) => ['approve', 'reject'].filter((a) => (a === 'approve' ? r.status !== 'approved' : r.status !== 'rejected')).map((a) => `<form class="inline" method="post" action="/${lang}/requests/${r.id}/decision">${csrf}<input type="hidden" name="action" value="${a}"><button class="btn ${a === 'approve' ? 'solid' : 'plain'}">${t(a === 'reject' && r.status === 'approved' ? 'revoke' : a)}</button></form>`).join(' ');
      const html = rows.map((r) => `<div class="rowc"><div><a href="/${lang}/listings/${r.lid}"><strong>${esc((lang === 'en' && r.title_en) || r.title_ar)}</strong></a><br><span class="pill2 r-${r.status}">${pick(REQ, r.status, lang)}</span> <span class="hint">${t('on')} ${esc(r.created_at.slice(0, 10))}</span>
${buyer ? '' : `<br>${t('from')}: ${esc(r.full_name)} · ${esc(dn.of(r.country) || r.country)}${r.status === 'approved' ? ` · <span dir="ltr">${esc(r.email)}</span>` : ''}${r.message ? `<br><em>${esc(r.message)}</em>` : ''}`}</div>
<div class="acts">${buyer ? `<a href="/${lang}/listings/${r.lid}">${t('open')}</a>` : dec(r)}${r.status === 'approved' ? ` <a class="btn solid" href="/${lang}/deals/${r.id}">${esc(t('dealLink'))}</a>` : ''}</div></div>`).join('');
      return page(buyer ? t('myReq') : t('requests'), box(buyer ? t('myReq') : t('requests'), `<div class="rows">${html || `<p class="note">${t('noReq')}</p>`}</div>`, true));
    }

    return false;
  }
  return { handle };
};
