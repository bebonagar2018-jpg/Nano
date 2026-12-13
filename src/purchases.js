'use strict';
// "Request to buy": recorded, emailed to the admins and confirmed to the buyer. No payment happens on the site.
const crypto = require('crypto');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeEq = (a, b) => typeof a === 'string' && typeof b === 'string' && a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const ST = { new: ['جديد', 'New'], in_progress: ['قيد المتابعة', 'In progress'], completed: ['تمت', 'Completed'], cancelled: ['ملغي', 'Cancelled'] };
const P = {
  title: ['طلبات الشراء', 'Purchase requests'], mine: ['طلبات الشراء الخاصة بي', 'My purchase requests'], incoming: ['طلبات الشراء على إعلاناتي', 'Purchase requests on my listings'], none: ['لا توجد طلبات.', 'No requests yet.'],
  btn: ['قدّم طلب شراء', 'Request to buy'], offer: ['السعر الذي تعرضه (ج.م، اختياري)', 'Your offered price (EGP, optional)'], phone: ['هاتف للتواصل (اختياري)', 'Contact phone (optional)'], msg: ['رسالة للفريق', 'Message to the team'],
  ack: ['أفهم أن لا دفع على الموقع وأن فريق نانو سيتواصل معي لاستكمال الخطوات', 'I understand there is no payment on the site and the Nano team will contact me to complete the steps'], send: ['إرسال طلب الشراء', 'Send purchase request'],
  sent: ['وصل طلب الشراء. أرسلنا لك إيميل تأكيد، وسيتواصل معك فريق نانو.', 'Your purchase request was received. We emailed you a confirmation and the Nano team will contact you.'], already: ['أرسلت طلب شراء لهذا الإعلان بالفعل. الحالة:', 'You already sent a purchase request for this listing. Status:'],
  login: ['سجّل الدخول كمشتري لتقديم طلب شراء.', 'Log in as a buyer to request to buy.'], buyerOnly: ['طلب الشراء للمشترين فقط.', 'Purchase requests are for buyers.'], buyer: ['المشتري', 'Buyer'], offered: ['السعر المعروض', 'Offered price'], listing: ['الإعلان', 'Listing'], team: ['ملاحظة الفريق', 'Team note'],
  eAck: ['يجب الموافقة على الإقرار.', 'You must accept the acknowledgement.'], ePrice: ['أدخل سعرًا صحيحًا (أرقام فقط).', 'Enter a valid price (digits only).'], eCsrf: ['انتهت صلاحية الصفحة. حدّثها وأعد المحاولة.', 'This page expired. Reload and try again.'], e404: ['غير موجود.', 'Not found.'], eForbid: ['غير مسموح.', 'Not allowed.'],
};
module.exports = function makePurchases(db, { send: send0, readBody, layout, footer, notify }) {
  const send = (...a) => (send0(...a), true);
  const q = (sql, ...a) => db.prepare(sql).get(...a), all = (sql, ...a) => db.prepare(sql).all(...a), run = (sql, ...a) => db.prepare(sql).run(...a);
  const tr = (lang) => (k) => P[k][lang === 'ar' ? 0 : 1];
  const form = (lang, id, user, csrf, flag) => { // HTML block for the listing page
    const t = tr(lang); if (!user) return `<p>${t('login')}</p>`; if (user.role !== 'buyer') return '';
    const ex = q('SELECT status FROM purchase_requests WHERE listing_id=? AND buyer_id=?', id, user.id);
    if (ex || flag === 'ok') return `<p class="note">${ex ? `${t('already')} <strong>${ST[ex.status][lang === 'ar' ? 0 : 1]}</strong>` : t('sent')}${flag === 'ok' ? '<br>' + t('sent') : ''} <a href="/${lang}/purchases">${t('mine')}</a></p>`;
    return `<h2>${t('btn')}</h2><form method="post" action="/${lang}/listings/${id}/purchase"><input type="hidden" name="_csrf" value="${csrf}"><label>${t('offer')}<input name="offer" inputmode="numeric"></label><label>${t('phone')}<input name="phone" type="tel" maxlength="25" dir="ltr"></label>
<label>${t('msg')}<textarea name="message" rows="3" maxlength="1000"></textarea></label><label class="chk"><input type="checkbox" name="ack" value="1" required> ${t('ack')}</label><button class="btn solid lg">${t('send')}</button></form>`;
  };
  async function handle(req, res, url, p) {
    const m = p.match(/^\/(ar|en)\/(?:purchases|listings\/(\d+)\/purchase)$/); if (!m) return false;
    const lang = m[1], lid = m[2] ? +m[2] : null, post = req.method === 'POST', u = req.user, t = tr(lang), ar = lang === 'ar', go = (to) => send(res, 302, '', 'text/plain', { Location: to });
    const page = (title, inner, code = 200) => send(res, code, layout({ lang, path: p.slice(3) + url.search, title: `Nano — ${title}`, footer: footer(), user: u, csrf: req.csrf, body: `<section class="wrap pagebox"><h1>${esc(title)}</h1>${inner}</section>` }), 'text/html; charset=utf-8');
    const fail = (code, k) => page('Nano', `<p class="err" role="alert">${esc(t(k))}</p>`, code);
    if (!u) return go(`/${lang}/login`);
    if (!lid) { // list page
      if (post) return false; const nf = new Intl.NumberFormat(ar ? 'ar-EG' : 'en-US'), money = (n) => (n ? `${nf.format(n)} ${ar ? 'ج.م' : 'EGP'}` : '—');
      const base = 'SELECT pr.id,pr.status,pr.offered_price_egp,pr.message,pr.admin_note,pr.created_at,l.id lid,l.title_ar,l.title_en,b.full_name,b.country FROM purchase_requests pr JOIN listings l ON l.id=pr.listing_id JOIN users b ON b.id=pr.buyer_id';
      const rows = u.role === 'buyer' ? all(`${base} WHERE pr.buyer_id=? ORDER BY pr.id DESC`, u.id) : u.role === 'seller' ? all(`${base} WHERE l.owner_id=? ORDER BY pr.id DESC`, u.id) : null; if (!rows) return fail(403, 'eForbid');
      const dn = new Intl.DisplayNames([lang], { type: 'region' });
      return page(u.role === 'buyer' ? t('mine') : t('incoming'), `<div class="rows">${rows.map((r) => `<div class="rowc"><div><a href="/${lang}/listings/${r.lid}"><strong>${esc((lang === 'en' && r.title_en) || r.title_ar)}</strong></a> <span class="pill2 po-${r.status}">${ST[r.status][ar ? 0 : 1]}</span> <span class="hint">${esc(r.created_at.slice(0, 10))}</span>
<br>${u.role === 'seller' ? `${t('buyer')}: ${esc(r.full_name)} · ${esc(dn.of(r.country) || r.country)} · ` : ''}${t('offered')}: ${money(r.offered_price_egp)}${r.message ? `<br><em>${esc(r.message)}</em>` : ''}${u.role === 'buyer' && r.admin_note ? `<br><span class="note">${t('team')}: ${esc(r.admin_note)}</span>` : ''}</div></div>`).join('') || `<p class="note">${t('none')}</p>`}</div>`);
    }
    if (!post) return go(`/${lang}/listings/${lid}`);
    const f = new URLSearchParams(await readBody(req)); if (!safeEq(f.get('_csrf'), req.csrf)) return fail(403, 'eCsrf'); if (u.role !== 'buyer') return fail(403, 'buyerOnly');
    const l = q("SELECT l.id,l.title_ar,l.title_en,l.owner_id FROM listings l JOIN users o ON o.id=l.owner_id WHERE l.id=? AND l.status='published' AND o.status='active'", lid); if (!l) return fail(404, 'e404');
    if (f.get('ack') !== '1') return fail(400, 'eAck');
    const raw = String(f.get('offer') || '').replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x660).replace(/[,\s]/g, ''), offer = raw === '' ? null : /^\d{1,13}$/.test(raw) ? Number(raw) : NaN; if (Number.isNaN(offer)) return fail(400, 'ePrice');
    const phone = String(f.get('phone') || '').trim().slice(0, 25), message = String(f.get('message') || '').trim().slice(0, 1000);
    const r = run('INSERT OR IGNORE INTO purchase_requests(listing_id,buyer_id,offered_price_egp,message,phone) VALUES(?,?,?,?,?)', lid, u.id, offer, message || null, phone || null);
    if (r.changes) {
      const nf = new Intl.NumberFormat('en-US'), d = [`Listing: #${lid} ${l.title_ar}`, `Buyer: ${u.full_name} <${u.email}> (${u.country || '-'})`, `Offered price: ${offer ? nf.format(offer) + ' EGP' : '-'}`, phone && `Phone: ${phone}`, message && `Message: ${message}`].filter(Boolean).join('\n');
      notify.admins('purchase_admin', '/ar/admin/purchases', d); notify.user(u.email, 'purchase_buyer', lang, '/' + lang + '/purchases', `${l.title_ar}`);
    }
    return go(`/${lang}/listings/${lid}?purchase=ok`);
  }
  return { handle, form, ST };
};
