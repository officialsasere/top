# Data Model

The database is a single Google Sheet (`GOOGLE_SHEET_ID`) with two tabs. There is no schema enforcement beyond what `lib/sheets.ts` / `lib/auth-sheets.ts` impose in code — anyone with edit access to the sheet can put the data into an invalid shape.

## `Properties` tab

Columns `A:U`, defined in `lib/sheets.ts` as `SHEET_COLUMNS`:

| Col | Field | Type (in sheet) | Notes |
|---|---|---|---|
| A | `id` | string | Slug, generated from title on create (`lowercase, non-alphanumeric stripped, spaces → -`). Acts as the primary key — **not enforced unique by the sheet**, only by convention. |
| B | `title` | string | |
| C | `price` | string | Display string, e.g. `₦4,500,000` or `COMING SOON`. |
| D | `priceRaw` | number (as string) | Numeric value used for sort/filter on the public listings page. |
| E | `location` | string | Free text, e.g. "Lekki Phase 1, Lagos". |
| F | `state` | string | One of a fixed dropdown list in `PropertyForm` (`Lagos`, `Abuja`, `Ogun State`, …, `Other`) — not enforced server-side. |
| G | `shortDesc` | string | Card summary. |
| H | `fullDesc` | string | Detail page body copy. |
| I | `type` | `"house" \| "apartment" \| "land" \| "commercial"` | Cast with `as` in `rowToProperty` — an unexpected value in the sheet is not validated, just typed as if valid. |
| J | `status` | `"for-sale" \| "for-rent" \| "sold"` | Same caveat. |
| K | `bedrooms` | string, optional | Free text (form placeholder suggests e.g. `"2,3"` — not a strict number). |
| L | `bathrooms` | string, optional | |
| M | `area` | string, optional | e.g. "300sqm - 500sqm". |
| N | `yearBuilt` | string, optional | |
| O | `features` | `string` — `\|`-delimited | Split/joined with `"\|"` (e.g. `Swimming Pool\|24hr Security`). |
| P | `images` | `string` — `\|`-delimited | Cloudinary secure URLs. First image = cover/primary. Form caps this at 4 images (`MAX_IMAGES` in `PropertyForm.tsx`), but nothing server-side enforces that cap on the API. |
| Q | `featured` | `"TRUE" \| "FALSE"` (string) | Drives homepage "Featured" section. |
| R | `agentName` | string | |
| S | `agentPhone` | string | Used for `tel:` link. |
| T | `agentWhatsapp` | string | Digits only, no `+`, used to build `wa.me` links. |
| U | `instagramUrl` | string, optional | Optional video-tour link shown on property detail page. |

Row 1 = headers (`ensureSheetHeaders()` writes `SHEET_COLUMNS` there). Data starts at row 2 (`RANGE_ALL = "Properties!A2:U"`).

### Reading/writing mechanics worth knowing

- `getAllProperties()` fetches **the entire tab** every time — there's no pagination or server-side filtering. Fine for tens/low-hundreds of rows; will get slow and eventually hit Sheets API payload/row limits as the sheet grows.
- `getPropertyById(id)` also fetches everything and filters in memory (`getAllProperties().find(...)`) — an O(n) sheet read for every single property page view (mitigated for the *public* site only by the 5-minute cache in `lib/sheets-helpers.ts`).
- `updateProperty` / `deleteProperty` locate the row by **re-fetching all rows and finding the index**, then writing to `rowNum = idx + 2`. Between the read and the write there is a race window: if two edits (or an edit + a delete) happen close together, the row index can be stale and you can silently update/delete the wrong row. There is no locking. See [HANDOFF.md](./HANDOFF.md).
- `deleteProperty` uses `batchUpdate` with `deleteDimension` (an actual row delete, not a soft-delete/status flag) — this shifts every subsequent row up by one, which is exactly the scenario that makes concurrent edits dangerous.

## `Auth` tab

Created on demand by `ensureAuthSheet()` (called from `POST /api/admin/setup-auth`). Columns `A:E`, defined in `lib/auth-sheets.ts`:

| Col | Field | Notes |
|---|---|---|
| A | `username` | Matched case-insensitively. |
| B | `passwordHash` | `bcrypt`, cost factor 12. |
| C | `email` | Where password-reset emails are sent. |
| D | `resetToken` | 32-byte hex, cleared after use. |
| E | `resetTokenExpiry` | ISO timestamp, 1 hour TTL. |

**Important**: this tab is used only for the *forgot-password* and *change-password* flows (`lib/auth-sheets.ts`: `verifyPassword`, `generateResetToken`, `verifyResetToken`, `resetPassword`, `changePassword`). It is **not** consulted by the actual login endpoint (`/api/admin/login`), which checks `ADMIN_USERNAME`/`ADMIN_PASSWORD` env vars instead. See [AUTH_SECURITY.md](./AUTH_SECURITY.md) for why that matters.

## No other persistent state

- Contact form submissions are **not persisted anywhere** (see HANDOFF.md) — no sheet tab, no email, no CRM call.
- There's no analytics/event table, no audit log of admin actions, no soft-delete/history for properties.
