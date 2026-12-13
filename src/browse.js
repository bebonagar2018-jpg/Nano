'use strict';
// BusinessesForSale-style browsing: sidebar filters, sorting, badges, favorites, saved searches + email alerts, valuation tool, guides.
const crypto = require('crypto');
const { governorates, isGov } = require('./geo');
const { sendMail } = require('./mail');
const { icon } = require('./icons');

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeEq = (a, b) => typeof a === 'string' && typeof b === 'string' && a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const ascii = (s) => String(s).replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x660);
const SORTS = { new: 'l.published_at DESC, l.id DESC', pa: 'l.asking_price_egp ASC, l.id DESC', pd: 'l.asking_price_egp DESC, l.id DESC',
  ra: '(l.annual_revenue_egp IS NULL), l.annual_revenue_egp ASC', rd: '(l.annual_revenue_egp IS NULL), l.annual_revenue_egp DESC', na: '(l.annual_net_profit_egp IS NULL), l.annual_net_profit_egp ASC', nd: '(l.annual_net_profit_egp IS NULL), l.annual_net_profit_egp DESC' };
const { BASE, valuate } = require('./valuation');

const B = { // [ar, en]
  browse: ['تصفّح الأنشطة للبيع', 'Browse businesses for sale'], filters: ['تصفية النتائج', 'Filter your search'], showing: ['عرض', 'Showing'], of: ['من', 'of'], sortBy: ['الترتيب', 'Sort by'], per: ['عدد النتائج', 'Show'],
  sNew: ['الأحدث', 'Newest'], sPA: ['السعر: الأقل', 'Price: lowest'], sPD: ['السعر: الأعلى', 'Price: highest'], sRA: ['الإيراد: الأقل', 'Revenue: lowest'], sRD: ['الإيراد: الأعلى', 'Revenue: highest'], sNA: ['الربح: الأقل', 'Net profit: lowest'], sND: ['الربح: الأعلى', 'Net profit: highest'],
  search: ['بحث', 'Search'], searchPh: ['ابحث بالعنوان أو الوصف', 'Search title or description'], sector: ['القطاع', 'Sector'], location: ['المحافظة', 'Governorate'], allSec: ['كل القطاعات', 'All sectors'], allGov: ['كل المحافظات', 'All governorates'],
  price: ['السعر المطلوب', 'Asking price'], revenue: ['الإيراد السنوي', 'Annual revenue'], profit: ['صافي الربح السنوي', 'Annual net profit'], min: ['من', 'Min'], max: ['إلى', 'Max'], any: ['أي', 'Any'], disclosed: ['المعلن عنه فقط', 'Disclosed only'],
  property: ['العقار والمقر', 'Property'], leased: ['مستأجر', 'Leased premises'], owned: ['مقر مملوك', 'Owned premises'], realProp: ['يشمل عقارًا', 'Includes real property'], typeG: ['نوع الصفقة', 'Type of sale'], quick: ['بيع سريع', 'Quick sale'], inst: ['تقسيط من المالك', 'Owner installments'],
  mgmt: ['الإدارة', 'Management'], ownerM: ['يديره المالك', 'Owner managed'], absentee: ['يعمل بدون المالك', 'Runs without the owner'], age: ['عمر الإعلان', 'Listing age'], anytime: ['في أي وقت', 'Anytime'], d3: ['آخر ٣ أيام', 'Last 3 days'], d14: ['آخر ١٤ يومًا', 'Last 14 days'], d30: ['آخر شهر', 'Last month'], d90: ['آخر ٣ شهور', 'Last 3 months'],
  apply: ['تطبيق', 'Apply'], reset: ['إعادة ضبط', 'Reset'], demo: ['بيانات تجريبية', 'Demo data'], ratingF: ['تقييم نانو للسعر', 'Nano price rating'], blind: ['إعلان سري', 'Blind listing'], isNew: ['جديد', 'New'], reduced: ['تخفيض سعر', 'Price reduced'], none: ['لا توجد أنشطة مطابقة. جرّب تخفيف الفلاتر.', 'No businesses match. Try fewer filters.'],
  view: ['عرض التفاصيل', 'View details'], save: ['حفظ', 'Save'], saved: ['محفوظ', 'Saved'], prev: ['السابق', 'Previous'], next: ['التالي', 'Next'], yrs: ['سنوات التشغيل', 'Years operating'],
  alertBtn: ['أنشئ تنبيهًا بإيميل لهذا البحث', 'Email me new listings for this search'], alertLogin: ['سجّل الدخول كمشتري لإنشاء تنبيه', 'Log in as a buyer to create an alert'], alertOk: ['تم إنشاء التنبيه. سنرسل لك إيميلًا عند نشر نشاط مطابق.', 'Alert created. We will email you when a matching listing is published.'], alertMax: ['وصلت للحد الأقصى (١٠ تنبيهات).', 'You reached the limit (10 alerts).'],
  alertsT: ['تنبيهاتي', 'My alerts'], noAlerts: ['لا توجد تنبيهات.', 'No alerts yet.'], savedT: ['الإعلانات المحفوظة', 'Saved listings'], noSaved: ['لم تحفظ أي إعلان بعد.', 'You have not saved any listing yet.'], open: ['فتح البحث', 'Run search'], del: ['حذف', 'Delete'], buyerOnly: ['هذه الميزة للمشترين.', 'This feature is for buyers.'],
  csrf: ['انتهت صلاحية الصفحة. حدّثها وأعد المحاولة.', 'This page expired. Reload and try again.'], e404: ['غير موجود.', 'Not found.'],
  valT: ['قيّم نشاطك', 'Value your business'], valSub: ['تقدير استرشادي سريع لسعر نشاط صغير. ليس تقييمًا رسميًا.', 'A quick indicative price range for a small business. Not an official appraisal.'], profitIn: ['صافي الربح السنوي الفعلي (ج.م)', 'Actual annual net profit (EGP)'], yearsIn: ['سنوات التشغيل', 'Years operating'],
  dep: ['اعتماد النشاط على المالك', 'Owner dependence'], depO: ['يعتمد على المالك', 'Depends on the owner'], depA: ['يعمل بدونه', 'Runs without the owner'], docs: ['نسبة الإيراد الموثّق (فواتير/بنك)', 'Documented revenue (invoices/bank)'], docH: ['٨٠٪ أو أكثر', '80% or more'], docM: ['٥٠–٨٠٪', '50–80%'], docL: ['أقل من ٥٠٪', 'Under 50%'],
  recur: ['عملاء متكررون/اشتراكات', 'Repeat customers / subscriptions'], recH: ['أغلب الدخل متكرر', 'Most income is repeat'], recL: ['أغلبه مبيعات لمرة واحدة', 'Mostly one-off sales'], trend: ['اتجاه الأرباح', 'Profit trend'], tUp: ['في نمو', 'Growing'], tFlat: ['ثابت', 'Flat'], tDown: ['في تراجع', 'Declining'], calc: ['احسب', 'Calculate'],
  resT: ['النتيجة الاسترشادية', 'Indicative result'], mult: ['المضاعف المتوقع (× الربح السنوي)', 'Expected multiple (× annual profit)'], range: ['نطاق السعر', 'Price range'], yield: ['العائد السنوي المقابل للمشتري', 'Implied yearly return for the buyer'], dormantNote: ['الشركات الخاملة تُقيَّم بحسب السجل والالتزامات وليس بمضاعف الربح.', 'Dormant companies are priced by their register and liabilities, not by an earnings multiple.'],
  disc: ['الطريقة: مضاعفات مأخوذة من متوسطات صفقات المشاريع الصغيرة المنشورة (BizBuySell وWebsite Closers، أغلبها أمريكية) ومعدّلة بتقديرنا لتناسب ارتفاع الفائدة في مصر. السعر الفعلي يتحدد بالتفاوض وبفحص المستندات والالتزامات. استشر محاسبًا.', 'Method: multiples taken from published small-business deal averages (BizBuySell, Website Closers, mostly US) and adjusted by our own judgment for Egypt’s high interest rates. The real price depends on negotiation, documents and liabilities. Consult an accountant.'],
  sellCta: ['اعرض نشاطك على نانو', 'List your business on Nano'], guides: ['الأدلة', 'Guides'], guidesSub: ['إرشادات عملية للبائع والمشتري.', 'Practical guidance for sellers and buyers.'], back: ['كل الأدلة', 'All guides'],
};
const G = { // guides: [title ar,en], points [[ar,en]...]
  'how-it-works': [['كيف تعمل نانو', 'How Nano works'], [['البائع ينشر نشاطه دون اسمه: يظهر القطاع والمحافظة ونطاقات الأرقام فقط.', 'The seller lists the business without its name: only the sector, governorate and number ranges are public.'], ['المشتري يوقّع إقرار السرية ويرسل طلب اطلاع.', 'The buyer signs the NDA acknowledgement and sends an access request.'], ['البائع يوافق أو يرفض. عند الموافقة تُفتح التفاصيل لهذا المشتري فقط.', 'The seller approves or declines. On approval the details open for that buyer only.'], ['بعد الموافقة تُفتح غرفة الصفقة للعروض والرسائل.', 'After approval a deal room opens for offers and messages.'], ['يُستكمل البيع خارج المنصة بعقد يراجعه محامٍ ومحاسب. نانو لا يمسك الأموال.', 'The sale is completed off-platform with a contract reviewed by a lawyer and accountant. Nano never holds money.']]],
  'buyer-safety': [['أمان المشتري', 'Buyer safety'], [['اطلب السجل التجاري والبطاقة الضريبية وتأكد من مطابقة المالك المسجّل للمالك الفعلي.', 'Ask for the commercial register and tax card, and confirm the registered owner is the real owner.'], ['افحص عقد الإيجار: مدته، وهل ينتقل إليك؟', 'Check the lease: its length and whether it transfers to you.'], ['اطلب قوائم مالية وكشوف حساب لآخر ٣ سنوات، ولا تدفع مقابل إيراد غير موثّق.', 'Ask for 3 years of financials and bank statements, and do not pay for undocumented revenue.'], ['اسأل عن التزامات الضرائب والتأمينات والقضايا العمالية، فقد تنتقل إليك بعد الشراء.', 'Ask about tax, social-insurance and labour liabilities; they can pass to you after the purchase.'], ['لا تحوّل عربونًا قبل توقيع عقد موثّق، ولا إلى محافظ شخصية.', 'Do not send a deposit before a signed contract, and never to personal wallets.'], ['استعن بمحامٍ ومحاسب قبل أي التزام.', 'Use a lawyer and an accountant before any commitment.']]],
  'seller-safety': [['أمان البائع', 'Seller safety'], [['لا تكتب اسم النشاط أو هاتفك أو بريدك في الحقول العامة.', 'Never put the business name, phone or email in public fields.'], ['وافق فقط على المشترين الجادين، وراجع رسالتهم وبلدهم.', 'Approve only serious buyers; review their message and country.'], ['لا تدفع أي رسوم لتستلم عرضًا. هذا أسلوب احتيال معروف.', 'Never pay a fee to receive an offer; that is a known scam.'], ['اطلب ما يثبت قدرة المشتري على الدفع قبل مشاركة الأسرار المالية.', 'Ask for proof of funds before sharing sensitive financials.'], ['وقّع عقد سرية يراجعه محامٍ قبل تسليم أي مستندات حساسة.', 'Sign a lawyer-reviewed NDA before handing over sensitive documents.']]],
  'prepare-documents': [['جهّز مستنداتك للبيع', 'Prepare your documents'], [['قوائم الأرباح والخسائر والإقرارات الضريبية والميزانية لآخر ٣ سنوات.', 'Profit & loss, tax returns and balance sheet for the last 3 years.'], ['السجل التجاري والبطاقة الضريبية والتراخيص سارية.', 'Valid commercial register, tax card and licences.'], ['عقد الإيجار أو إثبات الملكية، وقائمة الأصول والمخزون.', 'Lease or proof of ownership, plus an asset and inventory list.'], ['قائمة الموظفين وحالة التأمينات، وأهم العملاء والموردين.', 'Employee list and insurance status, key customers and suppliers.'], ['أي قروض أو التزامات، وسبب البيع بوضوح.', 'Any loans or liabilities, and a clear reason for selling.']]],
};

module.exports = function makeBrowse(db, { send: send0, readBody, layout, footer, hooks, env, port, lh }) {
  const send = (...a) => (send0(...a), true);
  const q = (sql, ...a) => db.prepare(sql).get(...a), all = (sql, ...a) => db.prepare(sql).all(...a), run = (sql, ...a) => db.prepare(sql).run(...a);
  const APP_URL = (env.APP_URL || `http://localhost:${port}`).replace(/\/$/, '');
  const { PRICE, REVENUE, PROFIT } = lh, RANGES = [['pmin', 'pmax', 'asking_price_egp', PRICE], ['rmin', 'rmax', 'annual_revenue_egp', REVENUE], ['nmin', 'nmax', 'annual_net_profit_egp', PROFIT]];

  // ---- search parameters (shared by the page, saved searches and alert matching) ----
  function parse(qs) {
    const v = (k) => (qs.get(k) || '').trim(), ix = (k) => (/^[0-4]$/.test(v(k)) ? +v(k) : 0), o = {};
    o.q = v('q').slice(0, 80); o.gov = isGov(v('gov')) ? v('gov') : ''; o.cat = /^\d{1,3}$/.test(v('cat')) ? v('cat') : '';
    o.pmin = ix('pmin'); o.pmax = ix('pmax'); o.rmin = ix('rmin'); o.rmax = ix('rmax'); o.nmin = ix('nmin'); o.nmax = ix('nmax');
    if (!o.pmin && !o.pmax && /^[0-4]$/.test(v('price'))) { const i = +v('price'); o.pmin = i; o.pmax = i < 4 ? i + 1 : 0; } // legacy ?price=bucket links
    for (const k of ['dr', 'dn', 'quick', 'inst', 'prop']) o[k] = v(k) === '1' ? '1' : '';
    o.prem = ['owned', 'leased'].includes(v('prem')) ? v('prem') : ''; o.mgmt = ['owner', 'absentee'].includes(v('mgmt')) ? v('mgmt') : '';
    o.age = ['3', '14', '30', '90'].includes(v('age')) ? v('age') : ''; o.rating = ['expensive', 'bargain', 'underpriced', 'fair'].includes(v('rating')) ? v('rating') : ''; o.sort = SORTS[v('sort')] ? v('sort') : 'new'; o.per = ['12', '24', '48'].includes(v('per')) ? +v('per') : 12;
    o.page = Math.max(1, parseInt(v('page'), 10) || 1); return o;
  }
  const canon = (o) => { const s = new URLSearchParams(); for (const [k, val] of Object.entries(o)) if (val && val !== 0 && !['page', 'per'].includes(k) && !(k === 'sort' && val === 'new')) s.set(k, val); return s.toString(); };
  function conds(o) {
    const w = ["l.status='published'", "l.owner_id IN (SELECT id FROM users WHERE status='active')"], a = [];
    if (o.q) { const like = `%${o.q.replace(/[\\%_]/g, '\\$&')}%`; w.push("(l.title_ar LIKE ? ESCAPE '\\' OR l.title_en LIKE ? ESCAPE '\\' OR l.description_ar LIKE ? ESCAPE '\\' OR l.description_en LIKE ? ESCAPE '\\')"); a.push(like, like, like, like); }
    if (o.gov) { w.push('l.governorate=?'); a.push(o.gov); } if (o.cat) { w.push('l.category_id=?'); a.push(+o.cat); }
    for (const [mn, mx, col, edges] of RANGES) { if (o[mn]) { w.push(`l.${col}>=?`); a.push(edges[o[mn] - 1]); } if (o[mx]) { w.push(`l.${col}<?`); a.push(edges[o[mx] - 1]); } }
    if (o.dr) w.push('l.annual_revenue_egp IS NOT NULL'); if (o.dn) w.push('l.annual_net_profit_egp IS NOT NULL');
    if (o.prem) { w.push('l.premises_tenure=?'); a.push(o.prem); } if (o.quick) w.push('l.quick_sale=1'); if (o.inst) w.push('l.installments=1'); if (o.prop) w.push('l.real_property_included=1');
    if (o.rating) { w.push('l.price_rating=?'); a.push(o.rating); }
    if (o.mgmt) w.push(`l.owner_dependent=${o.mgmt === 'owner' ? 1 : 0}`); if (o.age) { w.push("l.published_at>=datetime('now',?)"); a.push(`-${o.age} days`); }
    return [w, a];
  }
  const COLS = `l.id,l.governorate,l.title_ar,l.title_en,l.description_ar,l.description_en,l.asking_price_egp,l.annual_revenue_egp,l.annual_net_profit_egp,l.years_operating,l.deal_type,l.premises_tenure,l.owner_dependent,l.price_rating,l.is_demo,l.quick_sale,l.installments,l.real_property_included,
    (l.published_at>=datetime('now','-7 days')) is_new,(l.previous_price_egp IS NOT NULL AND l.price_changed_at>=datetime('now','-30 days')) reduced,c.name_ar,c.name_en,c.slug`;

  function notify(id) { // email buyers whose saved searches match a newly published listing
    try {
      if (!q("SELECT 1 FROM listings WHERE id=? AND status='published' AND alerted_at IS NULL", id)) return; // alert once per listing, never on re-publish
      run('UPDATE listings SET alerted_at=CURRENT_TIMESTAMP WHERE id=?', id);
      let sent = 0;
      for (const s of all("SELECT s.id,s.query,s.lang,u.email FROM saved_searches s JOIN users u ON u.id=s.user_id WHERE u.status='active' AND u.role='buyer' AND u.email_verified_at IS NOT NULL LIMIT 1000")) {
        if (sent >= 50) break; const [w, a] = conds(parse(new URLSearchParams(s.query)));
        if (q(`SELECT 1 FROM listings l WHERE ${w.join(' AND ')} AND l.id=?`, ...a, id)) { sent++; run('UPDATE saved_searches SET last_notified_at=CURRENT_TIMESTAMP WHERE id=?', s.id); sendMail(env, { to: s.email, kind: 'alert', lang: s.lang, link: `${APP_URL}/${s.lang}/listings/${id}` }).catch((e) => console.error('[alert mail]', e.message)); }
      }
    } catch (e) { console.error('[alerts]', e.message); }
  }
  hooks.onPublish = notify;

  async function handle(req, res, url, p) {
    const m = p.match(/^\/(ar|en)\/(listings|saved|alerts|valuation|guides|favorite)(?:\/([a-z0-9-]+))?(?:\/(delete))?$/); if (!m) return false;
    const lang = m[1], sec = m[2], arg = m[3], op = m[4], post = req.method === 'POST', u = req.user, ar = lang === 'ar', t = (k) => B[k][ar ? 0 : 1], nf = new Intl.NumberFormat(ar ? 'ar-EG' : 'en-US');
    if (!post && req.method !== 'GET') return false;
    const page = (title, body, code = 200) => send(res, code, layout({ lang, path: p.slice(3) + url.search, title: `Nano — ${title}`, body, footer: footer(), user: u, csrf: req.csrf }), 'text/html; charset=utf-8');
    const wrap = (title, inner, cls = 'pagebox') => `<section class="wrap ${cls}"><h1>${esc(title)}</h1>${inner}</section>`;
    const go = (to) => send(res, 302, '', 'text/plain', { Location: to });
    const fail = (code, k) => page('Nano', wrap('Nano', `<p class="err" role="alert">${esc(t(k))}</p>`), code);
    const csrf = `<input type="hidden" name="_csrf" value="${req.csrf}">`, buyer = u?.role === 'buyer';
    let f = new URLSearchParams();
    if (post) { f = new URLSearchParams(await readBody(req)); if (!safeEq(f.get('_csrf'), req.csrf)) return fail(403, 'csrf'); if (!u) return go(`/${lang}/login`); if (!buyer) return fail(403, 'buyerOnly'); }
    const favs = buyer ? new Set(all('SELECT listing_id FROM favorites WHERE user_id=?', u.id).map((r) => r.listing_id)) : new Set();
    const opt = (v, l, s) => `<option value="${esc(v)}"${String(v) === String(s) ? ' selected' : ''}>${esc(l)}</option>`;

    const card = (r, next) => { const c = lh.teaser(r, lang), isSaved = favs.has(r.id), chips = [r.premises_tenure === 'leased' && t('leased'), r.premises_tenure === 'owned' && t('owned'), r.real_property_included && t('realProp'), r.owner_dependent === 0 && t('absentee'), r.installments && t('inst'), r.quick_sale && t('quick')].filter(Boolean);
      return `<article class="lcard"><a class="thumb" href="/${lang}/listings/${r.id}" tabindex="-1" aria-hidden="true">${icon(r.slug, 34)}</a><div class="lc-body">
<div class="lc-top"><span class="badge">${t('blind')}</span>${r.is_new ? `<span class="tag new">${t('isNew')}</span>` : ''}${r.reduced ? `<span class="tag red">${t('reduced')}</span>` : ''}${r.is_demo ? `<span class="tag demo">${t('demo')}</span>` : ''}${r.price_rating ? `<span class="tag r-${r.price_rating}">${esc(lh.RATING[r.price_rating][ar ? 0 : 1])}</span>` : ''}<span class="lc-meta">${esc(c.sector)} · ${esc(c.gov)}</span></div>
<h3><a href="/${lang}/listings/${r.id}">${esc(c.title)}</a></h3><p class="lc-sum">${esc(c.summary)}</p>
<dl class="trio"><div><dt>${t('price')}</dt><dd>${esc(c.price)}</dd></div><div><dt>${t('revenue')}</dt><dd>${esc(c.revenue)}</dd></div><div><dt>${t('profit')}</dt><dd>${esc(c.profit)}</dd></div></dl>
${chips.length ? `<ul class="feat">${chips.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
<div class="lc-act"><a class="btn solid" href="/${lang}/listings/${r.id}">${t('view')}</a>${buyer ? `<form class="inline" method="post" action="/${lang}/favorite/${r.id}">${csrf}<input type="hidden" name="next" value="${esc(next)}"><button class="btn plain">${isSaved ? '★ ' + t('saved') : '☆ ' + t('save')}</button></form>` : ''}</div></div></article>`; };

    // ---------- results page ----------
    if (sec === 'listings' && !arg) {
      const o = parse(url.searchParams), [w, a] = conds(o), where = w.join(' AND '), total = q(`SELECT COUNT(*) n FROM listings l WHERE ${where}`, ...a).n, pages = Math.max(1, Math.ceil(total / o.per)), pg = Math.min(o.page, pages);
      const rows = all(`SELECT ${COLS} FROM listings l JOIN categories c ON c.id=l.category_id WHERE ${where} ORDER BY ${SORTS[o.sort]} LIMIT ${o.per} OFFSET ${(pg - 1) * o.per}`, ...a);
      const [bw] = conds({}), cnt = q(`SELECT COUNT(*) n,SUM(l.quick_sale) quick,SUM(l.installments) inst,SUM(l.real_property_included) prop,SUM(l.premises_tenure='leased') leased,SUM(l.premises_tenure='owned') owned,SUM(l.owner_dependent=1) owner,SUM(l.owner_dependent=0) absentee FROM listings l WHERE ${bw.join(' AND ')}`);
      const edgeOpts = (edges, sel) => `<option value="0">${t('any')}</option>${edges.map((e, i) => opt(i + 1, lh.short(e, lang), sel)).join('')}`;
      const rng = (label, mn, mx, edges, dis) => `<fieldset class="fs"><legend>${t(label)}</legend><div class="mm"><label>${t('min')}<select name="${mn}">${edgeOpts(edges, o[mn])}</select></label><label>${t('max')}<select name="${mx}">${edgeOpts(edges, o[mx])}</select></label></div>${dis ? `<label class="chk"><input type="checkbox" name="${dis}" value="1" ${o[dis] ? 'checked' : ''}> ${t('disclosed')}</label>` : ''}</fieldset>`;
      const ck = (name, label, n) => `<label class="chk"><input type="checkbox" name="${name}" value="1" ${o[name] ? 'checked' : ''}> ${t(label)} <span class="cnt">(${nf.format(n || 0)})</span></label>`;
      const rd = (name, val, label, n) => `<label class="chk"><input type="radio" name="${name}" value="${val}" ${o[name] === val ? 'checked' : ''}> ${t(label)} <span class="cnt">(${nf.format(n || 0)})</span></label>`;
      const side = `<form id="filters" class="side-f" method="get" action="/${lang}/listings"><h2>${t('filters')}</h2>
<label>${t('search')}<input name="q" value="${esc(o.q)}" placeholder="${esc(t('searchPh'))}" maxlength="80"></label>
<label>${t('sector')}<select name="cat"><option value="">${t('allSec')}</option>${lh.cats().map((c) => opt(c.id, ar ? c.name_ar : c.name_en, o.cat)).join('')}</select></label>
<label>${t('location')}<select name="gov"><option value="">${t('allGov')}</option>${governorates(lang).map(([k, n]) => opt(k, n, o.gov)).join('')}</select></label>
${rng('price', 'pmin', 'pmax', PRICE)}${rng('revenue', 'rmin', 'rmax', REVENUE, 'dr')}${rng('profit', 'nmin', 'nmax', PROFIT, 'dn')}
<fieldset class="fs"><legend>${t('property')}</legend>${rd('prem', 'leased', 'leased', cnt.leased)}${rd('prem', 'owned', 'owned', cnt.owned)}${ck('prop', 'realProp', cnt.prop)}</fieldset>
<fieldset class="fs"><legend>${t('typeG')}</legend>${ck('quick', 'quick', cnt.quick)}${ck('inst', 'inst', cnt.inst)}</fieldset>
<fieldset class="fs"><legend>${t('mgmt')}</legend>${rd('mgmt', 'owner', 'ownerM', cnt.owner)}${rd('mgmt', 'absentee', 'absentee', cnt.absentee)}</fieldset>
<label>${t('age')}<select name="age"><option value="">${t('anytime')}</option>${[['3', 'd3'], ['14', 'd14'], ['30', 'd30'], ['90', 'd90']].map(([v, k]) => opt(v, t(k), o.age)).join('')}</select></label>
<label>${t('ratingF')}<select name="rating"><option value="">${t('any')}</option>${['bargain', 'fair', 'expensive', 'underpriced'].map((k) => opt(k, lh.RATING[k][ar ? 0 : 1], o.rating)).join('')}</select></label>
<div class="fbtn"><button class="btn solid">${t('apply')}</button><a class="btn plain" href="/${lang}/listings">${t('reset')}</a></div></form>`;
      const sortSel = `<label>${t('sortBy')} <select name="sort" form="filters" data-auto>${[['new', 'sNew'], ['pa', 'sPA'], ['pd', 'sPD'], ['ra', 'sRA'], ['rd', 'sRD'], ['na', 'sNA'], ['nd', 'sND']].map(([v, k]) => opt(v, t(k), o.sort)).join('')}</select></label><label>${t('per')} <select name="per" form="filters" data-auto>${[12, 24, 48].map((n) => opt(n, nf.format(n), o.per)).join('')}</select></label>`;
      const keep = (n) => { const s = new URLSearchParams(url.searchParams); s.set('page', n); return `/${lang}/listings?${s}`; }, next = `/${lang}/listings${url.search}`;
      const pager = pages > 1 ? `<nav class="pager">${pg > 1 ? `<a class="btn plain" href="${keep(pg - 1)}">${t('prev')}</a>` : ''}<span>${nf.format(pg)} / ${nf.format(pages)}</span>${pg < pages ? `<a class="btn plain" href="${keep(pg + 1)}">${t('next')}</a>` : ''}</nav>` : '';
      const alert = buyer ? `<form class="inline" method="post" action="/${lang}/alerts/create">${csrf}<input type="hidden" name="qs" value="${esc(canon(o))}"><button class="btn plain">${t('alertBtn')}</button></form>` : u ? '' : `<a class="btn plain" href="/${lang}/login">${t('alertLogin')}</a>`;
      const info = url.searchParams.get('alert') ? `<p class="note">${t(url.searchParams.get('alert') === 'max' ? 'alertMax' : 'alertOk')}</p>` : '';
      return page(t('browse'), `<section class="wrap browse"><aside>${side}</aside><div><div class="topbar"><p class="count">${total ? `${t('showing')} <strong>${nf.format((pg - 1) * o.per + 1)}–${nf.format((pg - 1) * o.per + rows.length)}</strong> ${t('of')} <strong>${nf.format(total)}</strong>` : ''}</p><div class="sorts">${sortSel}</div></div>${info}<div class="alertbar">${alert}</div>
<div class="list">${rows.map((r) => card(r, next)).join('') || `<p class="note">${t('none')}</p>`}</div>${pager}</div></section>`);
    }
    // ---------- favorites ----------
    if (sec === 'favorite' && post && /^\d+$/.test(arg || '')) {
      const id = +arg; if (favs.has(id)) run('DELETE FROM favorites WHERE user_id=? AND listing_id=?', u.id, id);
      else if (q("SELECT 1 FROM listings WHERE id=? AND status='published'", id)) run('INSERT OR IGNORE INTO favorites(user_id,listing_id) VALUES(?,?)', u.id, id);
      const nx = f.get('next') || ''; return go(/^\/(ar|en)\/[a-z0-9\/?=&%.-]*$/i.test(nx) ? nx : `/${lang}/saved`);
    }
    if (sec === 'saved' && !arg) {
      if (!u) return go(`/${lang}/login`); if (!buyer) return fail(403, 'buyerOnly');
      const rows = all(`SELECT ${COLS} FROM favorites fv JOIN listings l ON l.id=fv.listing_id JOIN categories c ON c.id=l.category_id WHERE fv.user_id=? AND l.status='published' ORDER BY fv.created_at DESC`, u.id);
      return page(t('savedT'), wrap(t('savedT'), `<div class="list">${rows.map((r) => card(r, `/${lang}/saved`)).join('') || `<p class="note">${t('noSaved')}</p>`}</div>`));
    }
    // ---------- saved searches / alerts ----------
    if (sec === 'alerts') {
      if (!u) return go(`/${lang}/login`); if (!buyer) return fail(403, 'buyerOnly');
      if (arg === 'create' && post) {
        const cq = canon(parse(new URLSearchParams(f.get('qs') || '')));
        if (q('SELECT COUNT(*) n FROM saved_searches WHERE user_id=?', u.id).n >= 10) return go(`/${lang}/listings?${cq}${cq ? '&' : ''}alert=max`);
        if (!q('SELECT 1 FROM saved_searches WHERE user_id=? AND query=?', u.id, cq)) run('INSERT INTO saved_searches(user_id,query,lang) VALUES(?,?,?)', u.id, cq, lang);
        return go(`/${lang}/listings?${cq}${cq ? '&' : ''}alert=ok`);
      }
      if (op === 'delete' && post && /^\d+$/.test(arg || '')) { run('DELETE FROM saved_searches WHERE id=? AND user_id=?', +arg, u.id); return go(`/${lang}/alerts`); }
      if (post) return false;
      const rows = all('SELECT id,query,created_at FROM saved_searches WHERE user_id=? ORDER BY id DESC', u.id), cat = Object.fromEntries(lh.cats().map((c) => [c.id, ar ? c.name_ar : c.name_en]));
      const sum = (qs) => { const o = parse(new URLSearchParams(qs)), b = []; if (o.q) b.push(`"${o.q}"`); if (o.cat) b.push(cat[o.cat]); if (o.gov) b.push(governorates(lang).find((g) => g[0] === o.gov)?.[1]); if (o.pmin || o.pmax) b.push(t('price')); if (o.quick) b.push(t('quick')); return b.filter(Boolean).join(' · ') || t('anytime'); };
      return page(t('alertsT'), wrap(t('alertsT'), `<div class="rows">${rows.map((r) => `<div class="rowc"><div><strong>${esc(sum(r.query))}</strong><br><span class="hint">${esc(r.created_at.slice(0, 10))}</span></div><div class="acts"><a href="/${lang}/listings?${esc(r.query)}">${t('open')}</a><form class="inline" method="post" action="/${lang}/alerts/${r.id}/delete">${csrf}<button class="btn plain">${t('del')}</button></form></div></div>`).join('') || `<p class="note">${t('noAlerts')}</p>`}</div>`));
    }
    if (post) return false;
    // ---------- valuation ----------
    if (sec === 'valuation' && !arg) {
      const qs = url.searchParams, cat = /^\d+$/.test(qs.get('cat') || '') ? qs.get('cat') : '', profit = Number(ascii(qs.get('profit') || '').replace(/[,\s]/g, '')), years = Math.min(200, Math.max(0, parseInt(ascii(qs.get('years') || '0'), 10) || 0));
      const dep = qs.get('dep') === 'abs' ? 'abs' : 'own', docs = ['high', 'mid', 'low'].includes(qs.get('docs')) ? qs.get('docs') : 'mid', recur = qs.get('recur') === 'high' ? 'high' : 'low', trend = ['up', 'flat', 'down'].includes(qs.get('trend')) ? qs.get('trend') : 'flat';
      let result = '';
      if (cat && Number.isFinite(profit) && profit > 0 && profit < 1e12) {
        const slug = lh.cats().find((c) => String(c.id) === cat)?.slug;
        if (slug === 'dormant' || !BASE[slug]) result = `<p class="note">${t('dormantNote')}</p>`;
        else { const { lo, hi } = valuate({ slug, dep, docs, recur, trend, years }), f1 = (n) => nf.format(Math.round(n * 10) / 10), cur = ar ? 'ج.م' : 'EGP';
          result = `<div class="result"><h2>${t('resT')}</h2><dl class="facts"><div><dt>${t('mult')}</dt><dd>${f1(lo)} – ${f1(hi)}×</dd></div><div><dt>${t('range')}</dt><dd>${nf.format(Math.round(profit * lo))} – ${nf.format(Math.round(profit * hi))} ${cur}</dd></div><div><dt>${t('yield')}</dt><dd>${nf.format(Math.round(100 / hi))}% – ${nf.format(Math.round(100 / lo))}%</dd></div></dl><p><a class="btn solid" href="/${lang}/${u?.role === 'seller' ? 'seller/listings/new' : 'register'}">${t('sellCta')}</a></p></div>`; }
      }
      const sel = (name, label, opts, cur) => `<label>${t(label)}<select name="${name}">${opts.map(([v, k]) => opt(v, t(k), cur)).join('')}</select></label>`;
      return page(t('valT'), wrap(t('valT'), `<p class="lead2">${t('valSub')}</p><form method="get" action="/${lang}/valuation"><label>${t('sector')}<select name="cat" required><option value="">—</option>${lh.cats().map((c) => opt(c.id, ar ? c.name_ar : c.name_en, cat)).join('')}</select></label>
<label>${t('profitIn')}<input name="profit" inputmode="numeric" required value="${profit > 0 ? profit : ''}"></label><label>${t('yearsIn')}<input name="years" type="number" min="0" max="200" value="${years}"></label>
${sel('dep', 'dep', [['own', 'depO'], ['abs', 'depA']], dep)}${sel('docs', 'docs', [['high', 'docH'], ['mid', 'docM'], ['low', 'docL']], docs)}${sel('recur', 'recur', [['high', 'recH'], ['low', 'recL']], recur)}${sel('trend', 'trend', [['up', 'tUp'], ['flat', 'tFlat'], ['down', 'tDown']], trend)}
<button class="btn solid lg">${t('calc')}</button></form>${result}<p class="hint disc">${t('disc')}</p>`));
    }
    // ---------- guides ----------
    if (sec === 'guides') {
      if (!arg) return page(t('guides'), wrap(t('guides'), `<p class="lead2">${t('guidesSub')}</p><div class="tiles">${Object.entries(G).map(([s, g]) => `<a class="tile" href="/${lang}/guides/${s}"><strong>${g[0][ar ? 0 : 1]}</strong></a>`).join('')}</div>`));
      const g = G[arg]; if (!g) return fail(404, 'e404');
      return page(g[0][ar ? 0 : 1], wrap(g[0][ar ? 0 : 1], `<ol class="steps">${g[1].map((x) => `<li>${esc(x[ar ? 0 : 1])}</li>`).join('')}</ol><p><a href="/${lang}/guides">${t('back')}</a></p>`));
    }
    return false;
  }
  return { handle, notify };
};
