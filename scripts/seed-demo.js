'use strict';
// Fills the site with clearly-labelled DEMO listings (fake business names, fake documents). Run: npm run seed:demo  (add --reset to remove them first)
const fs = require('fs'), path = require('path'), crypto = require('crypto'), zlib = require('zlib');
if (fs.existsSync(path.join(__dirname, '..', '.env'))) for (const l of fs.readFileSync(path.join(__dirname, '..', '.env'), 'utf8').split('\n')) { const m = l.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/); if (m && !(m[1] in process.env)) process.env[m[1]] = m[2]; }
const { openDb } = require('../src/db');
const root = process.env.DATA_DIR || path.join(__dirname, '..', 'data'), db = openDb(path.join(root, 'nano.db')), up = path.join(root, 'uploads'); fs.mkdirSync(up, { recursive: true });
const run = (sql, ...a) => db.prepare(sql).run(...a), q = (sql, ...a) => db.prepare(sql).get(...a), all = (sql, ...a) => db.prepare(sql).all(...a);
function removeDemo() { for (const f of all('SELECT f.stored_name FROM listing_files f JOIN listings l ON l.id=f.listing_id WHERE l.is_demo=1')) { try { fs.unlinkSync(path.join(up, f.stored_name)); } catch {} } run('DELETE FROM listings WHERE is_demo=1'); }
if (process.argv.includes('--reset')) removeDemo();
if (q('SELECT 1 FROM listings WHERE is_demo=1')) { console.log('Demo listings already exist. Use --reset to recreate them.'); process.exit(0); }
const pdf = (title) => { const c = `BT /F1 22 Tf 50 760 Td (${title}) Tj ET BT /F1 14 Tf 50 720 Td (DEMO DOCUMENT - NOT A REAL RECORD) Tj ET`, objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 5 0 R /Resources << /Font << /F1 4 0 R >> >> >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', `<< /Length ${c.length} >>\nstream\n${c}\nendstream`];
  let out = '%PDF-1.4\n'; const off = []; objs.forEach((o, i) => { off.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; }); const x = out.length; out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${off.map((n) => String(n).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`; return Buffer.from(out, 'latin1'); };
const png = (r, g, b) => { const w = 320, h = 200, raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = Math.min(255, r + y / 3); raw[o + 1] = Math.min(255, g + x / 4); raw[o + 2] = b; } }
  const chunk = (t, d) => { const len = Buffer.alloc(4); len.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]), crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(td) >>> 0); return Buffer.concat([len, td, crc]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]); };
const store = (lid, kind, name, mime, ext, buf) => { const sn = `${crypto.randomBytes(16).toString('hex')}.${ext}`; fs.writeFileSync(path.join(up, sn), buf); run('INSERT INTO listing_files(listing_id,kind,original_name,stored_name,mime,size) VALUES(?,?,?,?,?,?)', lid, kind, name, sn, mime, buf.length); };
run("INSERT OR IGNORE INTO users(email,password_hash,full_name,role,country,governorate,email_verified_at) VALUES('demo.seller@nano.invalid',?,'Demo Seller','seller','EG','cairo',CURRENT_TIMESTAMP)", 's1$' + crypto.randomBytes(16).toString('hex') + '$' + crypto.randomBytes(64).toString('hex')); // password is unusable on purpose
const owner = q("SELECT id FROM users WHERE email='demo.seller@nano.invalid'").id, cat = (slug) => q('SELECT id FROM categories WHERE slug=?', slug).id;
// slug, gov, ar title, en title, price, revenue, profit, years, tenure, owner_dependent, quick, inst, prop, rating, note, age(days)
const D = [['food','cairo','كافيه قائم في مدينة نصر','Established café, Nasr City',1800000,4200000,720000,5,'leased',0,0,1,0,'fair','السعر يتماشى مع الربح الموثّق.',2],
  ['food','giza','مطعم مأكولات شعبية بالدقي','Casual restaurant, Dokki',950000,2600000,460000,7,'leased',1,1,0,0,'bargain','سعر أقل من المتوسط مقارنة بالربح.',5],
  ['retail','alexandria','محل ملابس في سموحة','Clothing store, Smouha',700000,1500000,210000,4,'leased',0,0,0,0,'expensive','السعر أعلى من الربح السنوي بمراحل.',9],
  ['health','cairo','عيادة أسنان بالمعادي','Dental clinic, Maadi',3200000,3800000,1200000,9,'owned',1,0,0,1,'fair','',14],
  ['digital','giza','متجر إلكتروني للإكسسوارات','Accessories e-store',1100000,2400000,650000,3,null,0,0,1,0,'underpriced','السعر أقل بكثير من قيمة الأرباح، تأكد من المستندات.',3],
  ['services','cairo','شركة نظافة وصيانة مباني','Facility cleaning company',2400000,5200000,900000,6,'leased',0,0,0,0,'fair','',20],
  ['manufacturing','sharqia','ورشة تصنيع أثاث بالعاشر من رمضان','Furniture workshop, 10th of Ramadan',4500000,7800000,1300000,11,'owned',1,0,0,1,'bargain','',30],
  ['trading','alexandria','شركة توزيع مواد غذائية','Food distribution company',6200000,18000000,1500000,8,'leased',1,0,0,0,'expensive','',45],
  ['education','cairo','مركز دروس وتدريب بمصر الجديدة','Training center, Heliopolis',1300000,1900000,380000,5,'leased',0,0,1,0,null,'',7],
  ['food','dakahlia','مخبز وحلويات بالمنصورة','Bakery & sweets, Mansoura',860000,2100000,330000,10,'owned',1,1,0,1,'fair','',12],
  ['services','giza','مكتب سياحة وسفر','Travel agency, 6th of October',520000,1100000,190000,6,'leased',0,0,0,0,null,'',1],
  ['health','alexandria','صيدلية في سيدي جابر','Pharmacy, Sidi Gaber',2800000,6400000,880000,12,'leased',0,0,0,0,'fair','',25]];
D.forEach(([slug, gov, ar, en, price, rev, profit, yrs, ten, dep, quick, inst, prop, rating, note, age], i) => {
  const lid = Number(run(`INSERT INTO listings(owner_id,category_id,governorate,title_ar,title_en,description_ar,description_en,asking_price_egp,annual_revenue_egp,annual_net_profit_egp,years_operating,employees_count,legal_form,deal_type,has_commercial_register,has_tax_card,premises_tenure,owner_dependent,quick_sale,installments,real_property_included,reason_for_sale,address,social_links,assets_description,price_rating,rating_note,is_demo,status,published_at,alerted_at)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,'llc','full_sale',1,1,?,?,?,?,?,?,?,?,?,?,?,1,'published',datetime('now',?),CURRENT_TIMESTAMP)`, owner, cat(slug), gov, `${ar} (بيانات تجريبية)`, `${en} (demo data)`, 'نشاط تجريبي قائم ويعمل بانتظام. هذه بيانات تجريبية للعرض فقط ولا تخص نشاطًا حقيقيًا.', 'A demo business that operates regularly. Demo data for presentation only; it does not describe a real business.',
    price, rev, profit, yrs, 4 + (i % 9), ten, dep, quick, inst, prop, 'بيانات تجريبية', `عنوان تجريبي رقم ${i + 1} (غير حقيقي)`, `https://example.com/demo-${i + 1}\nhttps://facebook.com/demo.nano.${i + 1}`, 'معدات وأثاث ومخزون تجريبي (غير حقيقي)', rating, note || null, `-${age} days`).lastInsertRowid);
  run('INSERT INTO listing_private(listing_id,business_name,contact_phone,notes) VALUES(?,?,?,?)', lid, `DEMO ${en}`, '01000000000', 'ملاحظات تجريبية.');
  store(lid, 'register', 'demo-commercial-register.pdf', 'application/pdf', 'pdf', pdf('DEMO Commercial Register')); store(lid, 'tax_card', 'demo-tax-card.pdf', 'application/pdf', 'pdf', pdf('DEMO Tax Card'));
  store(lid, 'financials', 'demo-financials-2025.pdf', 'application/pdf', 'pdf', pdf('DEMO Financial Statements 2025')); store(lid, 'photo', 'demo-photo-1.png', 'image/png', 'png', png(60 + i * 10, 80, 160)); store(lid, 'photo', 'demo-photo-2.png', 'image/png', 'png', png(120, 60 + i * 12, 150));
});
console.log(`Created ${D.length} DEMO listings with fake documents (all marked demo data).`);
