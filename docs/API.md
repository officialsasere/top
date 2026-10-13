# API Reference

All routes live under `app/api/`. None of them use a shared API-key/rate-limit layer — auth is per-route via the admin JWT cookie (`nr_admin_token`), checked with `verifyAdminToken` from `lib/auth.ts`.

Base URL in local dev: `http://localhost:3000`. Content type for all requests/responses is JSON unless noted.

## Properties

### `GET /api/properties`
Public. Returns every property row from the sheet as an array of `SheetProperty` objects (see [DATA_MODEL.md](./DATA_MODEL.md)).

```
200 OK → SheetProperty[]
500     → { error: string }
```

### `POST /api/properties`
Admin only (cookie required). Creates a property.

- Body: `SheetProperty` (partial `id` is fine — it's auto-generated from `title` if omitted, via the same slugify logic as the client form).
- No server-side validation of required fields, enum values (`type`/`status`), or `images` length — the client form (`PropertyForm.tsx`) is the only thing enforcing those constraints.

```
201 Created → { success: true, id: string }
401         → { error: "Unauthorized" }
500         → { error: string }
```

### `GET /api/properties/[id]`
Public. Single property lookup (fetches all rows, filters in memory — see DATA_MODEL.md).

```
200 OK   → SheetProperty
404      → { error: "Not found" }
500      → { error: string }
```

### `PUT /api/properties/[id]`
Admin only. Full replace of the row at `[id]` with the request body. There's no partial-update / PATCH semantics — the entire row is overwritten with whatever `SheetProperty` shape is sent.

```
200 OK → { success: true }
401    → { error: "Unauthorized" }
500    → { error: string } (e.g. "Property {id} not found" if the row vanished between read and write)
```

### `DELETE /api/properties/[id]`
Admin only. Deletes the sheet row (see the race-condition caveat in DATA_MODEL.md).

```
200 OK → { success: true }
401    → { error: "Unauthorized" }
500    → { error: string }
```

## Uploads

### `POST /api/upload`
Admin only. `multipart/form-data` with fields:
- `file` — image file, required, must be `image/*`, ≤ 5 MB.
- `propertyId` — optional string, defaults to `"general"`; used as the Cloudinary folder path (`naija-realty/properties/{propertyId}`).

```
200 OK → { url, publicId, width, height }
400    → { error: "No file provided" | "Only images allowed" | "File too large (max 5MB)" }
401    → { error: "Unauthorized" }
500    → { error: string }
```

Note: there's no corresponding `DELETE /api/upload` route exposed over HTTP — `deletePropertyImage()` exists in `lib/cloudinary.ts` but nothing in `app/api/` calls it, so removing an image from a property's `images` array in the admin form does **not** delete the underlying Cloudinary asset (orphaned images accumulate in Cloudinary storage).

## Admin auth

### `POST /api/admin/login`
Public (this *is* the login gate). Body: `{ username, password }`. Compares against `ADMIN_USERNAME` / `ADMIN_PASSWORD` env vars (plaintext, with hardcoded fallbacks — see AUTH_SECURITY.md). On success, sets the `nr_admin_token` httpOnly cookie (8h expiry).

```
200 OK → { success: true }
401    → { error: "Invalid credentials" }
```

### `POST /api/admin/logout`
Clears the admin cookie.

```
200 OK → { success: true }
```

### `POST /api/admin/setup-auth`
Admin only (cookie required — you must already be logged in via the env-var credentials to run this). Body: `{ email }`. Idempotent: creates the `Auth` sheet tab if missing, and seeds one admin user row (username from `ADMIN_USERNAME`, password from `ADMIN_PASSWORD`, hashed) if no user with that username exists yet.

```
200 OK → { success: true, message: string, alreadyExists: boolean }
400    → { error: "Email is required" }
401    → { error: "Unauthorized" }
500    → { error: string }
```

### `GET /api/admin/setup-auth`
Admin only. Reports whether the Auth sheet has any users.

```
200 OK → { setup: boolean, count: number }
401    → { error: "Unauthorized" }
```

### `POST /api/admin/forgot-password`
Public. Body: `{ email }`. Always returns success regardless of whether the email matches an Auth-sheet user (anti-enumeration). If it matches, generates a reset token (1h TTL) and emails it via Resend.

```
200 OK → { success: true, message: string }
400    → { error: "Email is required" }
```

### `GET /api/admin/reset-password?token=...`
Public. Validates a reset token (existence + not expired).

```
200 OK → { valid: boolean, username?, rowIndex? }
400    → { valid: false, error: "Token is required" }
```

### `POST /api/admin/reset-password`
Public (token is the auth). Body: `{ token, newPassword }`. `newPassword` must be ≥ 8 chars. On success, updates the bcrypt hash in the `Auth` sheet and clears the token.

**Reminder**: this updates the `Auth` sheet only — it does not change what `/api/admin/login` accepts, since login checks `ADMIN_PASSWORD` env var, not this sheet. See AUTH_SECURITY.md.

```
200 OK → { success: true, message: string }
400    → { error: "Token and new password are required" | "Password must be at least 8 characters" | "Invalid or expired reset token. Please request a new one." }
500    → { error: string }
```

### `POST /api/admin/change-password`
Admin only (cookie). Body: `{ currentPassword, newPassword }`. Verifies `currentPassword` against the **Auth sheet's** bcrypt hash for the logged-in username (not the env var) and updates it.

**Same caveat as above** — this changes the Auth-sheet record, not the credential actually checked at login.

```
200 OK → { success: true, message: string }
400    → { error: "Both current and new password are required" | "New password must be at least 8 characters" | "New password must be different from current password" | "Current password is incorrect" }
401    → { error: "Unauthorized" }
500    → { error: string }
```
