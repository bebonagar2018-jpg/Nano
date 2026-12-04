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

const DEFAULT_SETTINGS = { footer_text: 'Made by EfhamAI & Bahaa El Nagar' };

function openDb(file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;');
  if (db.prepare('PRAGMA user_version').get().user_version < 1) {
    db.exec('BEGIN');
    try {
      db.exec(SCHEMA);
      const c = db.prepare('INSERT INTO categories(slug,name_ar,name_en) VALUES(?,?,?)');
      CATEGORIES.forEach((r) => c.run(...r));
      db.exec('PRAGMA user_version=1; COMMIT');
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
