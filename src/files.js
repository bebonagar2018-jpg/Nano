'use strict';
// Listing dossier: documents + photos (stored on disk under DATA_DIR/uploads, served only to owner / admin / NDA-approved buyer).
const crypto = require('crypto'), fs = require('fs'), path = require('path');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeEq = (a, b) => typeof a === 'string' && typeof b === 'string' && a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const KINDS = ['register', 'tax_card', 'financials', 'photo'], LIMIT = { register: 1, tax_card: 1, financials: 5, photo: 6 }, MAX = 5 * 1024 * 1024;
const sniff = (b) => (b.length < 12 ? null : b.subarray(0, 5).toString('latin1') === '%PDF-' ? ['application/pdf', 'pdf'] : b[0] === 0x89 && b.subarray(1, 4).toString('latin1') === 'PNG' ? ['image/png', 'png']
  : b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? ['image/jpeg', 'jpg'] : b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP' ? ['image/webp', 'webp'] : null);
const readRaw = (req, max) => new Promise((ok, no) => { const ch = []; let n = 0, over = false;
  req.on('data', (c) => { n += c.length; if (n > max) { over = true; ch.length = 0; } else if (!over) ch.push(c); }); req.on('end', () => (over ? no(Object.assign(new Error('too large'), { code: 413 })) : ok(Buffer.concat(ch)))); req.on('error', no); });
function parseMultipart(buf, ct) {
  const m = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(ct || ''); if (!m) return null; const b = Buffer.from('--' + (m[1] || m[2]).trim()), fields = {}, files = []; let pos = buf.indexOf(b);
  while (pos >= 0) { const st = pos + b.length; if (buf.subarray(st, st + 2).toString() === '--') break; const he = buf.indexOf('\r\n\r\n', st); if (he < 0) break; const head = buf.subarray(st + 2, he).toString('utf8'), nx = buf.indexOf(b, he + 4); if (nx < 0) break;
    const data = buf.subarray(he + 4, nx - 2), name = /name="([^"]*)"/.exec(head)?.[1], fn = /filename="([^"]*)"/.exec(head)?.[1]; if (name) { if (fn !== undefined) files.push({ name, filename: fn, data }); else fields[name] = data.toString('utf8'); } pos = nx; }
  return { fields, files };
}
const F = { // [ar, en]
  files: ['ملفات الإعلان', 'Listing files'], check: ['المتطلبات قبل الإرسال للمراجعة', 'Requirements before submitting for review'], done: ['مكتمل', 'Done'], missing: ['ناقص', 'Missing'],
  register: ['السجل التجاري', 'Commercial register'], tax_card: ['البطاقة الضريبية', 'Tax card'], financials: ['السجلات المالية (حتى ٥ ملفات)', 'Financial records (up to 5 files)'], photo: ['صور النشاط (حتى ٦)', 'Business photos (up to 6)'],
  address: ['العنوان التفصيلي للنشاط', 'Detailed business address'], social: ['حسابات السوشيال ميديا', 'Social media accounts'], assets: ['الأصول المشمولة بالبيع', 'Assets included in the sale'], fillIn: ['أكمله من صفحة التعديل', 'Complete it in the edit page'],
  upload: ['رفع ملف', 'Upload a file'], kind: ['نوع الملف', 'File type'], uploadBtn: ['رفع', 'Upload'], del: ['حذف', 'Delete'], edit: ['تعديل بيانات الإعلان', 'Edit listing details'], submit: ['إرسال للمراجعة', 'Submit for review'], none: ['لم يُرفع شيء بعد.', 'Nothing uploaded yet.'],
  banner: ['الإعلان غير مكتمل. أكمل الناقص ثم أرسله للمراجعة.', 'The listing is incomplete. Complete what is missing, then submit it for review.'], rules: ['PDF أو صورة (JPG/PNG/WEBP)، حتى ٥ ميجابايت للملف. المستندات تظهر للأدمن وللمشتري الذي توافق عليه فقط.', 'PDF or image (JPG/PNG/WEBP), up to 5 MB each. Documents are visible only to admins and buyers you approve.'],
  eType: ['نوع الملف غير مسموح (PDF أو JPG/PNG/WEBP فقط).', 'File type not allowed (PDF or JPG/PNG/WEBP only).'], eSize: ['الملف كبير (الحد ٥ ميجابايت).', 'File too large (5 MB max).'], eLimit: ['وصلت للحد الأقصى لهذا النوع من الملفات.', 'You reached the limit for this file type.'],
  eNone: ['اختر نوع الملف والملف.', 'Choose the file type and a file.'], eCsrf: ['انتهت صلاحية الصفحة. حدّثها وأعد المحاولة.', 'This page expired. Reload and try again.'], e404: ['غير موجود.', 'Not found.'], eRate: ['رفع كثير. حاول بعد قليل.', 'Too many uploads. Try again shortly.'],
};

module.exports = function makeFiles(db, { dataDir, send: send0, layout, footer }) {
  const send = (...a) => (send0(...a), true), dir = path.join(dataDir, 'uploads');
  const q = (sql, ...a) => db.prepare(sql).get(...a), all = (sql, ...a) => db.prepare(sql).all(...a), run = (sql, ...a) => db.prepare(sql).run(...a);
  const hits = new Map(), limited = (id) => { const a = (hits.get(id) || []).filter((t) => Date.now() - t < 3600000); a.push(Date.now()); hits.set(id, a); return a.length > 40; };
  const listFor = (lid) => all('SELECT id,kind,original_name,mime,size FROM listing_files WHERE listing_id=? ORDER BY id', lid);
  function missing(lid) {
    const l = q('SELECT address,social_links,assets_description FROM listings WHERE id=?', lid) || {}, have = new Set(listFor(lid).map((f) => f.kind)), out = KINDS.filter((k) => !have.has(k));
    if (!(l.address || '').trim()) out.push('address'); if (!(l.social_links || '').trim()) out.push('social'); if (!(l.assets_description || '').trim()) out.push('assets'); return out;
  }
  function removeAll(lid) { for (const f of all('SELECT stored_name FROM listing_files WHERE listing_id=?', lid)) { try { fs.unlinkSync(path.join(dir, f.stored_name)); } catch {} } run('DELETE FROM listing_files WHERE listing_id=?', lid); }
  const kb = (n) => `${Math.max(1, Math.round(n / 1024))} KB`;

  async function handle(req, res, url, p) {
    const u = req.user, fm = p.match(/^\/files\/(\d+)$/);
    if (fm && req.method === 'GET') { // serve: owner, admin, or buyer whose NDA request is approved
      if (!u) return send(res, 404, 'Not found', 'text/plain');
      const f = q('SELECT f.*,l.owner_id FROM listing_files f JOIN listings l ON l.id=f.listing_id WHERE f.id=?', +fm[1]);
      const ok = f && (u.role === 'admin' || (u.role === 'seller' && u.id === f.owner_id) || (u.role === 'buyer' && q("SELECT 1 FROM nda_requests WHERE listing_id=? AND buyer_id=? AND status='approved'", f.listing_id, u.id)));
      if (!ok) return send(res, 404, 'Not found', 'text/plain');
      let buf; try { buf = fs.readFileSync(path.join(dir, f.stored_name)); } catch { return send(res, 404, 'Not found', 'text/plain'); }
      return send(res, 200, buf, f.mime, { 'Cache-Control': 'private, no-store', 'Content-Disposition': `inline; filename="file-${f.id}.${f.stored_name.split('.').pop()}"` });
    }
    const m = p.match(/^\/(ar|en)\/seller\/listings\/(\d+)\/files(?:\/(\d+)\/(delete))?$/); if (!m) return false;
    const lang = m[1], lid = +m[2], post = req.method === 'POST', ar = lang === 'ar', t = (k) => F[k][ar ? 0 : 1];
    if (!post && req.method !== 'GET') return false;
    const go = (to) => send(res, 302, '', 'text/plain', { Location: to });
    if (!u) return go(`/${lang}/login`);
    const l = q('SELECT id,owner_id,title_ar FROM listings WHERE id=?', lid), manage = l && (u.role === 'admin' || (u.role === 'seller' && u.id === l.owner_id));
    const render = (inner, code = 200) => send(res, code, layout({ lang, path: p.slice(3) + url.search, title: `Nano — ${t('files')}`, footer: footer(), user: u, csrf: req.csrf, body: `<section class="wrap pagebox"><h1>${t('files')}: ${esc(l.title_ar)}</h1>${inner}</section>` }), 'text/html; charset=utf-8');
    if (!manage) return send(res, 404, 'Not found', 'text/plain');
    const page = (err, code) => {
      const miss = new Set(missing(lid)), files = listFor(lid), csrf = `<input type="hidden" name="_csrf" value="${req.csrf}">`, base = `/${lang}/seller/listings/${lid}`;
      const row = (k, fill) => `<li class="${miss.has(k) ? 'bad' : 'good'}"><span>${miss.has(k) ? '✗' : '✓'}</span> ${t(k)} <em>${miss.has(k) ? t('missing') + (fill ? ' — ' + t('fillIn') : '') : t('done')}</em></li>`;
      const fl = files.map((f) => `<div class="rowc"><div><strong>${esc(t(f.kind))}</strong> <span class="hint">${esc(f.original_name)} · ${kb(f.size)}</span></div><div class="acts"><a href="/files/${f.id}" target="_blank" rel="noopener">${ar ? 'عرض' : 'View'}</a><form class="inline" method="post" action="${base}/files/${f.id}/delete">${csrf}<button class="btn plain">${t('del')}</button></form></div></div>`).join('') || `<p class="note">${t('none')}</p>`;
      return render(`${url.searchParams.get('missing') ? `<p class="err" role="alert">${t('banner')}</p>` : ''}${err ? `<p class="err" role="alert">${esc(t(err))}</p>` : ''}<h2>${t('check')}</h2><ul class="checks">${KINDS.map((k) => row(k)).join('')}${['address', 'social', 'assets'].map((k) => row(k, true)).join('')}</ul>
<div class="acts"><a class="btn plain" href="${base}/edit">${t('edit')}</a><form class="inline" method="post" action="${base}/status">${csrf}<input type="hidden" name="status" value="published"><button class="btn solid" ${miss.size ? 'disabled' : ''}>${t('submit')}</button></form></div>
<h2>${t('upload')}</h2><p class="hint">${t('rules')}</p><form method="post" enctype="multipart/form-data" action="${base}/files">${csrf}<label>${t('kind')}<select name="kind" required>${KINDS.map((k) => `<option value="${k}">${esc(t(k))}</option>`).join('')}</select></label><label><input type="file" name="file" accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/*" required></label><button class="btn solid">${t('uploadBtn')}</button></form><h2>${t('files')}</h2><div class="rows">${fl}</div>`, code);
    };
    if (!post) return page();
    if (m[4] === 'delete') { // delete one file
      const raw = new URLSearchParams(await (async () => (await readRaw(req, 10240)).toString())()); if (!safeEq(raw.get('_csrf'), req.csrf)) return page('eCsrf', 403);
      const f = q('SELECT stored_name FROM listing_files WHERE id=? AND listing_id=?', +m[3], lid); if (f) { try { fs.unlinkSync(path.join(dir, f.stored_name)); } catch {} run('DELETE FROM listing_files WHERE id=?', +m[3]); } return go(`/${lang}/seller/listings/${lid}/files`);
    }
    if (limited(u.id)) return page('eRate', 429);
    let mp; try { mp = parseMultipart(await readRaw(req, MAX + 512 * 1024), req.headers['content-type']); } catch { return page('eSize', 413); }
    if (!mp || !safeEq(mp.fields._csrf, req.csrf)) return page('eCsrf', 403);
    const kind = mp.fields.kind, file = mp.files[0]; if (!KINDS.includes(kind) || !file || !file.data.length) return page('eNone', 400);
    if (file.data.length > MAX) return page('eSize', 413);
    const ty = sniff(file.data); if (!ty || (kind === 'photo' && ty[0] === 'application/pdf')) return page('eType', 400);
    const existing = all('SELECT id,stored_name FROM listing_files WHERE listing_id=? AND kind=?', lid, kind);
    if (LIMIT[kind] === 1) { for (const e of existing) { try { fs.unlinkSync(path.join(dir, e.stored_name)); } catch {} run('DELETE FROM listing_files WHERE id=?', e.id); } } else if (existing.length >= LIMIT[kind]) return page('eLimit', 400);
    fs.mkdirSync(dir, { recursive: true }); const stored = `${crypto.randomBytes(16).toString('hex')}.${ty[1]}`; fs.writeFileSync(path.join(dir, stored), file.data, { mode: 0o640 });
    run('INSERT INTO listing_files(listing_id,kind,original_name,stored_name,mime,size) VALUES(?,?,?,?,?,?)', lid, kind, path.basename(file.filename).replace(/[^\p{L}\p{N}._ -]/gu, '').slice(0, 100) || `file.${ty[1]}`, stored, ty[0], file.data.length);
    return go(`/${lang}/seller/listings/${lid}/files`);
  }
  return { handle, missing, listFor, removeAll };
};
