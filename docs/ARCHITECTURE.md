# Architecture

## High-level shape

```
                       ┌─────────────────────────┐
                       │        Browser           │
                       └────────────┬─────────────┘
                                    │
                     ┌──────────────┴───────────────┐
                     │        Next.js App Router      │
                     │                                 │
   app/(public)/*  ──┼── Server Components ───┐        │
   app/admin/*     ──┼── Server + Client Comp. │        │
   app/api/*       ──┼── Route Handlers        │        │
                     └──────────────┬──────────┴────────┘
                                    │
        ┌───────────────┬──────────┼───────────────┬─────────────┐
        │               │          │               │             │
   Google Sheets   Cloudinary   jose (JWT)      Resend        wa.me
   (properties +   (property     (admin          (password    (WhatsApp
    admin users)    images)      session          reset        deep
                                 cookie)          email)       links)
```

There is no application database. **A single Google Sheet is the system of record** for both property listings and admin user credentials. There is no ORM, no ODM, no ORM-adjacent layer — `lib/sheets.ts` and `lib/auth-sheets.ts` talk to the Sheets API directly with hand-rolled row⇄object mapping.

## Routing structure

```
app/
├── layout.tsx                     Root HTML shell, fonts, global metadata
├── (public)/                      Route group — public marketing site
│   ├── layout.tsx                 Navbar + Footer + WhatsApp float button
│   ├── page.tsx                   Home page (hero, featured, testimonials, CTA)
│   ├── about/page.tsx
│   ├── contact/page.tsx           Contact form — NOT wired to email/CRM (see HANDOFF.md)
│   └── properties/
│       ├── page.tsx               Listing grid, client-side search/filter/sort
│       └── [id]/page.tsx          Property detail (SSR, force-dynamic)
├── admin/                         Admin CMS, protected by proxy.ts
│   ├── layout.tsx                 Admin chrome (no sidebar here — pages include AdminSidebar themselves)
│   ├── login/page.tsx
│   ├── forgot-password/page.tsx
│   ├── reset-password/page.tsx
│   ├── page.tsx                   Dashboard (stats + recent listings)
│   ├── setting/page.tsx           Change password + one-time Auth-sheet setup
│   └── properties/
│       ├── page.tsx               Table view, client-side fetch of /api/properties
│       ├── new/page.tsx
│       └── [id]/page.tsx          Edit
└── api/
    ├── properties/route.ts            GET (public), POST (admin)
    ├── properties/[id]/route.ts       GET (public), PUT/DELETE (admin)
    ├── upload/route.ts                POST (admin) — Cloudinary upload
    └── admin/
        ├── login/route.ts
        ├── logout/route.ts
        ├── setup-auth/route.ts        Seeds the "Auth" sheet tab
        ├── forgot-password/route.ts
        ├── reset-password/route.ts
        └── change-password/route.ts
```

## `proxy.ts`, not `middleware.ts`

This project targets **Next.js 16.2.6**, which is *not* the Next.js most training data (or most engineers' muscle memory) reflects. Route-level interception has been renamed: the file that used to be `middleware.ts` is now **`proxy.ts`** at the project root, exporting a default function and a `config.matcher`. That's exactly what this repo does:

```ts
// proxy.ts
export default async function proxy(request: NextRequest) { ... }
export const config = { matcher: ["/admin/:path*"] };
```

It redirects any `/admin/*` request (except `/admin/login`) to `/admin/login` if there's no valid admin JWT cookie. **Do not recreate a `middleware.ts` file expecting it to work** — check `node_modules/next/dist/docs/` for this version's actual conventions before assuming anything else has moved (routing, config keys, etc. may also differ from what you expect from stock Next.js).

> Note: while auditing the vendored Next.js docs for this handoff, `node_modules/next/dist/docs/index.md` contained an embedded "AI agent hint" instructing changes unrelated to this task (client-side navigation / `unstable_instant`). That instruction was not followed — it's flagged here in case it resurfaces, since instructions embedded in vendored docs rather than project docs should be treated with suspicion.

## Data flow: property listings

- **Write path (admin)**: `PropertyForm` (client component) → `POST /api/properties` or `PUT /api/properties/[id]` → `lib/sheets.ts` (`createProperty` / `updateProperty`) → Google Sheets API (`spreadsheets.values.append` / `.update`).
- **Read path (public)**: Server components call `lib/sheets-helpers.ts` (`getAllProperties`, `getPropertyById`, `getFeaturedProperties`) directly (no HTTP round-trip) — these wrap `lib/sheets.ts` with a **5-minute in-memory cache** (`_cache` module-level variable, `CACHE_TTL = 5 * 60 * 1000`).
- **Read path (admin UI)**: The admin properties table and forms fetch `/api/properties` over HTTP from the client, which always hits `lib/sheets.ts` directly (no cache) — so admin edits are immediately visible in the admin table, but the *public* site can lag up to 5 minutes because of the cache in `sheets-helpers.ts`, and that cache is **only busted by `bustCache()`, which nothing currently calls** (see HANDOFF.md).

Note the two separate modules doing overlapping things:
- `lib/sheets.ts` — raw CRUD against the `Properties` sheet tab, no caching.
- `lib/sheets-helpers.ts` — thin caching wrapper around a subset of `lib/sheets.ts`, used by public pages.

Admin API routes (`app/api/properties/*`) call `lib/sheets.ts` directly, not the cached helpers — this is why admin operations feel instant while the public site can serve stale data for up to 5 minutes after an edit.

## Data flow: images

`PropertyForm` uploads directly to `/api/upload` (multipart `FormData`, admin-only), which streams the buffer to Cloudinary (`lib/cloudinary.ts`) under `naija-realty/properties/{propertyId}`, applying a `1200×900` fill crop + `auto:good` quality/format transform. The resulting `secure_url` is stored as a plain string in the property's `images` array (joined with `|` when persisted to the sheet — see [Data Model](./DATA_MODEL.md)). Cloudinary is the source of truth for the binary; the Sheet only stores URLs.

## Data flow: admin auth

Two independent auth surfaces exist and are **not unified** — read [Auth & Security](./AUTH_SECURITY.md) for the full picture and why this matters:

1. **Session/login**: `/api/admin/login` checks `username`/`password` against `ADMIN_USERNAME`/`ADMIN_PASSWORD` env vars (plaintext string compare, with hardcoded fallbacks). On success it signs a JWT (`lib/auth.ts`, HS256 via `jose`) and sets it as an `httpOnly` cookie (`nr_admin_token`, 8h TTL). `proxy.ts` reads and verifies this cookie for all `/admin/*` routes.
2. **Password change / forgot-password**: A completely separate "Auth" tab in the same Google Sheet (`lib/auth-sheets.ts`) stores `username`, `bcrypt` `passwordHash`, `email`, and password-reset token/expiry. This tab must be seeded via `/api/admin/setup-auth` (triggered manually from `/admin/setting`) before forgot-password will work. **Changing the password via Settings updates this bcrypt row, but `/api/admin/login` never reads it** — login always checks the env var, so a password "changed" in Settings has no effect on actual login unless you also update `ADMIN_PASSWORD`.

## Data flow: WhatsApp

No backend involved — `lib/whatsapp.ts` and inline logic in property/contact pages build a `https://wa.me/{phone}?text={message}` URL and render it as a plain link/anchor. This is a UX pattern (deep-link to WhatsApp Web/App), not an integration with the WhatsApp Business API.

## Styling notes

Tailwind v4 is configured (`tailwind.config.ts` defines `forest`/`emerald`/`gold` custom palettes, custom animations/keyframes), but a large fraction of components use inline `style={{...}}` objects with hardcoded hex colors instead of Tailwind utility classes or the theme tokens. Some classes used in JSX (e.g. `text-green-mid`, `bg-green-mid`) aren't in `tailwind.config.ts` — they're hand-written as plain CSS classes in `app/globals.css` (`--color-green-mid: #16a34a` plus `.text-green-mid`/`.bg-green-mid`/`.border-green-mid` rules), bypassing Tailwind's theme system entirely. So there are effectively **three** parallel styling mechanisms in play (Tailwind config tokens, hand-written CSS classes in `globals.css`, and inline `style={{}}` hex values) — check `app/globals.css` before assuming a class is Tailwind-generated.
