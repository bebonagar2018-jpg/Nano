# Nano (نانو) — marketplace for buying & selling businesses in Egypt

Bilingual (Arabic RTL / English LTR), zero-dependency **Node 22+ / SQLite** app (uses the built-in `node:sqlite`).
Brand: `#1F1740 #7054D1 #B4A0F5 #F3EFFC #FFFFFF`, IBM Plex Sans Arabic (AR) / Roboto (EN). Footer: *Made by EfhamAI & Bahaa El Nagar* (editable in the admin panel).

## Features
| Phase | What you get |
|---|---|
| 1 | Project structure, SQLite schema, brand, sticky footer, home page |
| 2 | Register (seller = Egypt only + governorate, buyer = any country), email confirmation, login/logout, forgot/reset password, real email via Brevo/Resend |
| 3 | Blind listings, search & filters, listing details (blind vs revealed), NDA/access requests with approve/reject/revoke |
| 4 | **Admin panel**, **offers & messages** after NDA approval, production hardening, Render deployment |
| 5 | **BusinessesForSale-style browsing**: sidebar filters, sorting, badges, favorites, saved searches with email alerts, valuation tool, guides, new menus & footer |
| 6 | **Seller dossier** (documents + photos), mandatory **admin review** with emailed rejection reasons, **price rating** (bargain / fair / overpriced / underpriced), **purchase requests**, more transactional emails, demo-data seeding, judges admin account |

Roles: `seller` (Egypt only), `buyer` (any country), `admin` (super admin, created from `.env`).

## Requirements
Node.js **22.5 or newer** (`node -v`). No `npm install` needed (no dependencies).

## Run locally
```bash
cp .env.example .env      # edit if you want real emails / an admin account
npm start                 # http://localhost:3000  → redirects to /ar (or /en)
```
With `MAIL_PROVIDER=console` (default) no email is sent: the confirmation / reset **links are printed in the terminal**.

## Environment variables (`.env` locally, Environment tab on Render)
| Variable | Default | Notes |
|---|---|---|
| `PORT` | `3000` | Render injects it automatically |
| `NODE_ENV` | `development` | Set `production` on Render (enables production warnings, disables the legacy token page when `ADMIN_TOKEN` is empty) |
| `APP_URL` | `http://localhost:PORT` | Public URL used inside emails. Production: `https://<your-service>.onrender.com` |
| `COOKIE_SECURE` | `0` | `1` over HTTPS. Also implied when `APP_URL` starts with `https` (adds HSTS) |
| `TRUST_PROXY` | `0` | `1` behind Render/any proxy so rate limits use the real client IP |
| `DATA_DIR` | `./data` | Folder holding `nano.db`. **Render: `/var/data` (persistent disk)** |
| `MAIL_PROVIDER` | `console` | `console` \| `brevo` \| `resend` |
| `MAIL_FROM` | – | `Nano <no-reply@your-domain>` — required for brevo/resend, must be a verified sender/domain |
| `BREVO_API_KEY` / `RESEND_API_KEY` | – | Required for the matching provider |
| `SUPERADMIN_EMAIL` / `SUPERADMIN_PASSWORD` | – | Created at startup (password **12+ chars**). If the email already exists as a normal account it is **promoted to admin** and its password is set to this value |
| `JUDGE_EMAIL` / `JUDGE_PASSWORD` | – | Optional **second admin** account (e.g. for contest judges), created/promoted at startup. Password 12+ chars. Use a dedicated mailbox, never your personal one |
| `ADMIN_TOKEN` | – | Optional, only for the legacy `/admin/settings` page. The admin panel does not need it |

The server **refuses to start** on an invalid config (unknown `MAIL_PROVIDER`, missing API key / `MAIL_FROM`, bad `PORT`) and prints what to fix.

## Admin panel — `/ar/admin` · `/en/admin`
Log in with the super-admin account (e.g. `bebonagar2018@gmail.com` + `SUPERADMIN_PASSWORD`). The “Admin panel” link appears in the header.
- **Overview:** counters, footer text, *“require admin approval before listings go live”* switch, last admin actions (audit log).
- **Listings:** filter/search; **approve & publish**, **pause/hide**, **reject** (with reason shown to the seller; goes back to draft), **delete** (permanent, cascades to requests/offers/messages).
- **NDA requests:** monitor all requests, open the deal room, revoke access.
- **Offers:** monitor all offers and their status.
- **Users:** search; **suspend / activate** (suspending signs the user out everywhere and hides their listings). Admins cannot be suspended.
When approval mode is ON, a seller’s “Publish” sends the listing to *Pending approval* instead of going live.

## Offers & messages (deal room) — `/ar/deals/:requestId`
Available **only** after the seller (or admin) approved that buyer’s NDA request.
- Buyer: submit an offer (amount, terms, message) — one open offer at a time, can withdraw; send messages.
- Seller: **accept / reject / counter** (note and optional counter amount), send messages.
- Admin: read-only. Everyone else (unapproved buyers, other sellers, anonymous) gets 404 / login redirect.
- If approval is revoked, the buyer immediately loses access; the seller and admin keep the history.

## Quick manual test (≈5 minutes)
1. `npm start`, set `SUPERADMIN_*` in `.env` first if you want the panel.
2. Seller (private window 1): `/ar/register` → role Seller, governorate, **Country shows مصر locked** → open the confirmation link from the terminal → log in → **إعلاناتي ← إعلان جديد** → **نشر**.
3. Anonymous (window 2): `/ar/listings` — no name/phone/exact numbers.
4. Buyer (window 3): register (any country) → open the listing → accept the NDA → send request.
5. Seller: **الطلبات ← موافقة**. Buyer refreshes → sees the full details and **العروض والرسائل**.
6. Buyer sends an offer; seller counters; buyer re-offers; seller accepts; exchange messages.
7. Admin: `/ar/admin` → try suspend, pause, reject, approval mode.

## Project layout
```
server.js            HTTP server, routing, security headers, graceful shutdown
src/config.js        env validation (fail fast)
src/db.js            SQLite schema + versioned, idempotent migrations (user_version 1→6)
src/auth.js          register/login/verify/reset, sessions, CSRF, super-admin seeding
src/mail.js          console / Brevo (API) / Resend (API) emails, AR/EN templates
src/geo.js           27 governorates + world countries (AR/EN)
src/listings.js      feed, filters, details, seller dashboard/form, NDA requests
src/deals.js         offers + messages (post-NDA)
src/files.js         seller dossier: upload/validate/serve documents & photos (private, access-controlled)
src/purchases.js     purchase requests (+ emails to admins and buyer)
src/notify.js        helper to email users / all admins
src/valuation.js     valuation multiples + suggested price rating
scripts/seed-demo.js demo listings with fake documents (npm run seed:demo)
src/browse.js        results page, filters, favorites, saved searches + alerts, valuation tool, guides
src/icons.js         sector icons used as blind-safe thumbnails
src/admin.js         admin panel
src/views.js         layout, home, header/footer
public/              css, js (register.js, app.js), logo
render.yaml          optional Render blueprint
```
Database safety: migrations run in a transaction, check columns before `ALTER TABLE`, use `CREATE TABLE IF NOT EXISTS`, never overwrite existing settings, and are safe to re-run. WAL mode + `busy_timeout` are enabled.

## Deploy on Render
1. Push the project to GitHub (never commit `.env` or `data/`; both are in `.gitignore`).
2. Render → **New → Web Service** → connect the repo. Runtime **Node**, Build command `npm install`, Start command `npm start`. Health check path: `/api/health`.
3. **Persistent disk (required to keep data):** add a Disk, mount path `/var/data` (needs a paid instance). Without a disk the SQLite file is erased on every deploy/restart.
4. Environment variables: `NODE_VERSION=22`, `NODE_ENV=production`, `COOKIE_SECURE=1`, `TRUST_PROXY=1`, `DATA_DIR=/var/data`, `APP_URL=https://<service>.onrender.com`, `MAIL_PROVIDER`, `MAIL_FROM`, the API key, `SUPERADMIN_EMAIL`, `SUPERADMIN_PASSWORD`.
5. Deploy, then open `/api/health` (`{"ok":true,"db":true}`) and log in to `/ar/admin`.
   Or use the included `render.yaml` as a Blueprint.

### Email providers
- **Brevo:** create an API key, add and verify a sender (or domain) → `MAIL_PROVIDER=brevo`, `BREVO_API_KEY`, `MAIL_FROM=Nano <verified@your-domain>`.
- **Resend:** create an API key and verify your domain (without one, Resend only delivers to your own account email) → `MAIL_PROVIDER=resend`, `RESEND_API_KEY`, `MAIL_FROM=Nano <no-reply@your-domain>`.
- Set SPF/DKIM for your domain so mail reaches the inbox, not spam.

## Security notes
scrypt password hashing · HttpOnly + SameSite cookies (+Secure/HSTS on HTTPS) · CSRF token on every POST · login/register/reset rate limiting · generic responses on forgot-password · blind-listing enforcement on the server (public pages only use a teaser shape; name/phone/emails/links rejected in public fields) · all output HTML-escaped · CSP without inline scripts.

## Phase 5 — browsing like BusinessesForSale
**Results page** `/ar/listings` · `/en/listings` (public)
- Sidebar filters: keyword, sector, governorate, **price / revenue / net profit min–max**, *disclosed only*, leased / owned premises, includes real property, **quick sale**, **owner installments**, owner-managed vs runs-without-owner, **listing age** (3/14/30/90 days). Toggle filters show live counts.
- Sorting: newest, price, revenue, net profit (empty values always last). 12 / 24 / 48 per page. "Showing 1–12 of N".
- Cards: sector icon thumbnail, **New** and **Price reduced** badges, feature chips, price/revenue/profit **ranges**, Save (★) button.
- Min/max use the same bands that are displayed (a filter can never reveal a number more precisely than the page does). Old `?price=` links still work.
- Net profit is now shown publicly **as a range** (like revenue and price). Exact figures stay private.

**Buyers**: ☆ Save listings → `/saved`; **email alerts** for any search (button on the results page) → `/alerts` (max 10). An alert email is sent **once per listing**, when it is published (by the seller, or approved by the admin).
**Everyone**: `/valuation` indicative price range (multiples adapted from published small-business deal averages and Egypt's interest rates — not an appraisal), `/guides` (how it works, buyer safety, seller safety, prepare your documents).
**Menus**: Buy · Sell · Valuation · Guides dropdowns (role-aware), footer columns; the mandatory footer line is unchanged and still editable from the admin panel. Home page has a quick search and sector tiles.
**Sellers** get three new checkboxes (quick sale, installments, includes real property); lowering the price sets the *Price reduced* badge for 30 days.

Migration v5 is additive and idempotent (new columns, `favorites`, `saved_searches`; old published listings get `published_at` and are *not* re-alerted). Back up `nano.db` before the first deploy anyway.

## Phase 6 — dossier, review, rating, purchase requests
**Seller** (`/ar/seller/listings`): create a listing, then open **Files** (`…/files`) and complete the checklist before **Submit for review**:
commercial register · tax card · financial records (≤5) · photos (≤6) · detailed address (map link optional) · social-media accounts · assets included · asking price · sale type (full / partial stake). The *Submit* button stays disabled until everything is present. A seller can **never publish directly**: submitting moves the listing to *Pending approval*.
Files: PDF/JPG/PNG/WEBP, 5 MB each, type verified by content (not by name), stored in `DATA_DIR/uploads`, served only to the owner, admins and buyers whose NDA request was **approved**. Anonymous visitors never see documents, address or social links (blind listing preserved).

**Admin** (`/ar/admin/listings`): each listing has a **Review** page with the full dossier (private data, documents, photos), a completeness check and a **suggested price rating** computed from price ÷ net profit versus the fair band for the sector.
- **Approve & publish** (sets the public rating + note, emails the seller) · **Reject** (written reason **required**, emailed to the seller and shown in their dashboard) · pause · delete (also deletes the files) · mark/unmark *demo data*.
- Rating shown publicly on cards and the details page and filterable: *Bargain · Fair price · Overpriced · Selling below its value*.
- **Purchase requests** tab: every request with buyer details; set status (new / in progress / completed / cancelled) + a note the buyer can see.

**Buyer**: **Request to buy** button on every published listing (optional offered price, phone, message; acknowledgement that there is no online payment). The request is stored, **both admins and the buyer get an email**, and it appears under *Purchase requests* for the buyer, the seller (no buyer contact details) and the admins. Existing features stay: save ♥, alerts, NDA access requests, offers & messages.

**Emails sent**: account confirmation · password reset · listing submitted (admins) · listing approved / rejected with reasons (seller) · purchase request (admins + buyer) · saved-search alert.

**Demo data** (required by the contest rules): `npm run seed:demo` (or `node scripts/seed-demo.js --reset`) creates 12 listings flagged **Demo data**, with fake business names and clearly fake PDF/PNG documents. Never upload real documents or data while the contest version is online.

**Judges account**: set `JUDGE_EMAIL` and `JUDGE_PASSWORD` (a dedicated mailbox) so the committee gets its own admin login; keep `SUPERADMIN_*` for yourself.

**Render**: uploaded files live in `DATA_DIR/uploads`, so the **persistent disk is mandatory** (same disk as `nano.db`). Back up both the database and the `uploads` folder.

## Known limits / next steps
Single instance only (SQLite + in-memory rate limits) · uploaded files are not virus-scanned and photos are shown only to approved buyers/owner/admin (the public sees sector icons) · editing a published listing does not send it back to review · no email notifications for offers/messages · NDA is a simple electronic acknowledgement, not a lawyer-reviewed contract · seller edits after approval are not re-reviewed · SMTP not implemented (Brevo/Resend use their HTTP APIs).
