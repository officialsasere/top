# Top Properties Nigeria — Engineering Docs

This is the documentation set for the "Top Properties Nigeria" (internal codename **Naija Realty**) real estate marketing site and its admin CMS. It's a Next.js 16 (App Router) app that uses a **Google Sheet as its database**, Cloudinary for image hosting, Resend for transactional email, and WhatsApp deep links for lead capture.

If you're picking this project up for the first time, read in this order:

1. **[Architecture](./ARCHITECTURE.md)** — what the system is made of and how the pieces talk to each other.
2. **[Data Model](./DATA_MODEL.md)** — the Google Sheets schema that stands in for a database.
3. **[API Reference](./API.md)** — every route under `app/api/`.
4. **[Auth & Security](./AUTH_SECURITY.md)** — how admin login works, and where it's weak.
5. **[Environment & Setup](./ENVIRONMENT.md)** — env vars and how to run this locally.
6. **[Handoff Notes](./HANDOFF.md)** — known issues, gaps, and what to do first.

## What this project is

A public marketing site for a Lagos-based real estate agency, plus a password-protected admin panel for managing property listings, all backed by a Google Sheet instead of a conventional database.

- **Public site** (`app/(public)/`): home, property listings with search/filter, property detail pages, about, contact.
- **Admin CMS** (`app/admin/`): login, dashboard, property CRUD, settings (password change + one-time auth setup).
- **API layer** (`app/api/`): REST-ish JSON endpoints consumed by both the admin UI (client components) and server components (direct function calls via `lib/`).

## Tech stack

| Concern | Choice | Notes |
|---|---|---|
| Framework | Next.js 16.2.6 (App Router) | See [important note on `proxy.ts`](./ARCHITECTURE.md#proxyts-not-middlewarets) below — Next 16 renamed middleware. |
| UI runtime | React 19.2.4 | |
| Styling | Tailwind CSS v4 + inline `style={{}}` (mixed) | Custom `forest`/`emerald`/`gold` palette in `tailwind.config.ts`. |
| "Database" | Google Sheets (via `googleapis`) | See [Data Model](./DATA_MODEL.md). No real transactions. |
| Image storage | Cloudinary | Uploads go through `/api/upload`, transformed to 1200×900 fill. |
| Auth | Custom JWT (via `jose`) in an HTTP-only cookie + `bcryptjs` for a secondary Sheets-backed user store | Two parallel mechanisms — see [Auth & Security](./AUTH_SECURITY.md). |
| Email | Resend | Password-reset emails only. |
| Icons | `lucide-react` | |
| Animation | `framer-motion` (present in deps; check `components/sections/` for actual usage) | |

## Quick start

```bash
yarn install   # yarn.lock is the source of truth; package-lock.json also exists — pick one and stick to it
yarn dev       # next dev
```

You'll need the environment variables listed in [ENVIRONMENT.md](./ENVIRONMENT.md) — the app throws at request time (not at build time) if Google Sheets / Cloudinary / Resend credentials are missing, so pages that don't touch those services will still render.

Default admin credentials fall back to `admin` / `naijarealty2024` if `ADMIN_USERNAME` / `ADMIN_PASSWORD` aren't set — **change this before deploying** (see [Auth & Security](./AUTH_SECURITY.md)).
