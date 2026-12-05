# Backend migration — DIY (Postgres + Drizzle + Better Auth)

**Decision (2026-12-05):** build the backend ourselves, no Supabase. Full migration off the
Google Sheet — the catalog, orders, and gift cards become first-class Postgres data owned
entirely through the admin dashboard. Redis is deleted during the migration (see §7).

Stack: **Postgres on the Hostinger VPS · Drizzle ORM · Better Auth** (email/password + Google,
Apple optional later).

---

## 1. Current state (verified this session)

- Next.js 16.4.0, App Router, Turbopack, `cacheComponents: true`, `output: 'standalone'`.
- **Catalog = Google Sheet** (no DB). `Perfumes` (1,099 rows) / `Perfume Oils` (368 rows) /
  `CDS - AI` (curated sets). Read via `src/lib/sheets.ts` (service account), mapped in
  `mappers.ts`, cached in `catalog.ts` (`use cache` + `cacheTag('catalog')` + `cacheLife 300s`),
  with a snapshot fallback (`snapshot.ts` → Redis + local file).
- **Admin dashboard** (`/admin`, just built): shared `ADMIN_PASSWORD` + signed cookie; reads/writes
  the raw sheet (`admin-sheet.ts`) and `revalidateTag('catalog')`. Products section only.
- **Cart** = localStorage (`cart.tsx`, key `ndiidii-cart-v2`). No user accounts.
- **Pricing** = server-side (`quote.ts` pure, `pricing.ts` server, `store.config.ts`). Paystack redirect.
- **Orders + gift cards** = Upstash/Vercel KV Redis (`orders.ts`, `giftcard.ts`) — **still on Vercel**,
  which is a live problem to fix (app is on Hostinger VPS).
- **Deploy** = Hostinger VPS via `output: 'standalone'` + `scripts/deploy-cpanel.mjs`.
- Enrichment pipeline = ~10 scripts under `scripts/` that write back to the sheet.

---

## 2. Target architecture

- **Postgres** (self-hosted on the Hostinger VPS) is the single source of truth for products,
  orders, gift cards, and users.
- **Drizzle** as the ORM/schema/migration layer.
- **Better Auth** for accounts (email/password + Google OAuth). Session data in Postgres.
- **Admin dashboard** becomes a full admin: products, orders, users, gift cards — all CRUD against
  Postgres (no sheet). The products admin I built gets re-pointed at Drizzle.
- **Cart** becomes server-side, tied to a user (guest carts merge on login — see §6.6).
- **Redis deleted** — gift cards, order ledger, and the catalog snapshot all move to Postgres.
- **Email provider** (Resend or Postmark) for verification/reset + gift-card delivery (the gift-card
  email gap is finally closed here).

---

## 3. Data model (outline — refine during schema work)

Better Auth brings its own tables (`user`, `session`, `account`, `verification`) via its Drizzle adapter.

- `users` — id, email, name, role (`admin` | `staff` | `customer`), timestamps. (Better Auth `user` table + our columns.)
- `perfumes` — id, slug (unique), name, brand, gender, tier (1|2|3|null), bottle_price, stock,
  image_url, scent_profile, inspired_by, top_notes, heart_notes, base_notes, season, occasion,
  description, extra (jsonb), timestamps.
- `oils` — id, slug, name, brand, gender, category (designer|niche), stock, timestamps. **No image column** (copyright rule).
- `curated_sets` / `curated_slots` — collection, slug, slot order, perfume_id, profile copy.
- `orders` — id, ref, user_id, status, subtotal, vat, shipping, gift_card_credit, grand_total, timestamps.
- `order_items` — id, order_id, kind (set|bottle|discovery|giftcard), slugs/tier/oil_type/format, qty, unit_price.
- `gift_cards` — code, balance, created/used timestamps (atomic balance via row lock, not Redis `DECRBY`).

Keep price tables (`TIER_BOX_PRICE_NGN`, `OIL_SET_PRICE_NGN`, etc.) in `store.config.ts` — they are
business rules, not data. Only per-product prices live in the DB.

---

## 4. Auth plan

- **Better Auth** with email/password + Google. Postgres via the Drizzle adapter.
- **Google**: free OAuth client in Google Cloud (already have a project for the sheet service account).
  Authorized redirect → Better Auth's `/api/auth/callback/google`.
- **Apple**: deferred. Needs a $99/yr Apple Developer membership + a private key; optional for a
  web-only app. Revisit only if customers ask for it.
- **Account linking**: Better Auth merges a Google login with an existing email/password account on the
  same email — standard, no custom code.
- **Admin auth**: replace the shared-password cookie with role checks on the Better Auth session
  (`user.role`). Keep the `/admin` route group and `instant = false` on the dashboard layout — the
  session read at layout top-level still needs it under `cacheComponents: true`.
- **Email provider is a prerequisite** for verification + password reset. Wire Resend/Postmark before
  turning on reset, not after.

---

## 5. Migration phases (each independently shippable)

0. **Provision Postgres on the VPS** + Drizzle setup + `.env` wiring (connection string, migrations).
1. **Schema + Drizzle migrations** (§3).
2. **Auth** — Better Auth tables + register/login/logout + Google. Defer reset/verification until email is wired.
3. **Catalog into Postgres** — seed/import script (sheet → DB, reusing `mappers.ts`), rewrite the read
   path (`catalog.ts`) to query Drizzle, keep the same `use cache`/`cacheTag`/`cacheLife` + `revalidateTag`
   contract so static PDPs and freshness behave identically. Re-point the admin products write path at Drizzle.
4. **Retire the enrichment scripts** — once data is edited in the dashboard, the sheet-writing scripts
   (`write-*.mjs`, `merge-into-sheet.mjs`, etc.) and `apps-script/sync-on-edit.gs` become obsolete.
5. **Gift cards + orders off Redis → Postgres**, then **delete Redis** (closes the "Redis on Vercel" gap).
6. **Server-side cart + order history** — orders get `user_id`; cart moves off localStorage.
7. **Email provider** — verification/reset + gift-card delivery.

---

## 6. File-by-file impact

| File | Fate |
|---|---|
| `src/lib/sheets.ts` | becomes seed/import only, then removed |
| `src/lib/mappers.ts` | reused by the seed/import script |
| `src/lib/catalog.ts` | reads Drizzle instead of the sheet; same cache/revalidate shape |
| `src/lib/snapshot.ts` | removed (Postgres is the store; keep a DB-down error path) |
| `src/lib/admin-sheet.ts` | replaced by Drizzle-backed writes (e.g. `admin-db.ts`) |
| `src/app/api/admin/catalog|products` | repoint at Drizzle; keep auth + `revalidateTag` |
| `src/app/api/revalidate/route.ts` | keep (revalidateTag on admin writes); the Apps Script caller is gone |
| `src/lib/cart.tsx` | server-side cart (or guest localStorage + merge-on-login) |
| `src/lib/giftcard.ts`, `src/lib/orders.ts` | Redis → Postgres |
| `scripts/*.mjs` (enrichment) | retired |
| `apps-script/sync-on-edit.gs` | deleted |
| `data/catalog-snapshot.json` | removed from the data path |

---

## 7. Redis — deleted, not re-homed

Redis currently holds gift-card balances, the pending-order ledger, and the catalog snapshot. All three
move to Postgres in this migration, so "Redis is still on Vercel" is fixed by **removing Redis**, which
also removes the lingering Vercel dependency. If a cache/session layer is wanted later, run Valkey/Redis
on the VPS itself ($0). Do not keep it on Vercel.

---

## 8. Risks & gotchas

- **Freshness contract must not regress.** The sheet path uses `use cache` + `revalidateTag('catalog')`
  (`{ expire: 0 }`) + `generateStaticParams` + `dynamicParams: true`. Postgres must keep that shape:
  DB read inside `use cache`, `revalidateTag` on every admin write, static PDPs from `generateStaticParams`.
- **Pricing stays server-side.** Never reintroduce a client-supplied amount. `pricing.ts` re-reads from the DB.
- **`instant = false` on `admin/(dashboard)/layout.tsx`** stays — the session read at layout top-level
  throws "runtime data during prerendering" without it.
- **Migration is a one-way door for the sheet.** Once the dashboard writes to Postgres, the sheet becomes a
  stale copy. Decide the cutover point and stop writing to the sheet on the same commit that flips the read path.
- **No oil images.** Keep the copyright rule when building the `oils` table and the admin form.
- **Self-hosted Postgres = ops you now own**: backups (pg_dump + offsite), updates, and hardening on the VPS.
  If that's unwanted, managed Postgres (Neon/Railway ~$15–20/mo) is the offload-but-not-lock-in middle path.

---

## 9. Open questions (resolve before/at phase 1)

1. Postgres on the Hostinger VPS (self-hosted) or managed (Neon/Railway)?
2. Email provider: Resend or Postmark (or a plain SMTP relay)?
3. Do we need order history / account pages in the storefront for customers, or is accounts-for-admin enough at first?
4. Keep guest checkout (no account) alongside accounts? (Almost certainly yes — don't force signup at checkout.)
5. Cutover strategy: big-bang switch of the read path, or dual-write sheet+DB for a transition window?
