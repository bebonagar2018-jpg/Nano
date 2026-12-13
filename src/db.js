'use strict';
const { DatabaseSync } = require('node:sqlite');
const fs = require('fs'), path = require('path');

const SCHEMA = `
CREATE TABLE users(
  id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, full_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'buyer' CHECK(role IN ('buyer','seller','admin')),
  preferred_lang TEXT NOT NULL DEFAULT 'ar' CHECK(preferred_lang IN ('ar','en')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE categories(id INTEGER PRIMARY KEY, slug TEXT NOT NULL UNIQUE, name_ar TEXT NOT NULL, name_en TEXT NOT NULL);
CREATE TABLE listings(
  id INTEGER PRIMARY KEY,
  owner_id INTEGER NOT NULL REFERENCES users(id), category_id INTEGER NOT NULL REFERENCES categories(id),
  governorate TEXT NOT NULL,
  title_ar TEXT NOT NULL, title_en TEXT, description_ar TEXT, description_en TEXT,
  asking_price_egp INTEGER NOT NULL, annual_revenue_egp INTEGER, annual_net_profit_egp INTEGER,
  years_operating INTEGER, employees_count INTEGER,
  legal_form TEXT CHECK(legal_form IN ('sole_proprietorship','llc','one_person_company','joint_stock','unregistered')),
  deal_type TEXT NOT NULL DEFAULT 'full_sale' CHECK(deal_type IN ('full_sale','partner_stake','asset_sale','dormant_company')),
  has_commercial_register INTEGER NOT NULL DEFAULT 0, has_tax_card INTEGER NOT NULL DEFAULT 0,
  premises_tenure TEXT CHECK(premises_tenure IN ('owned','leased','none')),
  owner_dependent INTEGER, reason_for_sale TEXT,
  verification_level INTEGER NOT NULL DEFAULT 0 CHECK(verification_level BETWEEN 0 AND 3),
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','pending_review','published','sold','archived')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE listing_private(listing_id INTEGER PRIMARY KEY REFERENCES listings(id) ON DELETE CASCADE,
  business_name TEXT NOT NULL, contact_phone TEXT, notes TEXT);
CREATE TABLE nda_requests(
  id INTEGER PRIMARY KEY, listing_id INTEGER NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  buyer_id INTEGER NOT NULL REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
  nda_accepted_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(listing_id, buyer_id));
CREATE TABLE settings(key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX idx_listings_filter ON listings(status, category_id, governorate, asking_price_egp);
`;

const CATEGORIES = [
  ['food', 'مطاعم وكافيهات', 'Restaurants & cafés'], ['retail', 'تجزئة ومحلات', 'Retail & shops'],
  ['services', 'خدمات', 'Services'], ['manufacturing', 'تصنيع ومصانع', 'Manufacturing'],
  ['trading', 'تجارة وتوزيع', 'Trading & distribution'], ['health', 'صحة وعيادات', 'Health & clinics'],
  ['education', 'تعليم وتدريب', 'Education & training'], ['digital', 'تطبيقات ومواقع', 'Apps & websites'],
  ['dormant', 'شركات خاملة بسجل تجاري', 'Dormant companies with registers']];

const DEFAULT_SETTINGS = { footer_text: 'Made by EfhamAI & Bahaa El Nagar', listing_approval: '0' };

function openDb(file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA synchronous=NORMAL;');
  if (db.prepare('PRAGMA user_version').get().user_version < 1) {
    db.exec('BEGIN');
    try {
      db.exec(SCHEMA);
      const c = db.prepare('INSERT INTO categories(slug,name_ar,name_en) VALUES(?,?,?)');
      CATEGORIES.forEach((r) => c.run(...r));
      db.exec('PRAGMA user_version=1; COMMIT');
    } catch (e) { db.exec('ROLLBACK'); throw e; }
  }
  if (db.prepare('PRAGMA user_version').get().user_version < 2) {
    db.exec(`BEGIN;
ALTER TABLE users ADD COLUMN country TEXT;
ALTER TABLE users ADD COLUMN governorate TEXT;
ALTER TABLE users ADD COLUMN email_verified_at TEXT;
CREATE TABLE sessions(token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL);
CREATE TABLE email_tokens(token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK(kind IN ('verify','reset')), expires_at INTEGER NOT NULL, used_at INTEGER);
CREATE INDEX idx_sessions_user ON sessions(user_id);
PRAGMA user_version=2; COMMIT;`);
  }
  if (db.prepare('PRAGMA user_version').get().user_version < 3) {
    db.exec(`BEGIN;
ALTER TABLE nda_requests ADD COLUMN message TEXT;
ALTER TABLE nda_requests ADD COLUMN decided_at TEXT;
ALTER TABLE nda_requests ADD COLUMN decided_by INTEGER REFERENCES users(id);
CREATE INDEX idx_nda_buyer ON nda_requests(buyer_id);
CREATE INDEX idx_listings_owner ON listings(owner_id);
PRAGMA user_version=3; COMMIT;`);
  }
  if (db.prepare('PRAGMA user_version').get().user_version < 4) {
    const addCol = (t, c, def) => { if (!db.prepare(`PRAGMA table_info(${t})`).all().some((r) => r.name === c)) db.exec(`ALTER TABLE ${t} ADD COLUMN ${c} ${def}`); };
    db.exec('BEGIN');
    try {
      addCol('users', 'status', "TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','suspended'))");
      addCol('listings', 'moderation_note', 'TEXT');
      db.exec(`
CREATE TABLE IF NOT EXISTS offers(id INTEGER PRIMARY KEY,
  request_id INTEGER NOT NULL REFERENCES nda_requests(id) ON DELETE CASCADE, listing_id INTEGER NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  buyer_id INTEGER NOT NULL REFERENCES users(id), amount_egp INTEGER NOT NULL CHECK(amount_egp>0), terms TEXT, message TEXT,
  status TEXT NOT NULL DEFAULT 'submitted' CHECK(status IN ('submitted','accepted','rejected','countered','withdrawn')),
  seller_note TEXT, counter_amount_egp INTEGER, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY, request_id INTEGER NOT NULL REFERENCES nda_requests(id) ON DELETE CASCADE,
  sender_id INTEGER NOT NULL REFERENCES users(id), body TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS audit_log(id INTEGER PRIMARY KEY, admin_id INTEGER NOT NULL REFERENCES users(id), action TEXT NOT NULL,
  target_type TEXT NOT NULL, target_id INTEGER NOT NULL, detail TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS idx_offers_request ON offers(request_id);
CREATE INDEX IF NOT EXISTS idx_messages_request ON messages(request_id);
PRAGMA user_version=4;`);
      db.exec('COMMIT');
    } catch (e) { db.exec('ROLLBACK'); throw e; }
  }
  if (db.prepare('PRAGMA user_version').get().user_version < 5) {
    const addCol = (t, c, def) => { if (!db.prepare(`PRAGMA table_info(${t})`).all().some((r) => r.name === c)) db.exec(`ALTER TABLE ${t} ADD COLUMN ${c} ${def}`); };
    db.exec('BEGIN');
    try {
      addCol('listings', 'published_at', 'TEXT'); addCol('listings', 'previous_price_egp', 'INTEGER'); addCol('listings', 'price_changed_at', 'TEXT');
      addCol('listings', 'alerted_at', 'TEXT'); addCol('listings', 'quick_sale', 'INTEGER NOT NULL DEFAULT 0'); addCol('listings', 'installments', 'INTEGER NOT NULL DEFAULT 0'); addCol('listings', 'real_property_included', 'INTEGER NOT NULL DEFAULT 0');
      db.exec(`UPDATE listings SET published_at=COALESCE(updated_at,created_at) WHERE status='published' AND published_at IS NULL;
UPDATE listings SET alerted_at=published_at WHERE published_at IS NOT NULL AND alerted_at IS NULL;
CREATE TABLE IF NOT EXISTS favorites(user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, listing_id INTEGER NOT NULL REFERENCES listings(id) ON DELETE CASCADE, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(user_id,listing_id));
CREATE TABLE IF NOT EXISTS saved_searches(id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, query TEXT NOT NULL, lang TEXT NOT NULL DEFAULT 'ar', last_notified_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS idx_saved_user ON saved_searches(user_id);
CREATE INDEX IF NOT EXISTS idx_listings_pub ON listings(status, published_at);
PRAGMA user_version=5;`);
      db.exec('COMMIT');
    } catch (e) { db.exec('ROLLBACK'); throw e; }
  }
  if (db.prepare('PRAGMA user_version').get().user_version < 6) {
    const addCol = (t, c, def) => { if (!db.prepare(`PRAGMA table_info(${t})`).all().some((r) => r.name === c)) db.exec(`ALTER TABLE ${t} ADD COLUMN ${c} ${def}`); };
    db.exec('BEGIN');
    try {
      addCol('listings', 'address', 'TEXT'); addCol('listings', 'map_url', 'TEXT'); addCol('listings', 'social_links', 'TEXT'); addCol('listings', 'assets_description', 'TEXT');
      addCol('listings', 'price_rating', "TEXT CHECK(price_rating IN ('expensive','bargain','underpriced','fair'))"); addCol('listings', 'rating_note', 'TEXT'); addCol('listings', 'is_demo', 'INTEGER NOT NULL DEFAULT 0');
      db.exec(`
CREATE TABLE IF NOT EXISTS listing_files(id INTEGER PRIMARY KEY, listing_id INTEGER NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK(kind IN ('register','tax_card','financials','photo')), original_name TEXT NOT NULL, stored_name TEXT NOT NULL UNIQUE, mime TEXT NOT NULL, size INTEGER NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS purchase_requests(id INTEGER PRIMARY KEY, listing_id INTEGER NOT NULL REFERENCES listings(id) ON DELETE CASCADE, buyer_id INTEGER NOT NULL REFERENCES users(id),
  offered_price_egp INTEGER, message TEXT, phone TEXT, status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','in_progress','completed','cancelled')), admin_note TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(listing_id, buyer_id));
CREATE INDEX IF NOT EXISTS idx_files_listing ON listing_files(listing_id);
CREATE INDEX IF NOT EXISTS idx_purchase_buyer ON purchase_requests(buyer_id);
PRAGMA user_version=6;`);
      db.exec('COMMIT');
    } catch (e) { db.exec('ROLLBACK'); throw e; }
  }
  const s = db.prepare('INSERT OR IGNORE INTO settings(key,value) VALUES(?,?)');
  Object.entries(DEFAULT_SETTINGS).forEach(([k, v]) => s.run(k, v));
  return db;
}
const getSetting = (db, k) => db.prepare('SELECT value FROM settings WHERE key=?').get(k)?.value ?? DEFAULT_SETTINGS[k] ?? '';
const setSetting = (db, k, v) => db.prepare(
  "INSERT INTO settings(key,value,updated_at) VALUES(?,?,CURRENT_TIMESTAMP) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=CURRENT_TIMESTAMP").run(k, v);

module.exports = { openDb, getSetting, setSetting };
