'use strict';
// Super-admin control panel: overview, listings moderation, NDA request monitor, offers monitor, users, settings.
const crypto = require('crypto');
const { getSetting, setSetting } = require('./db');
const { suggestRating } = require('./valuation');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeEq = (a, b) => typeof a === 'string' && typeof b === 'string' && a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const ST = { draft: ['مسودة', 'Draft'], pending_review: ['بانتظار الاعتماد', 'Pending approval'], published: ['منشور', 'Published'], archived: ['موقوف/مخفي', 'Paused/hidden'], sold: ['تم البيع', 'Sold'], pending: ['قيد المراجعة', 'Pending'], approved: ['موافق عليه', 'Approved'], rejected: ['مرفوض', 'Rejected'],
  submitted: ['قيد الدراسة', 'Under review'], accepted: ['مقبول', 'Accepted'], countered: ['عرض مقابل', 'Countered'], withdrawn: ['مسحوب', 'Withdrawn'], active: ['نشط', 'Active'], suspended: ['موقوف', 'Suspended'], new: ['جديد', 'New'], in_progress: ['قيد المتابعة', 'In progress'], completed: ['تمت', 'Completed'], cancelled: ['ملغي', 'Cancelled'], expensive: ['غالي', 'Overpriced'], bargain: ['لقطة', 'Bargain'], underpriced: ['يُباع بأقل من ثمنه', 'Selling below value'], fair: ['سعر عادل', 'Fair price'] };
const A = {
  panel: ['لوحة التحكم', 'Admin panel'], overview: ['نظرة عامة', 'Overview'], listings: ['الإعلانات', 'Listings'], requests: ['طلبات السرية', 'NDA requests'], offers: ['العروض', 'Offers'], users: ['المستخدمون', 'Users'],
  users_: ['المستخدمون', 'Users'], sellers: ['بايعون', 'Sellers'], buyers: ['مشترون', 'Buyers'], suspended: ['موقوفون', 'Suspended'], settings: ['الإعدادات', 'Settings'], footer: ['نص التذييل', 'Footer text'],
  approval: ['اشتراط اعتماد المدير قبل نشر أي إعلان', 'Require admin approval before a listing goes live'], save: ['حفظ', 'Save'], saved: ['تم الحفظ.', 'Saved.'], recent: ['آخر إجراءات المدير', 'Recent admin actions'], none: ['لا يوجد.', 'Nothing here.'],
  all: ['الكل', 'All'], search: ['بحث', 'Search'], status: ['الحالة', 'Status'], role: ['الدور', 'Role'], approve: ['اعتماد ونشر', 'Approve & publish'], pause: ['إيقاف وإخفاء', 'Pause / hide'], reject: ['رفض', 'Reject'], del: ['حذف نهائي', 'Delete'],
  note: ['سبب الرفض (يظهر للبائع)', 'Rejection reason (shown to seller)'], confirmDel: ['حذف الإعلان وكل طلباته وعروضه نهائيًا؟', 'Permanently delete this listing with its requests and offers?'], suspend: ['إيقاف الحساب', 'Suspend'], activate: ['تفعيل الحساب', 'Activate'],
  confirmSusp: ['إيقاف هذا الحساب؟ سيُخرج من كل الأجهزة وتختفي إعلاناته.', 'Suspend this account? It will be signed out and its listings hidden.'], revoke: ['سحب الموافقة', 'Revoke'], deal: ['غرفة الصفقة', 'Deal room'],
  buyer: ['المشتري', 'Buyer'], owner: ['المالك', 'Owner'], amount: ['المبلغ', 'Amount'], forL: ['الإعلان', 'Listing'], verified: ['مؤكَّد', 'Verified'], unverified: ['غير مؤكَّد', 'Unverified'], forbid: ['غير مسموح.', 'Not allowed.'], csrf: ['انتهت صلاحية الصفحة. حدّثها وأعد المحاولة.', 'This page expired. Reload and try again.'],
  purchases: ['طلبات الشراء', 'Purchase requests'], review: ['مراجعة', 'Review'], reviewT: ['مراجعة الإعلان', 'Listing review'], pubData: ['البيانات العامة', 'Public data'], privData: ['البيانات الخاصة', 'Private data'], docs: ['المستندات', 'Documents'],
  complete: ['اكتمال الملف', 'Dossier completeness'], missing: ['ناقص', 'Missing'], okk: ['مكتمل', 'Complete'], sugg: ['التقييم المقترح آليًا', 'Suggested rating'], howSugg: ['السعر ÷ الربح السنوي', 'Price ÷ annual profit'], fairBand: ['النطاق العادل', 'Fair band'], ratingL: ['تقييم السعر (يظهر للجمهور)', 'Price rating (shown publicly)'], noRating: ['— بدون تقييم —', '— no rating —'],
  ratingNote: ['ملاحظة التقييم (تظهر للجمهور)', 'Rating note (shown publicly)'], approvePub: ['اعتماد ونشر', 'Approve & publish'], rejectWhy: ['أسباب الرفض (إلزامية، تُرسل للبائع بالإيميل)', 'Rejection reasons (required, emailed to the seller)'], rateOnly: ['حفظ التقييم فقط', 'Save rating only'], demoT: ['بيانات تجريبية', 'Demo data'], toggleDemo: ['تبديل علامة "تجريبي"', 'Toggle demo flag'],
  needReason: ['اكتب أسباب الرفض.', 'Write the rejection reasons.'], statusL: ['الحالة', 'Status'], buyerNote: ['ملاحظة للمشتري', 'Note to the buyer'], offeredL: ['السعر المعروض', 'Offered price'], phoneL: ['هاتف', 'Phone'], msgL: ['الرسالة', 'Message'], ownerL: ['المالك', 'Owner'], cat: ['القطاع', 'Sector'], kPhoto: ['صور', 'Photos'],
  eFooter: ['نص التذييل يجب أن يكون بين ١ و٢٠٠ حرف.', 'Footer text must be 1–200 characters.'], open: ['فتح', 'Open'],
};

module.exports = function makeAdmin(db, { send: send0, readBody, layout, footer, hooks = { onPublish() {} }, files, notify }) {
  const send = (...a) => (send0(...a), true);
  const q = (sql, ...a) => db.prepare(sql).get(...a), all = (sql, ...a) => db.prepare(sql).all(...a), run = (sql, ...a) => db.prepare(sql).run(...a);
  const audit = (u, action, type, id, detail = '') => run('INSERT INTO audit_log(admin_id,action,target_type,target_id,detail) VALUES(?,?,?,?,?)', u.id, action, type, id, String(detail).slice(0, 300));

  async function handle(req, res, url, p) {
    const m = p.match(/^\/(ar|en)\/admin(?:\/([a-z]+)(?:\/(\d+)(?:\/(action|status))?)?)?$/); if (!m) return false;
    const lang = m[1], sec = m[2] || 'overview', id = m[3] ? +m[3] : null, op = m[4], post = req.method === 'POST', u = req.user, ar = lang === 'ar', t = (k) => A[k][ar ? 0 : 1], sl = (s) => (ST[s] || [s, s])[ar ? 0 : 1];
    if (!post && req.method !== 'GET') return false;
    const go = (to) => send(res, 302, '', 'text/plain', { Location: to });
    if (!u) return go(`/${lang}/login`);
    const shell = (title, body, code = 200) => send(res, code, layout({ lang, path: p.slice(3) + url.search, title: `Nano — ${title}`, footer: footer(), user: u, csrf: req.csrf,
      body: `<section class="wrap pagebox"><h1>${t('panel')}</h1><nav class="tabs">${['overview', 'listings', 'requests', 'offers', 'purchases', 'users'].map((s) => `<a class="${s === sec ? 'on' : ''}" href="/${lang}/admin${s === 'overview' ? '' : '/' + s}">${t(s)}</a>`).join('')}</nav>${body}</section>` }), 'text/html; charset=utf-8');
    if (u.role !== 'admin') return send(res, 403, layout({ lang, path: p.slice(3), title: 'Nano', footer: footer(), user: u, csrf: req.csrf, body: `<section class="wrap authbox"><h1>Nano</h1><p class="err" role="alert">${t('forbid')}</p></section>` }), 'text/html; charset=utf-8');
    const csrf = `<input type="hidden" name="_csrf" value="${req.csrf}">`;
    let f = new URLSearchParams();
    if (post) { f = new URLSearchParams(await readBody(req)); if (!safeEq(f.get('_csrf'), req.csrf)) return shell('Nano', `<p class="err">${t('csrf')}</p>`, 403); }
    const g = (k) => (f.get(k) || '').trim(), qp = (k) => (url.searchParams.get(k) || '').trim().slice(0, 80);
    const opt = (v, l, s) => `<option value="${esc(v)}"${v === s ? ' selected' : ''}>${esc(l)}</option>`;
    const af = (action, label, { cls = 'plain', confirm = '', extra = '', path = '' } = {}) => `<form class="inline" method="post" action="${path}"${confirm ? ` data-confirm="${esc(confirm)}"` : ''}>${csrf}${extra}<input type="hidden" name="action" value="${action}"><button class="btn ${cls}">${esc(label)}</button></form>`;
    const filterForm = (statuses, withRole) => `<form class="filters" method="get" action="/${lang}/admin/${sec}"><label>${t('search')}<input name="q" value="${esc(qp('q'))}" maxlength="80"></label>
${statuses ? `<label>${t('status')}<select name="status"><option value="">${t('all')}</option>${statuses.map((s) => opt(s, sl(s), qp('status'))).join('')}</select></label>` : ''}${withRole ? `<label>${t('role')}<select name="role"><option value="">${t('all')}</option>${['seller', 'buyer', 'admin'].map((s) => opt(s, s, qp('role'))).join('')}</select></label>` : ''}<div class="fbtn"><button class="btn solid">${t('search')}</button></div></form>`;
    const like = () => `%${qp('q').replace(/[\\%_]/g, '\\$&')}%`;

    // ----- POST actions -----
    if (post && sec === 'settings') {
      const text = g('footer_text'); if (!text || text.length > 200) return shell(t('settings'), `<p class="err">${t('eFooter')}</p>`, 400);
      setSetting(db, 'footer_text', text); audit(u, 'settings', 'settings', 0, 'footer'); return go(`/${lang}/admin?saved=1`);
    }
    if (post && sec === 'listings' && op === 'action') {
      const l = q('SELECT l.id,l.status,l.title_ar,o.email oemail,o.preferred_lang olang FROM listings l JOIN users o ON o.id=l.owner_id WHERE l.id=?', id), a = g('action'); if (!l) return go(`/${lang}/admin/listings`);
      const back = f.get('back') === 'review' ? `/${lang}/admin/listings/${id}` : `/${lang}/admin/listings${url.search}`, ol = l.olang === 'en' ? 'en' : 'ar';
      const RAT = ['expensive', 'bargain', 'underpriced', 'fair'], rating = RAT.includes(g('rating')) ? g('rating') : null, rnote = g('rating_note').slice(0, 300) || null;
      if (a === 'publish') {
        run("UPDATE listings SET status='published',published_at=CASE WHEN status<>'published' THEN CURRENT_TIMESTAMP ELSE published_at END,moderation_note=NULL,price_rating=COALESCE(?,price_rating),rating_note=COALESCE(?,rating_note),updated_at=CURRENT_TIMESTAMP WHERE id=?", rating, rnote, id);
        if (l.status !== 'published') notify.user(l.oemail, 'listing_approved', ol, `/${ol}/listings/${id}`, l.title_ar);
      } else if (a === 'pause') run("UPDATE listings SET status='archived',updated_at=CURRENT_TIMESTAMP WHERE id=?", id);
      else if (a === 'reject') {
        const why = g('note').slice(0, 500); if (!why) return shell(t('reviewT'), `<p class="err" role="alert">${t('needReason')}</p>`, 400);
        run("UPDATE listings SET status='draft',moderation_note=?,updated_at=CURRENT_TIMESTAMP WHERE id=?", why, id);
        notify.user(l.oemail, 'listing_rejected', ol, `/${ol}/seller/listings/${id}/edit`, `${l.title_ar}\n${why}`);
      } else if (a === 'rate') run('UPDATE listings SET price_rating=?, rating_note=? WHERE id=?', rating, rnote, id);
      else if (a === 'demo') run('UPDATE listings SET is_demo=1-is_demo WHERE id=?', id);
      else if (a === 'delete') { files.removeAll(id); run('DELETE FROM listings WHERE id=?', id); } else return shell('Nano', `<p class="err">${t('forbid')}</p>`, 400);
      audit(u, `listing.${a}`, 'listing', id); if (a === 'publish') hooks.onPublish(id); return go(a === 'delete' ? `/${lang}/admin/listings` : back);
    }
    if (post && sec === 'purchases' && op === 'status') {
      const st = ['new', 'in_progress', 'completed', 'cancelled'].includes(g('status')) ? g('status') : null; if (!st || !q('SELECT 1 FROM purchase_requests WHERE id=?', id)) return shell('Nano', `<p class="err">${t('forbid')}</p>`, 400);
      run('UPDATE purchase_requests SET status=?, admin_note=?, updated_at=CURRENT_TIMESTAMP WHERE id=?', st, g('admin_note').slice(0, 500) || null, id); audit(u, `purchase.${st}`, 'purchase', id); return go(`/${lang}/admin/purchases${url.search}`);
    }
    if (post && sec === 'users' && op === 'status') {
      const x = q('SELECT id,role,status FROM users WHERE id=?', id); if (!x || x.role === 'admin' || x.id === u.id) return shell('Nano', `<p class="err">${t('forbid')}</p>`, 403);
      const s = g('action') === 'suspend' ? 'suspended' : 'active'; run('UPDATE users SET status=? WHERE id=?', s, id); if (s === 'suspended') run('DELETE FROM sessions WHERE user_id=?', id);
      audit(u, `user.${s}`, 'user', id); return go(`/${lang}/admin/users${url.search}`);
    }
    if (post) return false;
    if (sec === 'listings' && id && !op) { // review page
      const r = q('SELECT l.*,c.slug,c.name_ar,c.name_en,p.business_name,p.contact_phone,p.notes,o.email oemail FROM listings l JOIN categories c ON c.id=l.category_id LEFT JOIN listing_private p ON p.listing_id=l.id JOIN users o ON o.id=l.owner_id WHERE l.id=?', id);
      if (!r) return go(`/${lang}/admin/listings`);
      const nf = new Intl.NumberFormat(ar ? 'ar-EG' : 'en-US'), cur = ar ? 'ج.م' : 'EGP', money = (n) => (n == null ? '—' : `${nf.format(n)} ${cur}`), row = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
      const fl = files.listFor(id), miss = files.missing(id), sg = suggestRating(r), kinds = { register: ar ? 'السجل التجاري' : 'Commercial register', tax_card: ar ? 'البطاقة الضريبية' : 'Tax card', financials: ar ? 'سجلات مالية' : 'Financials', photo: t('kPhoto') };
      const links = (r.social_links || '').split('\n').filter(Boolean).map((x) => `<a href="${esc(x)}" target="_blank" rel="noopener noreferrer">${esc(x)}</a>`).join('<br>') || '—';
      const photos = fl.filter((x) => x.kind === 'photo').map((x) => `<a href="/files/${x.id}" target="_blank" rel="noopener"><img src="/files/${x.id}" alt=""></a>`).join(''), docs = fl.filter((x) => x.kind !== 'photo').map((x) => `<li>${esc(kinds[x.kind])}: <a href="/files/${x.id}" target="_blank" rel="noopener">${esc(x.original_name)}</a></li>`).join('');
      const ratingSel = (cur_) => `<select name="rating"><option value="">${t('noRating')}</option>${['bargain', 'fair', 'expensive', 'underpriced'].map((k) => opt(k, sl(k), cur_)).join('')}</select>`, def = r.price_rating || sg?.rating || '', back = '<input type="hidden" name="back" value="review">';
      const body = `<p><a href="/${lang}/admin/listings">←</a> <strong>${esc(r.title_ar)}</strong> <span class="pill2 s-${r.status}">${sl(r.status)}</span> ${r.is_demo ? `<span class="tag demo">${t('demoT')}</span>` : ''} <span class="hint">#${r.id} · ${esc(r.oemail)}</span></p>
<h2>${t('complete')}</h2><p>${miss.length ? `<span class="tag red">${t('missing')}: ${esc(miss.join(', '))}</span>` : `<span class="tag new">${t('okk')}</span>`}</p>
<div class="two"><div><h2>${t('pubData')}</h2><dl class="facts">${row(t('cat'), esc(ar ? r.name_ar : r.name_en))}${row(ar ? 'المحافظة' : 'Governorate', esc(r.governorate))}${row(ar ? 'السعر المطلوب' : 'Asking price', money(r.asking_price_egp))}${row(ar ? 'الإيراد' : 'Revenue', money(r.annual_revenue_egp))}${row(ar ? 'صافي الربح' : 'Net profit', money(r.annual_net_profit_egp))}${row(ar ? 'سنوات التشغيل' : 'Years', r.years_operating ?? '—')}${row(ar ? 'نوع البيع' : 'Deal', esc(r.deal_type))}</dl><p class="dsum">${esc(r.description_ar || '')}</p></div>
<div><h2>${t('privData')}</h2><dl class="facts">${row(ar ? 'اسم النشاط' : 'Business name', esc(r.business_name))}${row(t('phoneL'), `<span dir="ltr">${esc(r.contact_phone)}</span>`)}${row(ar ? 'العنوان' : 'Address', esc(r.address || '—'))}${row(ar ? 'الخريطة' : 'Map', r.map_url ? `<a href="${esc(r.map_url)}" target="_blank" rel="noopener noreferrer">${esc(r.map_url)}</a>` : '—')}${row(ar ? 'السوشيال ميديا' : 'Social', links)}${row(ar ? 'الأصول' : 'Assets', esc(r.assets_description || '—'))}${row(ar ? 'سبب البيع' : 'Reason', esc(r.reason_for_sale || '—'))}</dl></div></div>
<h2>${t('docs')}</h2><ul class="doclist">${docs || `<li>${t('none')}</li>`}</ul><div class="gallery">${photos}</div>
<h2>${t('sugg')}</h2><p>${sg ? `${t('howSugg')} = <strong>${nf.format(Math.round(sg.m * 10) / 10)}×</strong> · ${t('fairBand')}: ${nf.format(Math.round(sg.lo * 10) / 10)}–${nf.format(Math.round(sg.hi * 10) / 10)}× → <span class="tag r-${sg.rating}">${sl(sg.rating)}</span>` : t('none')}</p>
<h2>${t('approvePub')}</h2><form method="post" action="/${lang}/admin/listings/${id}/action">${csrf}${back}<input type="hidden" name="action" value="publish"><label>${t('ratingL')}${ratingSel(def)}</label><label>${t('ratingNote')}<input name="rating_note" maxlength="300" value="${esc(r.rating_note || '')}"></label><button class="btn solid lg">${t('approvePub')}</button></form>
<h2>${t('reject')}</h2><form method="post" action="/${lang}/admin/listings/${id}/action">${csrf}${back}<input type="hidden" name="action" value="reject"><label>${t('rejectWhy')}<textarea name="note" rows="3" maxlength="500" required></textarea></label><button class="btn plain">${t('reject')}</button></form>
<div class="acts"><form class="inline" method="post" action="/${lang}/admin/listings/${id}/action">${csrf}${back}<input type="hidden" name="action" value="rate">${ratingSel(r.price_rating || '')}<input name="rating_note" maxlength="300" placeholder="${esc(t('ratingNote'))}" value="${esc(r.rating_note || '')}"><button class="btn plain">${t('rateOnly')}</button></form>
${af('demo', t('toggleDemo'), { path: `/${lang}/admin/listings/${id}/action`, extra: back })}${af('pause', t('pause'), { path: `/${lang}/admin/listings/${id}/action`, extra: back })}${af('delete', t('del'), { path: `/${lang}/admin/listings/${id}/action`, confirm: t('confirmDel') })}</div>`;
      return shell(t('reviewT'), body);
    }
    if (sec === 'purchases') {
      const w = ['1=1'], a2 = []; const sf = qp('status'); if (['new', 'in_progress', 'completed', 'cancelled'].includes(sf)) { w.push('pr.status=?'); a2.push(sf); }
      const rows = all(`SELECT pr.*,l.title_ar,b.full_name,b.email,b.country FROM purchase_requests pr JOIN listings l ON l.id=pr.listing_id JOIN users b ON b.id=pr.buyer_id WHERE ${w.join(' AND ')} ORDER BY (pr.status='new') DESC, pr.id DESC LIMIT 100`, ...a2), nf = new Intl.NumberFormat(ar ? 'ar-EG' : 'en-US'), dn = new Intl.DisplayNames([lang], { type: 'region' });
      return shell(t('purchases'), `${filterForm(['new', 'in_progress', 'completed', 'cancelled']).replace(/<label>[^<]*<input name="q"[^>]*><\/label>/, '')}<div class="rows">${rows.map((r) => `<div class="rowc"><div><a href="/${lang}/admin/listings/${r.listing_id}"><strong>${esc(r.title_ar)}</strong></a> <span class="pill2 po-${r.status}">${sl(r.status)}</span> <span class="hint">#${r.id} · ${esc(r.created_at.slice(0, 16))}</span>
<br>${t('buyer')}: ${esc(r.full_name)} (<span dir="ltr">${esc(r.email)}</span>) · ${esc(dn.of(r.country) || r.country || '')}${r.phone ? ` · <span dir="ltr">${esc(r.phone)}</span>` : ''}<br>${t('offeredL')}: ${r.offered_price_egp ? nf.format(r.offered_price_egp) : '—'}${r.message ? `<br><em>${esc(r.message)}</em>` : ''}</div>
<form class="decide" method="post" action="/${lang}/admin/purchases/${r.id}/status">${csrf}<select name="status">${['new', 'in_progress', 'completed', 'cancelled'].map((k) => opt(k, sl(k), r.status)).join('')}</select><input name="admin_note" maxlength="500" placeholder="${esc(t('buyerNote'))}" value="${esc(r.admin_note || '')}"><button class="btn plain">${t('save')}</button></form></div>`).join('') || `<p class="note">${t('none')}</p>`}</div>`);
    }

    // ----- views -----
    if (sec === 'overview') {
      const grp = (tbl) => Object.fromEntries(all(`SELECT status,COUNT(*) n FROM ${tbl} GROUP BY status`).map((r) => [r.status, r.n]));
      const L_ = grp('listings'), R_ = grp('nda_requests'), O_ = grp('offers'), n = (sql) => q(sql).n;
      const stat = (label, v, href) => `<a class="stat" href="${href}"><strong>${v ?? 0}</strong><span>${label}</span></a>`, B = `/${lang}/admin`;
      const pend = L_.pending_review || 0;
      return shell(t('overview'), `${url.searchParams.get('saved') ? `<p class="note">${t('saved')}</p>` : ''}<div class="stats">${stat(t('users_'), n('SELECT COUNT(*) n FROM users'), `${B}/users`)}${stat(t('sellers'), n("SELECT COUNT(*) n FROM users WHERE role='seller'"), `${B}/users?role=seller`)}${stat(t('buyers'), n("SELECT COUNT(*) n FROM users WHERE role='buyer'"), `${B}/users?role=buyer`)}${stat(t('suspended'), n("SELECT COUNT(*) n FROM users WHERE status='suspended'"), `${B}/users`)}
${stat(sl('pending_review'), pend, `${B}/listings?status=pending_review`)}${stat(sl('published'), L_.published, `${B}/listings?status=published`)}${stat(sl('draft'), L_.draft, `${B}/listings?status=draft`)}${stat(sl('archived'), L_.archived, `${B}/listings?status=archived`)}
${stat(`${t('requests')}: ${sl('pending')}`, R_.pending, `${B}/requests?status=pending`)}${stat(`${t('requests')}: ${sl('approved')}`, R_.approved, `${B}/requests?status=approved`)}${stat(`${t('offers')}: ${sl('submitted')}`, O_.submitted, `${B}/offers?status=submitted`)}${stat(`${t('offers')}: ${sl('accepted')}`, O_.accepted, `${B}/offers?status=accepted`)}</div>
<h2>${t('settings')}</h2><form method="post" action="/${lang}/admin/settings">${csrf}<label>${t('footer')}<input name="footer_text" value="${esc(getSetting(db, 'footer_text'))}" maxlength="200" required dir="auto"></label>
<button class="btn solid">${t('save')}</button></form>
<h2>${t('recent')}</h2><div class="rows">${all('SELECT a.*,u.email FROM audit_log a JOIN users u ON u.id=a.admin_id ORDER BY a.id DESC LIMIT 10').map((r) => `<div class="rowc"><span>${esc(r.action)} · ${esc(r.target_type)} #${r.target_id} ${esc(r.detail)}</span><span class="hint">${esc(r.email)} · ${esc(r.created_at.slice(0, 16))}</span></div>`).join('') || `<p class="note">${t('none')}</p>`}</div>`);
    }
    const stF = qp('status');
    if (sec === 'listings') {
      const w = ['1=1'], a = []; if (ST[stF] && ['draft', 'pending_review', 'published', 'archived', 'sold'].includes(stF)) { w.push('l.status=?'); a.push(stF); }
      if (qp('q')) { w.push("(l.title_ar LIKE ? ESCAPE '\\' OR l.title_en LIKE ? ESCAPE '\\' OR o.email LIKE ? ESCAPE '\\')"); a.push(like(), like(), like()); }
      const rows = all(`SELECT l.id,l.title_ar,l.status,l.moderation_note,o.email,o.status ostatus FROM listings l JOIN users o ON o.id=l.owner_id WHERE ${w.join(' AND ')} ORDER BY (l.status='pending_review') DESC, l.id DESC LIMIT 100`, ...a);
      const acts = (r) => { const pa = `/${lang}/admin/listings/${r.id}/action`, o = { path: pa };
        return [r.status !== 'published' ? af('publish', t('approve'), { ...o, cls: 'solid' }) : '', r.status === 'published' ? af('pause', t('pause'), o) : '',
          ['pending_review', 'published'].includes(r.status) ? af('reject', t('reject'), { ...o, extra: `<input name="note" placeholder="${esc(t('note'))}" maxlength="500" required aria-label="${esc(t('note'))}">` }) : '', af('delete', t('del'), { ...o, confirm: t('confirmDel') })].join(' ') + ` <a class="btn solid" href="/${lang}/admin/listings/${r.id}">${t('review')}</a>`; };
      return shell(t('listings'), `${filterForm(['pending_review', 'published', 'draft', 'archived', 'sold'])}<div class="rows">${rows.map((r) => `<div class="rowc"><div><a href="/${lang}/listings/${r.id}"><strong>${esc(r.title_ar)}</strong></a> <span class="hint">#${r.id} · ${esc(r.email)}${r.ostatus === 'suspended' ? ' · ' + sl('suspended') : ''}</span><br><span class="pill2 s-${r.status}">${sl(r.status)}</span>${r.moderation_note ? ` <span class="hint">${esc(r.moderation_note)}</span>` : ''}</div><div class="acts">${acts(r)}</div></div>`).join('') || `<p class="note">${t('none')}</p>`}</div>`);
    }
    if (sec === 'requests') {
      const w = ['1=1'], a = []; if (['pending', 'approved', 'rejected'].includes(stF)) { w.push('n.status=?'); a.push(stF); }
      if (qp('q')) { w.push("(l.title_ar LIKE ? ESCAPE '\\' OR b.email LIKE ? ESCAPE '\\' OR o.email LIKE ? ESCAPE '\\')"); a.push(like(), like(), like()); }
      const rows = all(`SELECT n.id,n.status,n.created_at,l.id lid,l.title_ar,b.full_name bname,b.email bemail,o.email oemail,(SELECT COUNT(*) FROM offers x WHERE x.request_id=n.id) offers FROM nda_requests n JOIN listings l ON l.id=n.listing_id JOIN users b ON b.id=n.buyer_id JOIN users o ON o.id=l.owner_id WHERE ${w.join(' AND ')} ORDER BY (n.status='pending') DESC, n.id DESC LIMIT 100`, ...a);
      return shell(t('requests'), `${filterForm(['pending', 'approved', 'rejected'])}<div class="rows">${rows.map((r) => `<div class="rowc"><div><a href="/${lang}/listings/${r.lid}"><strong>${esc(r.title_ar)}</strong></a> <span class="hint">#${r.id} · ${esc(r.created_at.slice(0, 10))}</span><br><span class="pill2 r-${r.status}">${sl(r.status)}</span> ${t('buyer')}: ${esc(r.bname)} (<span dir="ltr">${esc(r.bemail)}</span>) · ${t('owner')}: <span dir="ltr">${esc(r.oemail)}</span> · ${t('offers')}: ${r.offers}</div>
<div class="acts"><a href="/${lang}/deals/${r.id}">${t('deal')}</a>${r.status !== 'rejected' ? af('reject', t('revoke'), { path: `/${lang}/requests/${r.id}/decision` }).replace('value="reject"', 'value="reject"') : ''}</div></div>`).join('') || `<p class="note">${t('none')}</p>`}</div>`);
    }
    if (sec === 'offers') {
      const w = ['1=1'], a = []; if (['submitted', 'accepted', 'rejected', 'countered', 'withdrawn'].includes(stF)) { w.push('x.status=?'); a.push(stF); }
      const rows = all(`SELECT x.id,x.request_id,x.amount_egp,x.status,x.created_at,l.title_ar,b.full_name bname FROM offers x JOIN listings l ON l.id=x.listing_id JOIN users b ON b.id=x.buyer_id WHERE ${w.join(' AND ')} ORDER BY x.id DESC LIMIT 100`, ...a);
      const nf = new Intl.NumberFormat(ar ? 'ar-EG' : 'en-US');
      return shell(t('offers'), `${filterForm(['submitted', 'accepted', 'rejected', 'countered', 'withdrawn']).replace(/<label>[^<]*<input name="q"[^>]*><\/label>/, '')}<div class="rows">${rows.map((r) => `<div class="rowc"><div><strong>${nf.format(r.amount_egp)} ${ar ? 'ج.م' : 'EGP'}</strong> <span class="pill2 o-${r.status}">${sl(r.status)}</span><br>${esc(r.title_ar)} · ${t('buyer')}: ${esc(r.bname)} <span class="hint">${esc(r.created_at.slice(0, 16))}</span></div><div class="acts"><a href="/${lang}/deals/${r.request_id}">${t('deal')}</a></div></div>`).join('') || `<p class="note">${t('none')}</p>`}</div>`);
    }
    if (sec === 'users') {
      const w = ['1=1'], a = []; if (['seller', 'buyer', 'admin'].includes(qp('role'))) { w.push('role=?'); a.push(qp('role')); }
      if (qp('q')) { w.push("(email LIKE ? ESCAPE '\\' OR full_name LIKE ? ESCAPE '\\')"); a.push(like(), like()); }
      const rows = all(`SELECT id,full_name,email,role,country,status,email_verified_at FROM users WHERE ${w.join(' AND ')} ORDER BY id DESC LIMIT 100`, ...a), dn = new Intl.DisplayNames([lang], { type: 'region' });
      return shell(t('users'), `${filterForm(null, true)}<div class="rows">${rows.map((r) => `<div class="rowc"><div><strong>${esc(r.full_name)}</strong> <span class="hint" dir="ltr">${esc(r.email)}</span><br><span class="pill2">${esc(r.role)}</span> <span class="pill2 ${r.status === 'active' ? 's-published' : 's-archived'}">${sl(r.status)}</span> <span class="hint">${esc(r.country ? dn.of(r.country) : '')} · ${r.email_verified_at ? t('verified') : t('unverified')}</span></div>
<div class="acts">${r.role === 'admin' || r.id === u.id ? '' : r.status === 'active' ? af('suspend', t('suspend'), { path: `/${lang}/admin/users/${r.id}/status`, confirm: t('confirmSusp') }) : af('activate', t('activate'), { path: `/${lang}/admin/users/${r.id}/status`, cls: 'solid' })}</div></div>`).join('') || `<p class="note">${t('none')}</p>`}</div>`);
    }
    return false;
  }
  return { handle };
};
