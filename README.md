# Nano (نانو) — Phase 1
Zero-dependency Node 22+ app (built-in `node:sqlite`). `cp .env.example .env && npm start` → http://localhost:3000
- `src/db.js` schema (users, categories, listings, listing_private, nda_requests, settings) + seeds
- `src/views.js` AR/EN pages · `public/css/style.css` brand tokens · footer editable at `/admin/settings` or `PUT /api/admin/settings` (header `x-admin-token`)
