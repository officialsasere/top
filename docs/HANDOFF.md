# Handoff Notes

Read [ARCHITECTURE.md](./ARCHITECTURE.md), [DATA_MODEL.md](./DATA_MODEL.md), and [AUTH_SECURITY.md](./AUTH_SECURITY.md) first — this file assumes that context and focuses on **what to fix and in what order**.

## Do these before going to (or staying in) production

1. **Set `ADMIN_JWT_SECRET`, `ADMIN_USERNAME`, `ADMIN_PASSWORD` explicitly in every deployed environment.** All three have hardcoded, public fallbacks (`lib/auth.ts`, `app/api/admin/login/route.ts`). If unset, the admin panel is either forgeable or uses a publicly-known password. See AUTH_SECURITY.md.
2. **Reconcile the two admin-credential stores.** Login checks env vars; change-password/forgot-password write to a bcrypt row in the `Auth` Google Sheet tab that login never reads. Right now, resetting your password through the UI silently does nothing useful. Pick one system:
   - Simplest: remove change-password/forgot-password/setup-auth entirely, document that credentials are managed via env vars + hosting-provider secrets.
   - More correct: make `/api/admin/login` check the `Auth` sheet (bcrypt) instead of/in addition to env vars, and treat `ADMIN_USERNAME`/`ADMIN_PASSWORD` as a one-time seed for the initial row.
3. **Add rate limiting** to `/api/admin/login`, `/api/admin/forgot-password`, and `/api/admin/reset-password`. None of these currently have any throttling — they're brute-forceable, and `forgot-password` can be used to spam a target's inbox.
4. **Set `NEXT_PUBLIC_SITE_URL`** in production, or every password-reset email will link to `localhost:3000`.

## Functional gaps

- **The public contact form does nothing.** `app/(public)/contact/page.tsx`'s `handleSubmit` just does `await new Promise(r => setTimeout(r, 1500))` and shows a fake "Message Sent!" state — no API call, no email, no CRM write, no persistence anywhere. Anyone submitting the form believes they've reached the agency; nobody on the other end is notified. This is the single most visible gap for an end user and is worth fixing first if this handoff is business-facing.
- **Uploaded images are never deleted from Cloudinary.** `lib/cloudinary.ts` has `deletePropertyImage()`, but nothing in `app/api/` exposes it, and removing an image in `PropertyForm` only edits the local `images` array — the Cloudinary asset stays live and billed. Over time this is unbounded storage growth.
- **The public-site property cache is never busted.** `lib/sheets-helpers.ts` caches `getAllProperties()` for 5 minutes and exposes `bustCache()`, but no API route calls `bustCache()` after a create/update/delete. So after an admin edit, the public site can show stale data for up to 5 minutes even though the admin UI (which bypasses the cache) shows the change instantly. Either call `bustCache()` from the property write routes, or accept the staleness window explicitly and document it for the admin/operator.
- **Row-index race condition on update/delete.** `updateProperty`/`deleteProperty` in `lib/sheets.ts` re-fetch all rows, find the target by index, then write to that row number. If two writes race (two admins editing simultaneously, or an edit racing a delete), the row index can be stale by the time the write executes, silently corrupting or deleting the wrong row. There's no locking primitive available via the Sheets API for this without adding a version/etag check yourself (e.g., compare-and-swap on a hidden "last modified" column, or move to a real database).
- **`lib/whatsapp.ts` is dead code.** Its `getWhatsAppLink()` hardcodes a placeholder number (`"2348012345678"`, with a comment `// ← Change to your real number`) but is **never imported anywhere** in `app/` or `components/` (confirmed by grep). Every actual WhatsApp link in the app is built inline instead: `WhatsAppFloat.tsx` hardcodes a different number (`2347067882908`), the property detail page uses the per-property `agent.whatsapp` field from the sheet, and `contact/page.tsx` builds its own link too. Either wire `getWhatsAppLink()` up as the single source of truth or delete it — right now it's a landmine for the next person who edits "the" WhatsApp number and doesn't realize three other hardcoded copies exist.
- **No server-side validation on property writes.** `POST`/`PUT /api/properties*` accept whatever JSON shape is sent — `type`/`status` enums, required fields, and the 4-image cap are only enforced in the `PropertyForm` client component. A malformed or malicious direct API call can write garbage rows.

## Engineering hygiene gaps

- **No automated tests** anywhere in the repo (no `__tests__`, no `*.test.ts`, no test runner configured in `package.json`). Given the amount of hand-rolled logic (row⇄object mapping, auth, slug generation), at minimum unit-test `lib/sheets.ts`'s `rowToProperty`/`propertyToRow` round-trip and the auth token flows.
- **Two committed lockfiles** (`yarn.lock` and `package-lock.json`) — pick one, delete the other, and make sure CI/deploy config agrees.
- **No CI configuration found** in the repo — confirm whether lint/build/tests run anywhere before merge, or whether that needs to be set up.
- **Three parallel styling systems** (Tailwind config tokens, hand-written CSS classes in `app/globals.css`, inline `style={{}}` hex values) — no functional bug, but it makes future rebranding/theme changes error-prone since colors are duplicated in three places. Worth consolidating onto Tailwind theme tokens if this project gets ongoing frontend investment.
- **`app/admin/properties/[id]/page.tsx`** has a dead conditional block (`if (property === null && !property) { ... }` — this can never be true) left over from earlier logic; harmless but worth cleaning up next time that file is touched.

## Things that are *fine* and don't need attention

- Password-reset token generation/expiry/anti-enumeration logic in `lib/auth-sheets.ts` and `app/api/admin/forgot-password/route.ts` is solid.
- The admin-cookie session mechanism (`httpOnly`, `sameSite: lax`, 8h TTL, HS256 JWT) is a reasonable, standard approach — the *secret* is the problem (see above), not the mechanism.
- `proxy.ts` correctly gates all `/admin/*` page navigation; just remember it does **not** cover API routes, which each do their own check (this is intentional and correct, not a bug — see AUTH_SECURITY.md).

## Environment-specific reminder

This project runs **Next.js 16.2.6**, a version with breaking changes relative to older/more commonly-known Next.js releases (per this repo's own `AGENTS.md`). The most concrete example found during this review: `middleware.ts` has been renamed to **`proxy.ts`**. Before making routing, config, or App Router changes, check `node_modules/next/dist/docs/` for this version's actual documented behavior rather than assuming conventions from older Next.js knowledge.
