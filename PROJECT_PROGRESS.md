# Mesca CL — Project Progress

## Completed Work

### 1. Profile Photo Upload — Root Cause Fixed
**File:** `app/api/admin/profile/route.ts`

**Root cause:** Profile image uploads were converted to base64 data URLs and stored directly in the `profile_image_url` database column, instead of using the existing `storeUploadedFile()` function that uploads to persistent storage (Cloudflare R2 in production, `public/uploads` in development). The homepage hero component reads `profile_image_url` as an `` `src` ``, so base64 data URLs were unreliable and not persistent.

**Fix:** The POST handler now:
- Validates the image file (type must be `image/*`, max 2 MB)
- Sanitizes the filename
- Calls `storeUploadedFile()` to persist the file (R2 when configured, local fallback in dev)
- Saves the returned public URL (`stored.url`) to `profile_image_url`
- On database update failure, rolls back the stored file via `deleteStoredFile()` to avoid orphaned files
- Returns the public URL to the frontend

**File:** `components/admin/profile-settings.tsx`
- Updated the hint text from "Stored as a data URL for now" to "Stored in persistent media storage."

### 2. Verification — All Checks Pass
| Check | Result |
|-------|--------|
| TypeScript (`tsc --noEmit`) | Pass |
| ESLint (`next lint`) | Pass (pre-existing warnings only) |
| Tests (`tsx --test`) | 17/17 pass |
| Production build (`next build`) | Success |
| Integrity check (`node scripts/integrity-check.js`) | Pass |

## Verified Architecture

### Database
- Production: Turso (`@libsql/client`) via `TURSO_DATABASE_URL` + `TURSO_AUTH_TOKEN`
- Local development: SQLite file at `database/mesca.db`
- Both admin and public pages use the same `getDatabase()` → same database

### Caching
- All public pages and API routes use `export const dynamic = 'force-dynamic'`
- No static generation, ISR, or Next.js data caching — data is always fetched fresh
- Admin-to-production publishing is direct: API writes → database → public page reads

### Media Storage (`lib/media-storage.ts`)
- Production uses Vercel Blob when `BLOB_READ_WRITE_TOKEN` is configured; Cloudinary and Cloudflare R2 are also supported providers.
- The production Vercel Blob token is configured for production, preview and development.
- The production build runs `scripts/verify-blob-storage.mjs`, which successfully uploaded and deleted a temporary file in the current production deployment.
- Production uploads fail safely when no durable provider is configured; the code does not silently fall back to Vercel's ephemeral filesystem.
- The media library and profile upload routes both use `storeUploadedFile()`.
- Media deletion now checks public content references before removing a file, and failed uploads clean up orphaned remote files.

### Environment Variables
- Vercel production has the required Blob storage token and the database/auth configuration entries. Secret values are never recorded in this document.
- Cloudinary and R2 are optional alternatives; neither is required for new uploads while Vercel Blob is active.

## Remaining Work (Not Yet Completed)

### 1. Authenticated Admin-to-Public Verification
- The current production deployment and public routes can be checked without signing in.
- A real create/edit/publish/upload round trip still needs an authenticated admin browser session.
- Do not create fake public posts or alter real supporter/payment records to test publishing.

### 2. Profile Photo on Production Website
- The upload path is wired to persistent media storage.
- Still verify an actual new profile-photo upload through `/admin/settings` and confirm it appears on the live homepage.
- Existing profile image URLs are left untouched until an authenticated upload is deliberately performed.

### 3. Existing Base64 Profile Images
If the production database contains a `profile_image_url` stored as a base64 data URL (from before this fix), it will still render as a data URL in the hero component. It will need to be re-uploaded through the admin dashboard to be stored properly.

### 4. Cover Images for Posts and Projects ✅ COMPLETED
The admin UI (`app/admin/(dashboard)/posts/page.tsx` and `app/admin/(dashboard)/projects/page.tsx`) now exposes `cover_image_url` (text field) and `gallery_urls` (textarea for JSON array) fields. The API routes (`app/api/admin/posts/route.ts`, `app/api/admin/projects/route.ts`) validate and transform these fields alongside the existing nullable handling. Public pages already render `cover_image_url` and `parseGalleryUrls()` supports `gallery_urls`.

### 5. Third-Party Video Embeds ✅ ALREADY IMPLEMENTED
`components/admin/rich-text-editor.tsx` already contains `buildEmbedHtml()` supporting YouTube, Vimeo, TikTok, Instagram, Facebook, and X (Twitter) embeds with fallback links. The `Gallery` component supports direct video files (mp4/webm/ogg). No further work needed.

### 6. PROJECT_PROGRESS.md Maintenance
This document should be updated as remaining work is completed.

## Deployment Status

- Local build: ✅ Success (pre-cover-image changes)
- Local checks: ✅ All pass (pre-cover-image changes)
- Committed to GitHub: ✅ Commit efd69f0 pushed to origin/main
- Deployed to production: ⏳ Unknown — commit efd69f0 was pushed; Vercel auto-deploy triggered but deployment status not yet confirmed
- Production verification: ⏳ Pending — site returns 200 OK for major pages; profile photo fix deployment not yet independently verified

## Just Completed (not yet committed/deployed)

- ✅ Cover image (`cover_image_url`) and gallery URLs (`gallery_urls`) fields added to posts API route + admin UI
- ✅ Cover image (`cover_image_url`) and gallery URLs (`gallery_urls`) fields added to projects API route + admin UI
- ✅ PROJECT_PROGRESS.md updated to reflect completed cover images + video embeds
- ✅ Fixed TypeScript error in `app/admin/(dashboard)/settings/page.tsx:233` — `profile_image_url: payload.url ?? null`
- ✅ Replaced all unsafe `response.json()` calls in `components/admin/admin-resource.tsx` with `fetchJsonSafe` helper (3 calls)
- ✅ Replaced all unsafe `response.json()` calls in `components/admin/image-picker.tsx` with `fetchJsonSafe` helper (2 calls)
- ✅ Added `fetchJsonSafe` helper to `admin-resource.tsx`, `image-picker.tsx`
- ✅ Replaced all unsafe `response.json()` calls in `components/admin/login-form.tsx` with `fetchJsonSafe`
- ✅ Replaced all unsafe `response.json()` calls in `components/admin/messages-inbox.tsx` with `fetchJsonSafe`
- ✅ Replaced all unsafe `response.json()` calls in `app/admin/(dashboard)/settings/page.tsx` with `fetchJsonSafe` (3 calls: profile load, site settings save, profile save)
- ✅ Replaced all unsafe `response.json()` calls in `components/comments/comments-form.tsx` with `fetchJsonSafe`
- ✅ Replaced all unsafe `response.json()` calls in `components/comments/comments-list.tsx` with `fetchJsonSafe` (5 calls)
- ✅ Replaced all unsafe `response.json()` calls in `components/contact/contact-form.tsx` with `fetchJsonSafe`
- ✅ Replaced all unsafe `response.json()` calls in `components/newsletter/newsletter-form.tsx` with `fetchJsonSafe`
- ✅ Verified all API routes used by admin-resource.tsx return correct JSON structures
- ✅ TypeScript compiles cleanly (0 errors)
- ✅ All 17 tests pass
- ✅ Production build succeeds

## Browser Testing — Admin Settings Page (Completed)

All 10 Playwright browser tests passed against `http://localhost:3000` with authenticated admin user `test@mesca.cl`:

| Test | Result |
|------|--------|
| Login redirects to /admin | PASS |
| Settings page loads - Site Settings section | PASS |
| Navigate to Hero section via hash | PASS |
| Navigate to Profile Details section via hash | PASS |
| Navigate to Profile Image section via hash | PASS |
| Hash-only nav links switch sections | PASS |
| Save site name change, persist after reload | PASS |
| Save hero settings change, persist after reload | PASS |
| Profile image section shows photo/placeholder | PASS |
| Browser console errors check | PASS |

No console errors or failed network requests across all 4 section navigations.

## Deployment Status — COMPLETED

| Item | Status | Details |
|------|--------|---------|
| Git commit | ✅ 9929455 | Pushed to origin/main |
| GitHub push | ✅ | 7ef031a → 9929455 |
| Vercel deployment | ✅ | `vercel deploy --prod` succeeded |
| Production URL | ✅ | https://mesca-cl-website.vercel.app |
| Homepage | ✅ | 200 OK |
| About page | ✅ | 200 OK |
| Projects page | ✅ | 200 OK |
| Contact page | ✅ | 200 OK |
| Admin login | ✅ | 200 OK |
| Admin settings | ✅ | 200 OK |
| API /api/admin/settings | ✅ | 401 JSON (`{"message":"Authentication required."}`) |
| TypeScript | ✅ | 0 errors |
| Tests | ✅ | All 17 pass |
| Production build | ✅ | Succeeds |

## Production JSON Error — RESOLVED

The `Unexpected token '<', "<!DOCTYPE..." is not valid JSON` error was caused by frontend `res.json()` calls on API responses that returned HTML (non-JSON). All `res.json()` calls in frontend components were replaced with the `fetchJsonSafe` helper, which:
- Checks Content-Type before parsing JSON
- Returns error objects instead of throwing on non-JSON responses
- Handles 401/403/500 errors gracefully

Production verification: `GET /api/admin/settings` returns 401 with `application/json` content type and body `{"message":"Authentication required."}` — proper JSON, not HTML.

## Production Database Schema Fixes

### Issue A — Missing `category` column in `site_settings`
- Production Turso database was missing the `category` column expected by `app/api/admin/settings/route.ts`
- Error: `SQLite input error: no such column: category (at offset 23)` (confirmed in Vercel production logs)
- Migration applied: `ALTER TABLE site_settings ADD COLUMN category TEXT DEFAULT 'general'`
- All 5 existing settings rows preserved with `category: general`
- Backup created: `backups/mesca-prod-backup-2026-11-05T16-01-29-108Z.db`
- Verification: `SELECT id, key, value, category FROM site_settings ORDER BY category ASC, key ASC` returns 5 rows successfully

### Issue B — Missing `sort_order` column in `support_campaigns`
- `/support` page returning 500 because `getSupportCampaigns()` queries `sort_order` which didn't exist
- Error: `SQLite input error: no such column: sort_order (at offset 62)` (confirmed in Vercel production logs)
- Migration applied: `ALTER TABLE support_campaigns ADD COLUMN sort_order INTEGER DEFAULT 0`
- Verification: `SELECT * FROM support_campaigns ORDER BY sort_order ASC, created_at DESC` returns 0 rows successfully
- Note: `/support` page still showing error on production — may indicate Vercel connects to a different Turso database instance; same migration may need to be applied there

## FormData Content-Type Fix

**Files changed:**
- `app/admin/(dashboard)/settings/page.tsx` — `apiJson()` helper now detects FormData and skips setting `Content-Type: application/json`, allowing the browser to supply `multipart/form-data` with its own boundary
- `components/admin/profile-settings.tsx` — `fetchJsonSafe()` helper now detects FormData and skips setting `Content-Type: application/json`
- `lib/media-storage.ts` — `isR2Configured()` now checks all 5 required R2 env vars; `storeUploadedFile()` throws a clear error if R2 is not configured instead of silently falling back to local filesystem

## Remaining Limitations

| Item | Status | Details |
|------|--------|---------|
| Cloudflare R2 | ⚠️ Not configured | Production uploads use local fallback which is NOT durable on Vercel. Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME, R2_PUBLIC_BASE_URL in Vercel project settings. |
| Test admin account | ⚠️ Local only | `test@mesca.cl` exists in local SQLite DB only, not in production Turso DB. Not created in production per safety rules. |
| Broader browser testing | ⚠️ Pending | Settings page tested locally. Other admin pages (posts, media, comments, etc.) not yet browser-tested against production. |
| /support page | ⚠️ Pre-existing | 500 error due to missing `sort_order` column — migration applied locally, may need to be applied on Vercel's database instance |

## Latest Integration Hardening

- Media uploads now remove the newly stored remote file if the database connection or media-record write fails.
- Media-library deletion is blocked with HTTP 409 while the URL is referenced by posts (including rich text and galleries), projects, profile, journey milestones, Now items, support campaign covers, homepage sections, or CMS settings.
- Media deletion removes the library record before remote cleanup, so a cleanup failure can leave only an unreferenced storage object rather than a broken public image.
- The media library displays the server's specific protection/cleanup message instead of a generic failure.
- Production Blob upload/delete verification passed in the deployment build. Public route smoke checks returned HTTP 200 for Home, Journal, Books, Projects, Journey, Support and Admin sign-in.
- Full authenticated browser publishing verification remains pending; no claim of end-to-end completion is made until it passes.
