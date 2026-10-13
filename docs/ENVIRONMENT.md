# Environment & Local Setup

## Prerequisites

- Node.js version compatible with Next.js 16.2.6 / React 19.2.4.
- A Google Cloud service account with **Sheets API** access and edit rights on the target spreadsheet (share the sheet with the service account's `client_email`).
- A Cloudinary account (free tier is fine for dev).
- A Resend account + verified sending domain/email (only needed to actually receive password-reset emails; the rest of the app works without it).

## Environment variables

Defined across `lib/sheets.ts`, `lib/auth.ts`, `lib/auth-sheets.ts`, `lib/cloudinary.ts`, `lib/email.ts`, and `app/api/admin/login/route.ts`. None are validated at build time — missing values surface as runtime errors (usually a 500 from the relevant API route) the first time that integration is touched.

| Variable | Required | Used by | Notes |
|---|---|---|---|
| `GOOGLE_SERVICE_ACCOUNT_JSON` | Yes (for any property/auth data) | `lib/sheets.ts`, `lib/auth-sheets.ts` | The **entire service-account JSON key file**, as a single-line string. Must be valid JSON — `JSON.parse()`'d directly. |
| `GOOGLE_SHEET_ID` | Yes | same | The spreadsheet ID from its URL. Must already have a `Properties` tab with headers matching `SHEET_COLUMNS` (or run `ensureSheetHeaders()` once). |
| `ADMIN_USERNAME` | No (defaults to `admin`) | `app/api/admin/login/route.ts`, `setup-auth` | **Set this in every real environment** — see AUTH_SECURITY.md. |
| `ADMIN_PASSWORD` | No (defaults to `naijarealty2024`) | same | Same warning. |
| `ADMIN_JWT_SECRET` | No (defaults to a hardcoded string) | `lib/auth.ts` | **Must** be set in any deployed environment — the fallback is public (in source). |
| `CLOUDINARY_CLOUD_NAME` | Yes (for image upload) | `lib/cloudinary.ts` | |
| `CLOUDINARY_API_KEY` | Yes | same | |
| `CLOUDINARY_API_SECRET` | Yes | same | |
| `RESEND_API_KEY` | Yes (for forgot-password emails) | `lib/email.ts` | Imported lazily inside `sendPasswordResetEmail`, so its absence only breaks that one flow. |
| `NEXT_PUBLIC_SITE_URL` | No (defaults to `http://localhost:3000`) | `lib/email.ts` | Used to build the reset-password link sent by email — **must be set to the real production URL in prod**, or reset emails will link to `localhost`. |

A `.env` file already exists in the repo root (gitignored via `.env*` in `.gitignore` — confirm it hasn't been committed anywhere in history before treating that as safe). Do not commit real credentials; rotate anything that may have leaked.

## Running locally

```bash
yarn install
yarn dev      # http://localhost:3000
```

Other scripts (`package.json`):
```bash
yarn build    # next build
yarn start    # next start (serve the production build)
yarn lint     # eslint
```

### First-time admin setup

1. Set `ADMIN_USERNAME` / `ADMIN_PASSWORD` / `ADMIN_JWT_SECRET` in `.env`.
2. Log in at `/admin/login` using those credentials.
3. Go to `/admin/setting` and run "Set Up Auth Sheet" (calls `POST /api/admin/setup-auth`) — this creates the `Auth` tab in your Google Sheet and seeds one user row. This step is **only required if you want the forgot-password flow to work**; login itself doesn't need it (see AUTH_SECURITY.md for why that's actually a problem, not just a convenience).

### Two lockfiles

Both `yarn.lock` and `package-lock.json` are committed. Pick one package manager and remove the other lockfile to avoid drift — currently `yarn.lock` looks like the one actually kept up to date (`yarn dev`/`yarn build` are the documented scripts in README.md), but confirm with whoever last set up CI/deploy before deleting anything.
