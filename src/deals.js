'use strict';
// Post-NDA deal room: offers + messages. Reachable ONLY for an approved request (buyer), the listing owner, or an admin (read-only).
const crypto = require('crypto');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeEq = (a, b) => typeof a === 'string' && typeof b === 'string' && a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const ascii = (s) => String(s).replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x660);
const OS = { submitted: ['قيد الدراسة', 'Under review'], accepted: ['مقبول', 'Accepted'], rejected: ['مرفوض', 'Rejected'], countered: ['عرض مقابل', 'Countered'], withdrawn: ['مسحوب', 'Withdrawn'] };
const L = {
  deal: ['غرفة الصفقة', 'Deal room'], back: ['رجوع للطلبات', 'Back to requests'], listing: ['الإعلان', 'Listing'], name: ['اسم النشاط', 'Business name'], ask: ['السعر المطلوب', 'Asking price'], buyer: ['المشتري', 'Buyer'], seller: ['البائع', 'Seller'], you: ['أنت', 'You'],
  offers: ['العروض', 'Offers'], noOffers: ['لا توجد عروض بعد.', 'No offers yet.'], newOffer: ['تقديم عرض', 'Make an offer'], amount: ['مبلغ العرض (ج.م)', 'Offer amount (EGP)'], terms: ['الشروط (دفع، تسليم، فترة انتقالية...)', 'Terms (payment, handover, transition...)'], message: ['رسالة (اختياري)', 'Message (optional)'],
  sendOffer: ['إرسال العرض', 'Submit offer'], withdraw: ['سحب العرض', 'Withdraw offer'], accept: ['قبول', 'Accept'], reject: ['رفض', 'Reject'], counter: ['عرض مقابل', 'Counter'], note: ['ملاحظة للمشتري', 'Note to the buyer'], counterAmt: ['المبلغ المقابل (ج.م، اختياري)', 'Counter amount (EGP, optional)'],
  sellerNote: ['رد البائع', 'Seller reply'], counterIs: ['المبلغ المقابل', 'Counter amount'], msgs: ['الرسائل', 'Messages'], noMsgs: ['لا توجد رسائل.', 'No messages.'], newMsg: ['رسالة جديدة', 'New message'], send: ['إرسال', 'Send'],
  readOnly: ['عرض للمراقبة فقط.', 'Read-only monitoring view.'], closed: ['تم سحب الموافقة على الاطلاع، فلا يمكن إرسال عروض أو رسائل جديدة.', 'Access was revoked, so no new offers or messages can be sent.'],
  open: ['يوجد عرض قيد الدراسة. انتظر رد البائع أو اسحبه أولًا.', 'You already have an offer under review. Wait for the seller or withdraw it first.'], done: ['تم قبول عرض بالفعل في هذه الصفقة.', 'An offer was already accepted in this deal.'],
  eAmt: ['أدخل مبلغًا صحيحًا (أرقام فقط).', 'Enter a valid amount (digits only).'], eMsg: ['اكتب رسالة (حتى ٢٠٠٠ حرف).', 'Write a message (up to 2000 characters).'], eCounter: ['اكتب ملاحظة أو مبلغًا مقابلًا.', 'Add a note or a counter amount.'],
  eContact: ['يُمنع مشاركة أرقام الهواتف أو البريد الإلكتروني أو روابط التواصل الخارجي داخل المنصة.', 'Sharing phone numbers, email addresses, or external contact links is not allowed.'],
  eForbid: ['غير مسموح.', 'Not allowed.'], e404: ['غير موجود.', 'Not found.'], eCsrf: ['انتهت صلاحية الصفحة. حدّثها وأعد المحاولة.', 'This page expired. Reload and try again.'], eRate: ['رسائل كثيرة. حاول بعد قليل.', 'Too many posts. Try again shortly.'],
};

function hasBlockedContact(text) {
  if (!text) return false;
  const raw = String(text);
  const norm = ascii(raw).toLowerCase();

  // 1) Email patterns or obfuscated @ / dot
  if (/[a-z0-9._%+-]+\s*(?:@|\[\s*at\s*\]|\(\s*at\s*\))\s*[a-z0-9.-]+\s*(?:\.|\[\s*dot\s*\]|\(\s*dot\s*\))\s*[a-z]{2,}/i.test(norm)) {
    return true;
  }

  // 2) External messaging apps / links / contact keywords
  if (/(?:https?:\/\/|www\.|wa\.me\/|t\.me\/|api\.whatsapp\.com|chat\.whatsapp\.com)/i.test(norm)) {
    return true;
  }
  if (/(?:whatsapp|واتساب|واتس|telegram|تليجرام|تلغرام|instagram|انستا|انستغرام|snapchat|سناب|facebook|فيسبوك|tiktok|تيك توك|gmail|yahoo|hotmail|outlook|icloud|protonmail)/i.test(norm)) {
    return true;
  }
  if (/(?:رقم\s*(?:الهاتف|الجوال|الموبايل|الواتس|التواصل)|هاتفي|رقمي|موبايلي|جوالي|راسلني\s*(?:على|عبر)|كلمني\s*(?:على|عبر)|my\s+number|call\s+me|text\s+me|reach\s+me)/i.test(norm)) {
    return true;
  }

  // 3) Phone numbers (7+ digits even when separated by spaces, dashes, dots, or parentheses)
  const digitsOnly = norm.replace(/[^\d]/g, '');
  if (digitsOnly.length >= 7) return true;

  const groupedMatches = norm.match(/(?:\+?\d[\d\s().-]{5,}\d)/g) || [];
  for (const g of groupedMatches) {
    if (g.replace(/[^\d]/g, '').length >= 7) return true;
  }

  return false;
}

module.exports = function makeDeals(db, { send: send0, readBody, layout, footer, notifyMail }) {
  const send = (...a) => (send0(...a), true);
  const q = (sql, ...a) => db.prepare(sql).get(...a), all = (sql, ...a) => db.prepare(sql).all(...a), run = (sql, ...a) => db.prepare(sql).run(...a);
  const hits = new Map();
  const limited = (id) => { const a = (hits.get(id) || []).filter((t) => Date.now() - t < 600000); a.push(Date.now()); hits.set(id, a); return a.length > 30; };

  function pushNotif(userId, type, titleAr, titleEn, bodyAr, bodyEn, linkPath) {
    if (!userId) return;
    try {
      run(
        `INSERT INTO notifications(user_id, type, title_ar, title_en, body_ar, body_en, link_path) VALUES(?,?,?,?,?,?,?)`,
        userId, type, titleAr, titleEn, bodyAr, bodyEn, linkPath
      );
    } catch (_) {
      // Safe fallback if notifications table has different column names or isn't migrated yet
    }
    if (typeof notifyMail === 'function') {
      try { notifyMail({ userId, type, titleAr, titleEn, bodyAr, bodyEn, linkPath }); } catch (_) {}
    }
  }

  async function handle(req, res, url, p) {
    const m = p.match(/^\/(ar|en)\/deals\/(\d+)(?:\/(offer|message|offers\/(\d+)\/(decision|withdraw)))?$/); if (!m) return false;
    const lang = m[1], rid = +m[2], op = m[3] ? (m[5] || m[3]) : null, oid = m[4] ? +m[4] : null, post = req.method === 'POST', u = req.user, t = (k) => L[k][lang === 'ar' ? 0 : 1], ar = lang === 'ar';
    if (!post && req.method !== 'GET') return false;
    const page = (title, body, code = 200) => send(res, code, layout({ lang, path: p.slice(3), title: `Nano — ${title}`, body, footer: footer(), user: u, csrf: req.csrf }), 'text/html; charset=utf-8');
    const err = (code, k) => page('Nano', `<section class="wrap authbox"><h1>Nano</h1><p class="err" role="alert">${esc(t(k))}</p></section>`, code);
    const go = (to) => send(res, 302, '', 'text/plain', { Location: to });
    if (!u) return go(`/${lang}/login`);
    const d = q(`SELECT n.id,n.status,n.listing_id,n.buyer_id,l.owner_id,l.title_ar,l.title_en,l.asking_price_egp,pr.business_name,b.full_name buyer_name,o.full_name owner_name
      FROM nda_requests n JOIN listings l ON l.id=n.listing_id LEFT JOIN listing_private pr ON pr.listing_id=l.id JOIN users b ON b.id=n.buyer_id JOIN users o ON o.id=l.owner_id WHERE n.id=?`, rid);
    const isBuyer = d && u.role === 'buyer' && u.id === d.buyer_id, isSeller = d && u.role === 'seller' && u.id === d.owner_id, isAdm = u.role === 'admin', approved = d?.status === 'approved';
    if (!d || !(isAdm || isSeller || (isBuyer && approved))) return err(404, 'e404');
    const canWrite = approved && (isBuyer || isSeller);
    let f = new URLSearchParams();
    if (post) {
      f = new URLSearchParams(await readBody(req));
      if (!safeEq(f.get('_csrf'), req.csrf)) return err(403, 'eCsrf');
      if (!canWrite) return err(403, 'eForbid');
      if (limited(u.id)) return err(429, 'eRate');
    }
    const g = (k) => (f.get(k) || '').trim(), back = () => go(`/${lang}/deals/${rid}`);
    const num = (k) => { const s = ascii(g(k)).replace(/[,\s]/g, ''); return s === '' ? null : /^\d{1,13}$/.test(s) ? Number(s) : NaN; };
    const title = (lang === 'en' && d.title_en) || d.title_ar;

    if (post && op === 'offer') {
      const amount = num('amount'); if (!isBuyer) return err(403, 'eForbid');
      if (!amount || Number.isNaN(amount)) return page(t('deal'), view('eAmt'), 400);
      const terms = g('terms').slice(0, 1000) || null;
      const msgTxt = g('message').slice(0, 1000) || null;
      if (hasBlockedContact(terms) || hasBlockedContact(msgTxt)) return page(t('deal'), view('eContact'), 400);
      if (q("SELECT 1 FROM offers WHERE request_id=? AND status='accepted'", rid)) return page(t('deal'), view('done'), 400);
      if (q("SELECT 1 FROM offers WHERE request_id=? AND status='submitted'", rid)) return page(t('deal'), view('open'), 400);
      run('INSERT INTO offers(request_id,listing_id,buyer_id,amount_egp,terms,message) VALUES(?,?,?,?,?,?)', rid, d.listing_id, u.id, amount, terms, msgTxt);
      pushNotif(
        d.owner_id,
        'offer',
        `عرض جديد على: ${d.title_ar}`,
        `New offer on: ${d.title_en || d.title_ar}`,
        `قدّم ${d.buyer_name} عرضًا جديدًا في غرفة الصفقة.`,
        `${d.buyer_name} submitted a new offer in the deal room.`,
        `/deals/${rid}`
      );
      return back();
    }

    if (post && op === 'message') {
      const body = g('body'); if (!body || body.length > 2000) return page(t('deal'), view('eMsg'), 400);
      if (hasBlockedContact(body)) return page(t('deal'), view('eContact'), 400);
      run('INSERT INTO messages(request_id,sender_id,body) VALUES(?,?,?)', rid, u.id, body);
      const recipientId = u.id === d.buyer_id ? d.owner_id : d.buyer_id;
      pushNotif(
        recipientId,
        'message',
        `رسالة جديدة في غرفة الصفقة: ${d.title_ar}`,
        `New deal message: ${d.title_en || d.title_ar}`,
        `لديك رسالة جديدة من ${u.full_name || 'الطرف الآخر'}.`,
        `You have a new message from ${u.full_name || 'the other party'}.`,
        `/deals/${rid}`
      );
      return back();
    }

    if (post && (op === 'decision' || op === 'withdraw')) {
      const o = q('SELECT * FROM offers WHERE id=? AND request_id=?', oid, rid); if (!o || o.status !== 'submitted') return err(404, 'e404');
      if (op === 'withdraw') {
        if (!isBuyer || o.buyer_id !== u.id) return err(403, 'eForbid');
        run("UPDATE offers SET status='withdrawn',updated_at=CURRENT_TIMESTAMP WHERE id=?", oid);
        pushNotif(
          d.owner_id,
          'offer',
          `تم سحب عرض على: ${d.title_ar}`,
          `Offer withdrawn on: ${d.title_en || d.title_ar}`,
          `قام المشتري بسحب العرض المقدم.`,
          `The buyer withdrew their submitted offer.`,
          `/deals/${rid}`
        );
        return back();
      }
      if (!isSeller) return err(403, 'eForbid');
      const a = g('action'), st = { accept: 'accepted', reject: 'rejected', counter: 'countered' }[a], note = g('note').slice(0, 1000), ca = num('counter_amount');
      if (!st) return err(400, 'eForbid');
      if (Number.isNaN(ca)) return page(t('deal'), view('eAmt'), 400);
      if (st === 'countered' && !note && !ca) return page(t('deal'), view('eCounter'), 400);
      if (hasBlockedContact(note)) return page(t('deal'), view('eContact'), 400);
      run('UPDATE offers SET status=?,seller_note=?,counter_amount_egp=?,updated_at=CURRENT_TIMESTAMP WHERE id=?', st, note || null, st === 'countered' ? ca : null, oid);
      const stLabelAr = OS[st][0], stLabelEn = OS[st][1];
      pushNotif(
        d.buyer_id,
        'offer',
        `تحديث حالة العرض (${stLabelAr}): ${d.title_ar}`,
        `Offer update (${stLabelEn}): ${d.title_en || d.title_ar}`,
        `قام البائع بتحديث حالة عرضك إلى: ${stLabelAr}.`,
        `The seller updated your offer status to: ${stLabelEn}.`,
        `/deals/${rid}`
      );
      return back();
    }

    if (post) return false;
    return page(t('deal'), view());

    function view(errKey) {
      const csrf = `<input type="hidden" name="_csrf" value="${req.csrf}">`, nf = new Intl.NumberFormat(ar ? 'ar-EG' : 'en-US'), money = (n) => `${nf.format(n)} ${ar ? 'ج.م' : 'EGP'}`;
      const offers = all('SELECT * FROM offers WHERE request_id=? ORDER BY id DESC', rid), msgs = all('SELECT * FROM messages WHERE request_id=? ORDER BY id ASC', rid);
      const openOffer = offers.some((o) => o.status === 'submitted'), accepted = offers.some((o) => o.status === 'accepted');
      const offerHtml = offers.map((o) => `<div class="rowc"><div><strong>${money(o.amount_egp)}</strong> <span class="pill2 o-${o.status}">${OS[o.status][ar ? 0 : 1]}</span> <span class="hint">${esc(o.created_at.slice(0, 16))}</span>
${o.terms ? `<p class="dsum">${esc(o.terms)}</p>` : ''}${o.message ? `<p class="dsum"><em>${esc(o.message)}</em></p>` : ''}${o.seller_note ? `<p class="note">${t('sellerNote')}: ${esc(o.seller_note)}</p>` : ''}${o.counter_amount_egp ? `<p class="note">${t('counterIs')}: <strong>${money(o.counter_amount_egp)}</strong></p>` : ''}</div>
<div class="acts">${canWrite && o.status === 'submitted' && isBuyer ? `<form class="inline" method="post" action="/${lang}/deals/${rid}/offers/${o.id}/withdraw">${csrf}<button class="btn plain">${t('withdraw')}</button></form>` : ''}
${canWrite && o.status === 'submitted' && isSeller ? `<form method="post" action="/${lang}/deals/${rid}/offers/${o.id}/decision" class="decide">${csrf}<label>${t('note')}<textarea name="note" rows="2" maxlength="1000"></textarea></label><label>${t('counterAmt')}<input name="counter_amount" inputmode="numeric"></label>
<div class="acts"><button class="btn solid" name="action" value="accept">${t('accept')}</button><button class="btn plain" name="action" value="counter">${t('counter')}</button><button class="btn plain" name="action" value="reject">${t('reject')}</button></div></form>` : ''}</div></div>`).join('') || `<p class="note">${t('noOffers')}</p>`;
      const offerForm = canWrite && isBuyer && !openOffer && !accepted ? `<h3>${t('newOffer')}</h3><form method="post" action="/${lang}/deals/${rid}/offer">${csrf}<label>${t('amount')}<input name="amount" inputmode="numeric" required></label><label>${t('terms')}<textarea name="terms" rows="3" maxlength="1000"></textarea></label><label>${t('message')}<textarea name="message" rows="2" maxlength="1000"></textarea></label><button class="btn solid lg">${t('sendOffer')}</button></form>` : '';
      const thread = msgs.map((x) => { const mine = x.sender_id === u.id, who = mine ? t('you') : x.sender_id === d.buyer_id ? `${t('buyer')}: ${esc(d.buyer_name)}` : `${t('seller')}: ${esc(d.owner_name)}`;
        return `<div class="msg ${mine ? 'me' : ''}"><span class="hint">${who} · ${esc(x.created_at.slice(0, 16))}</span><p>${esc(x.body)}</p></div>`; }).join('') || `<p class="note">${t('noMsgs')}</p>`;
      const msgForm = canWrite ? `<form method="post" action="/${lang}/deals/${rid}/message">${csrf}<label>${t('newMsg')}<textarea name="body" rows="3" maxlength="2000" required></textarea></label><button class="btn solid">${t('send')}</button></form>` : '';
      return `<section class="wrap pagebox"><h1>${t('deal')}: ${esc(title)}</h1>${errKey ? `<p class="err" role="alert">${esc(t(errKey))}</p>` : ''}
${isAdm ? `<p class="note">${t('readOnly')}</p>` : ''}${!approved ? `<p class="note">${t('closed')}</p>` : ''}
<dl class="facts"><div><dt>${t('name')}</dt><dd>${esc(d.business_name)}</dd></div><div><dt>${t('ask')}</dt><dd>${money(d.asking_price_egp)}</dd></div><div><dt>${t('buyer')}</dt><dd>${esc(d.buyer_name)}</dd></div><div><dt>${t('seller')}</dt><dd>${esc(d.owner_name)}</dd></div></dl>
<h2>${t('offers')}</h2><div class="rows">${offerHtml}</div>${offerForm}<h2>${t('msgs')}</h2><div class="thread">${thread}</div>${msgForm}<p><a href="/${lang}/requests">${t('back')}</a></p></section>`;
    }
  }
  return { handle };
};
