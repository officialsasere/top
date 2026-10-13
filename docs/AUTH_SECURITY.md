# Auth & Security Notes

## The two-mechanism problem (read this first)

There are **two independent, disconnected admin credential stores**:

1. **Environment variables** (`ADMIN_USERNAME`, `ADMIN_PASSWORD`) — checked by `POST /api/admin/login` (`app/api/admin/login/route.ts`) via plain string equality. This is the *only* thing that actually gates login.
2. **The `Auth` Google Sheet tab** (`lib/auth-sheets.ts`) — bcrypt-hashed passwords, read/written by `change-password`, `forgot-password`, and `reset-password`. **Never read by `login`.**

Consequences:
- Using "Change Password" in `/admin/setting`, or completing a "Forgot Password" reset, updates the Auth-sheet hash — but **login still only checks `ADMIN_PASSWORD`**. An admin who resets their password via the UI will find their new password doesn't work at the login screen, while their *old* password (or whatever `ADMIN_PASSWORD` is set to in the environment) keeps working.
- This needs to be fixed before this is safe to hand to a non-technical operator: either wire `login` to check the Auth sheet (and stop using env-var credentials at all), or remove the change-password/forgot-password UI and be explicit that credentials are managed via environment variables/hosting provider secrets only.

## Hardcoded fallback secrets

Both of these fall back to hardcoded values if the corresponding env var is unset:

```ts
// lib/auth.ts
const SECRET = new TextEncoder().encode(
  process.env.ADMIN_JWT_SECRET ?? "naija-realty-super-secret-change-in-prod"
);

// app/api/admin/login/route.ts
const adminUser = process.env.ADMIN_USERNAME ?? "admin";
const adminPass = process.env.ADMIN_PASSWORD ?? "naijarealty2024";
```

If `ADMIN_JWT_SECRET` is ever unset in a deployed environment, **anyone can forge a valid admin session JWT** using this hardcoded secret (it's in the source, visible to anyone with repo access). If `ADMIN_USERNAME`/`ADMIN_PASSWORD` are unset, the admin panel is protected by a publicly-known default password. **Verify all three are set in every deployed environment** before going live, and consider removing the fallbacks entirely (fail closed / refuse to start) so a missing env var is loud rather than silently insecure.

## Session mechanics

- JWT signed with HS256 via `jose`, payload `{ username, role: "admin" }`, 8-hour expiry (`lib/auth.ts`).
- Stored in an `httpOnly`, `sameSite: "lax"` cookie (`nr_admin_token`), `secure` flag tied to `NODE_ENV === "production"`.
- `proxy.ts` (this Next.js version's replacement for `middleware.ts` — see ARCHITECTURE.md) intercepts all `/admin/*` requests except `/admin/login`, verifies the cookie, and redirects to `/admin/login` if missing/invalid.
- **API routes do their own auth check independently** (`requireAdmin`/`getTokenFromRequest` + `verifyAdminToken` duplicated in `app/api/properties/route.ts`, `app/api/properties/[id]/route.ts`, `app/api/upload/route.ts`, and inline in the `admin/*` routes) — `proxy.ts` only protects page navigation, not API calls, so this duplication is load-bearing, not redundant. If a new API route is added under `/api/` without repeating this check, it will be unauthenticated by default.

## Password reset flow

Standard token-based reset, reasonably implemented:
- Anti-enumeration: `/api/admin/forgot-password` always returns the same success response whether or not the email matches a user.
- Tokens are `crypto.randomBytes(32)` hex, single-use (cleared after a successful reset), 1-hour expiry, checked server-side.
- Minimum password length (8 chars) enforced on both reset and change-password endpoints.

Gaps:
- No rate limiting on `login`, `forgot-password`, or `reset-password` — all are brute-forceable over the network (see HANDOFF.md).
- Password strength meter in the UI (`PropertyForm`/settings pages) is cosmetic only — the API only enforces length ≥ 8, not the "strong password" criteria shown in the UI.

## Other things worth knowing

- **No CSRF protection** beyond `sameSite: "lax"` on the cookie. Since state-changing admin endpoints are called via `fetch()` from same-origin client components with JSON bodies (not simple form submissions), the practical CSRF risk is limited, but there's no explicit token check.
- **No audit log** — no record of who created/edited/deleted a property, or when an admin password was changed.
- **Single admin role** — there's no concept of multiple admin users with different permissions; the `Auth` sheet *can* hold multiple rows, but the app's UI and the env-var login only ever contemplate one operator.
- The public site itself has no auth-relevant surface — it's fully public, read-only against the Sheets data.
