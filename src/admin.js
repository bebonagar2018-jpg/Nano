'use strict';
// Super-admin control panel: overview, listings moderation + rating, NDA request monitor, offers monitor, users, settings, backup.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { getSetting, setSetting } = require('./db');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeEq = (a, b) => typeof a === 'string' && typeof b === 'string' && a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const ST = { draft: ['مسودة', 'Draft'], pending_review: ['بانتظار الاعتماد', 'Pending approval'], published: ['منشور', 'Published'], archived: ['موقوف/مخفي', 'Paused/hidden'], sold: ['تم البيع', 'Sold'], pending: ['قيد المراجعة', 'Pending'], approved: ['موافق عليه', 'Approved'], rejected: ['مرفوض', 'Rejected'],
  submitted: ['قيد الدراسة', 'Under review'], accepted: ['مقبول', 'Accepted'], countered: ['عرض مقابل', 'Countered'], withdrawn: ['مسحوب', 'Withdrawn'], active: ['نشط', 'Active'], suspended: ['موقوف', 'Suspended'] };
const A = {
  panel: ['لوحة التحكم', 'Admin panel'], overview: ['نظرة عامة', 'Overview'], listings: ['الإعلانات', 'Listings'], requests: ['طلبات السرية', 'NDA requests'], offers: ['العروض', 'Offers'], users: ['المستخدمون', 'Users'],
  users_: ['المستخدمون', 'Users'], sellers: ['بايعون', 'Sellers'], buyers: ['مشترون', 'Buyers'], suspended: ['موقوفون', 'Suspended'], settings: ['الإعدادات', 'Settings'], footer: ['نص التذييل', 'Footer text'],
  approval: ['اشتراط اعتماد المدير قبل نشر أي إعلان', 'Require admin approval before a listing goes live'], save: ['حفظ', 'Save'], saved: ['تم الحفظ.', 'Saved.'], recent: ['آخر إجراءات المدير', 'Recent admin actions'], none: ['لا يوجد.', 'Nothing here.'],
  all: ['الكل', 'All'], search: ['بحث', 'Search'], status: ['الحالة', 'Status'], role: ['الدور', 'Role'], approve: ['اعتماد وتقييم', 'Approve & rate'], pause: ['إيقاف وإخفاء', 'Pause / hide'], reject: ['رفض', 'Reject'], del: ['حذف نهائي', 'Delete'],
  note: ['سبب الرفض (يظهر للبائع)', 'Rejection reason (shown to seller)'], reviewNote: ['ملاحظة التقييم والمصداقية', 'Admin verification & rating note'], ratingLbl: ['تقييم الإدارة (1-5)', 'Admin rating (1-5)'],
  confirmDel: ['حذف الإعلان وكل طلباته وعروضه نهائيًا؟', 'Permanently delete this listing with its requests and offers?'], suspend: ['إيقاف الحساب', 'Suspend'], activate: ['تفعيل الحساب', 'Activate'],
  confirmSusp: ['إيقاف هذا الحساب؟ سيُخرج من كل الأجهزة وتختفي إعلاناته.', 'Suspend this account? It will be signed out and its listings hidden.'], revoke: ['سحب الموافقة', 'Revoke'], deal: ['غرفة الصفقة', 'Deal room'],
  buyer: ['المشتري', 'Buyer'], owner: ['المالك', 'Owner'], amount: ['المبلغ', 'Amount'], forL: ['الإعلان', 'Listing'], verified: ['مؤكَّد', 'Verified'], unverified: ['غير مؤكَّد', 'Unverified'], forbid: ['غير مسموح.', 'Not allowed.'], csrf: ['انتهت صلاحية الصفحة. حدّثها وأعد المحاولة.', 'This page expired. Reload and try again.'],
  eFooter: ['نص التذييل يجب أن يكون بين ١ و٢٠٠ حرف.', 'Footer text must be 1–200 characters.'], open: ['فتح', 'Open'],
  backup: ['تنزيل نسخة احتياطية من قاعدة البيانات', 'Download database backup'],
  backupHint: ['احفظ نسخة من قاعدة البيانات على جهازك قبل أي تحديث.', 'Save a database copy before deploying updates.'],
};

module.exports = function makeAdmin(db, { send: send0, readBody, layout, footer }) {
  const send = (...a) => (send0(...a), true);
  const q = (sql, ...a) => db.prepare(sql).get(...a), all = (sql, ...a) => db.prepare(sql).all(...a), run = (sql, ...a) => db.prepare(sql).run(...a);
  const audit = (u, action, type, id, detail = '') => run('INSERT INTO audit_log(admin_id,action,target_type,target_id,detail) VALUES(?,?,?,?,?)', u.id, action, type, id, String(detail).slice(0, 300));

  async function handle(req, res, url, p) {
    const m = p.match(/^\/(ar|en)\/admin(?:\/([a-z]+)(?:\/(\d+)\/(action|status))?)?$/); if (!m) return false;
    const lang = m[1], sec = m[2] || 'overview', id = m[3] ? +m[3] : null, op = m[4], post = req.method === 'POST', u = req.user, ar = lang === 'ar', t = (k) => A[k][ar ? 0 : 1], sl = (s) => (ST[s] || [s, s])[ar ? 0 : 1];
    if (!post && req.method !== 'GET') return false;
    const go = (to) => send(res, 302, '', 'text/plain', { Location: to });
    if (!u) return go(`/${lang}/login`);
    const shell = (title, body, code = 200) => send(res, code, layout({ lang, path: p.slice(3) + url.search, title: `Nano — ${title}`, footer: footer(), user: u, csrf: req.csrf,
      body: `<section class="wrap pagebox"><h1>${t('panel')}</h1><nav class="tabs">${['overview', 'listings', 'requests', 'offers', 'users'].map((s) => `<a class="${s === sec ? 'on' : ''}" href="/${lang}/admin${s === 'overview' ? '' : '/' + s}">${t(s)}</a>`).join('')}</nav>${body}</section>` }), 'text/html; charset=utf-8');
    if (u.role !== 'admin') return send(res, 403, layout({ lang, path: p.slice(3), title: 'Nano', footer: footer(), user: u, csrf: req.csrf, body: `<section class="wrap authbox"><h1>Nano</h1><p class="err" role="alert">${t('forbid')}</p></section>` }), 'text/html; charset=utf-8');
    if (!post && sec === 'backup') {
      const dbPath = db.name || path.join(process.env.DATA_DIR || path.join(__dirname, '..', 'data'), 'nano.db');
      if (!fs.existsSync(dbPath)) return shell(t('overview'), `<p class="err">${t('none')}</p>`, 404);
      try { db.exec('PRAGMA wal_checkpoint(TRUNCATE);'); } catch (_) {}
      audit(u, 'db.backup', 'system', 0);
      const stamp = new Date().toISOString().slice(0, 10);
      return send(res, 200, fs.readFileSync(dbPath), 'application/octet-stream', {
        'Content-Disposition': `attachment; filename="nano-backup-${stamp}.db"`
      });
    }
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
      setSetting(db, 'footer_text', text); setSetting(db, 'listing_approval', f.get('listing_approval') ? '1' : '0'); audit(u, 'settings', 'settings', 0, `footer; approval=${f.get('listing_approval') ? 1 : 0}`); return go(`/${lang}/admin?saved=1`);
    }
    if (post && sec === 'listings' && op === 'action') {
      const l = q('SELECT id,status FROM listings WHERE id=?', id), a = g('action'); if (!l) return go(`/${lang}/admin/listings`);
      if (a === 'publish') {
        const rawRating = Number(g('admin_rating') || '4.5');
        const rating = Number.isFinite(rawRating) ? Math.min(5, Math.max(1, Math.round(rawRating * 10) / 10)) : 4.5;
        const revNote = g('admin_review_note').slice(0, 400) || (ar ? 'تمت مراجعة بيانات المشروع وتوثيقه من إدارة نانو.' : 'Reviewed and verified by Nano administrators.');
        try {
          run("UPDATE listings SET status='published',moderation_note=NULL,admin_rating=?,admin_review_note=?,admin_reviewed_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=?", rating, revNote, id);
        } catch (_) {
          run("UPDATE listings SET status='published',moderation_note=NULL,updated_at=CURRENT_TIMESTAMP WHERE id=?", id);
        }
        audit(u, 'listing.publish', 'listing', id, `rating=${rating}`);
      }
      else if (a === 'pause') { run("UPDATE listings SET status='archived',updated_at=CURRENT_TIMESTAMP WHERE id=?", id); audit(u, 'listing.pause', 'listing', id); }
      else if (a === 'reject') { run("UPDATE listings SET status='draft',moderation_note=?,updated_at=CURRENT_TIMESTAMP WHERE id=?", g('note').slice(0, 500) || (ar ? 'تم رفض الإعلان من الإدارة.' : 'Rejected by the administrators.'), id); audit(u, 'listing.reject', 'listing', id); }
      else if (a === 'delete') { run('DELETE FROM listings WHERE id=?', id); audit(u, 'listing.delete', 'listing', id); }
      else return shell('Nano', `<p class="err">${t('forbid')}</p>`, 400);
      return go(`/${lang}/admin/listings${url.search}`);
    }
    if (post && sec === 'users' && op === 'status') {
      const x = q('SELECT id,role,status FROM users WHERE id=?', id); if (!x || x.role === 'admin' || x.id === u.id) return shell('Nano', `<p class="err">${t('forbid')}</p>`, 403);
      const s = g('action') === 'suspend' ? 'suspended' : 'active'; run('UPDATE users SET status=? WHERE id=?', s, id); if (s === 'suspended') run('DELETE FROM sessions WHERE user_id=?', id);
      audit(u, `user.${s}`, 'user', id); return go(`/${lang}/admin/users${url.search}`);
    }
    if (post) return false;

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
<label class="chk"><input type="checkbox" name="listing_approval" value="1" ${getSetting(db, 'listing_approval') === '1' ? 'checked' : ''}> ${t('approval')}</label><button class="btn solid">${t('save')}</button></form>
<p class="note">${t('backupHint')} <a class="btn plain" href="/${lang}/admin/backup">${t('backup')}</a></p>
<h2>${t('recent')}</h2><div class="rows">${all('SELECT a.*,u.email FROM audit_log a JOIN users u ON u.id=a.admin_id ORDER BY a.id DESC LIMIT 10').map((r) => `<div class="rowc"><span>${esc(r.action)} · ${esc(r.target_type)} #${r.target_id} ${esc(r.detail)}</span><span class="hint">${esc(r.email)} · ${esc(r.created_at.slice(0, 16))}</span></div>`).join('') || `<p class="note">${t('none')}</p>`}</div>`);
    }
    const stF = qp('status');
    if (sec === 'listings') {
      const w = ['1=1'], a = []; if (ST[stF] && ['draft', 'pending_review', 'published', 'archived', 'sold'].includes(stF)) { w.push('l.status=?'); a.push(stF); }
      if (qp('q')) { w.push("(l.title_ar LIKE ? ESCAPE '\\' OR l.title_en LIKE ? ESCAPE '\\' OR o.email LIKE ? ESCAPE '\\')"); a.push(like(), like(), like()); }
      const rows = all(`SELECT l.id,l.title_ar,l.status,l.moderation_note,l.admin_rating,l.admin_review_note,o.email,o.status ostatus FROM listings l JOIN users o ON o.id=l.owner_id WHERE ${w.join(' AND ')} ORDER BY (l.status='pending_review') DESC, l.id DESC LIMIT 100`, ...a);
      const acts = (r) => {
        const pa = `/${lang}/admin/listings/${r.id}/action`, o = { path: pa };
        const rateExtra = `<input name="admin_rating" type="number" step="0.1" min="1" max="5" value="${esc(r.admin_rating || '4.5')}" aria-label="${esc(t('ratingLbl'))}" style="width:74px"><input name="admin_review_note" value="${esc(r.admin_review_note || '')}" placeholder="${esc(t('reviewNote'))}" maxlength="400" aria-label="${esc(t('reviewNote'))}">`;
        return [
          r.status !== 'published' ? af('publish', t('approve'), { ...o, cls: 'solid', extra: rateExtra }) : '',
          r.status === 'published' ? af('pause', t('pause'), o) : '',
          ['pending_review', 'published'].includes(r.status) ? af('reject', t('reject'), { ...o, extra: `<input name="note" placeholder="${esc(t('note'))}" maxlength="500" aria-label="${esc(t('note'))}">` }) : '',
          af('delete', t('del'), { ...o, confirm: t('confirmDel') })
        ].join(' ');
      };
      return shell(t('listings'), `${filterForm(['pending_review', 'published', 'draft', 'archived', 'sold'])}<div class="rows">${rows.map((r) => `<div class="rowc"><div><a href="/${lang}/listings/${r.id}"><strong>${esc(r.title_ar)}</strong></a> <span class="hint">#${r.id} · ${esc(r.email)}${r.ostatus === 'suspended' ? ' · ' + sl('suspended') : ''}${r.admin_rating ? ` · ★ ${Number(r.admin_rating).toFixed(1)}/5` : ''}</span><br><span class="pill2 s-${r.status}">${sl(r.status)}</span>${r.moderation_note ? ` <span class="hint">${esc(r.moderation_note)}</span>` : ''}</div><div class="acts">${acts(r)}</div></div>`).join('') || `<p class="note">${t('none')}</p>`}</div>`);
    }
    if (sec === 'requests') {
      const w = ['1=1'], a = []; if (['pending', 'approved', 'rejected'].includes(stF)) { w.push('n.status=?'); a.push(stF); }
      if (qp('q')) { w.push("(l.title_ar LIKE ? ESCAPE '\\' OR b.email LIKE ? ESCAPE '\\' OR o.email LIKE ? ESCAPE '\\')"); a.push(like(), like(), like()); }
      const rows = all(`SELECT n.id,n.status,n.created_at,l.id lid,l.title_ar,b.full_name bname,b.email bemail,o.email oemail,(SELECT COUNT(*) FROM offers x WHERE x.request_id=n.id) offers FROM nda_requests n JOIN listings l ON l.id=n.listing_id JOIN users b ON b.id=n.buyer_id JOIN users o ON o.id=l.owner_id WHERE ${w.join(' AND ')} ORDER BY (n.status='pending') DESC, n.id DESC LIMIT 100`, ...a);
      return shell(t('requests'), `${filterForm(['pending', 'approved', 'rejected'])}<div class="rows">${rows.map((r) => `<div class="rowc"><div><a href="/${lang}/listings/${r.lid}"><strong>${esc(r.title_ar)}</strong></a> <span class="hint">#${r.id} · ${esc(r.created_at.slice(0, 10))}</span><br><span class="pill2 r-${r.status}">${sl(r.status)}</span> ${t('buyer')}: ${esc(r.bname)} (<span dir="ltr">${esc(r.bemail)}</span>) · ${t('owner')}: <span dir="ltr">${esc(r.oemail)}</span> · ${t('offers')}: ${r.offers}</div>
<div class="acts"><a href="/${lang}/deals/${r.id}">${t('deal')}</a>${r.status !== 'rejected' ? af('reject', t('revoke'), { path: `/${lang}/requests/${r.id}/decision` }) : ''}</div></div>`).join('') || `<p class="note">${t('none')}</p>`}</div>`);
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
