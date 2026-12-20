# MerryCircle mobile update and backend handoff

**Cloudinary update:** the integration below has now been implemented. Curated
covers use cloud `dsupae09p`, version `1797764868`, public IDs `photo0`–`photo3`.
The user wizard supports device upload, 3:2 preview, progress, cancellation and
retry. See `server/docs/hosting/CLOUDINARY.md` in the backend repository for the
current implementation, migration verification and Render environment setup.
The original proposal below remains as design context; its statements that
upload endpoints/credentials are not configured are superseded by this update.

## What is ready

The user app has phone-first gutters, a less crowded header, a Guest/Host switch,
responsive cards and forms, visible message loaders, a refresh button and a
downward refresh gesture on Discover. Guest navigation no longer switches into
hosting through a + Host button. Host navigation still has Create. Profile and
other shared pages retain the selected mode within the browser tab; access
permissions continue to come from the server.

Inputs use at least 16 px text to avoid iPhone focus zoom. Horizontal overflow is
fixed through layout sizing rather than clipping. Pinch zoom and text enlargement
remain available for accessibility. The Vercel toolbar visible in the supplied
screenshots belongs to Vercel; it is not an application control.

The install screen is `/install`. Android supports a browser install prompt when
available, with menu instructions otherwise. On iOS, open the site in Safari and
use Share → Add to Home Screen; enable Open as Web App if offered. Installation
is controlled by the browser, not an APK or App Store download. Test the actual
phone installation on HTTPS after deployment. Desktop Chrome automated tests
verify the prompt wiring, manifest, icons and worker, but do not replace testing
on physical Android and iPhone devices.

The worker caches only public bundled assets and an offline explanation. It does
not store authenticated HTML, API responses, invitation links, booking/pass data,
gift recipients, or admin resources. Actual operations need an internet connection.
It does not force an app reload while the user is completing a form. A new worker
activates after existing controlled tabs close.

## Session fix

`server/app/auth/sessions.py` already issued a seven-day persistent HttpOnly user
cookie with matching database expiry. `app/auth/dependencies.py` previously
rejected it after 24 hours idle. That shorter user idle cutoff is now removed;
the absolute seven-day expiry still applies. Admin sessions remain eight hours
absolute / 30 minutes idle. Logout, password recovery, suspension and revocation
still apply. This requires the server deployment as well as the frontend update.
No browser localStorage token or Supabase Auth was introduced. Browsers can still
clear cookies; an installed iOS app can have storage separate from Safari.

## Why invitations returned 422

The screenshot shows the backend message `Choose an expiry before booking closes.`
This comes from `InvitationsService.create_invitation` and is an expiry validation
failure, not an authentication or CORS failure. The exact failed rule is:

`server_now < expires_at <= event.booking_deadline`

The screenshot alone does not establish whether the chosen date was in the past
or beyond the event’s stored booking deadline. Check the event response's
`booking_deadline` and `server_time`, then compare the submitted `expires_at`.
The screen displays device-local input time; requests use UTC ISO timestamps.
The event start date is not necessarily the booking deadline.

The frontend now shows booking closes in the event timezone, sets the input's
latest permissible time in the device timezone, validates past times using the
server-time snapshot plus elapsed time, and explains closed bookings. Empty expiry
continues to send `null` for the server’s default. That default is the earlier of
seven days from now and booking closes; it cannot work if booking already closed.

If booking should stay open longer, edit that gathering's booking deadline within
the existing scheduling rules. Do not remove expiry validation. Optional backend
improvement: separate past-expiry and beyond-deadline messages, include the allowed
deadline as structured error details, and return an explicit booking-closed error.
No invitation policy or backend invitation implementation was changed here.

## Cloudinary: your setup, in order

Cloudinary integration is the next backend task; no Cloudinary credentials or
upload endpoints are configured yet, and the four bundled example photographs
remain until the CDN mapping exists. Do not add a non-working upload button before
the backend accepts uploaded asset IDs.

The current JPEGs are already separate static files served by Vercel, not image
bytes embedded in JavaScript. Cloudinary adds device upload storage and responsive
image transformations; moving the same files alone does not guarantee a smaller
download. Cards now lazy-load photographs and decode them asynchronously.

1. Create a **Free** Cloudinary Image and Video account at
   [Cloudinary](https://cloudinary.com/pricing). Keep the Free plan; check its
   usage allowance in the console. Storage, delivery bandwidth and transformations
   consume allowance; no paid add-ons are required for this prototype.
2. In the product environment, find **cloud name**, **API key** and **API secret**.
   Keep the secret in backend environment variables only. Do not paste it into
   chat, commit it, or create any `VITE_` variable containing it.
3. In Settings → Upload → Upload presets, create a **signed** preset named
   `merrycircle_covers`. Restrict it to JPEG, PNG and WebP images, a proposed
   maximum 8 MB per file and 25 megapixels. Configure applicable preset controls
   and enforce remaining limits in the upload/finalization flow. Use generated
   unique IDs and disable overwrite; avoid public IDs containing user names,
   emails or venue information. Do not enable an open unsigned preset.
4. Use separate `merrycircle/dev/covers` and `merrycircle/prod/covers` folders.
   Folder placement must be chosen and signed by the backend, not trusted from
   user input. No automatic paid moderation or AI add-on is needed.
5. Upload the existing `packages/ui/assets/images/photo0.jpg` through `photo3.jpg`
   to a curated folder and record their public IDs. They remain labelled fictional
   illustrations. User-uploaded covers must not inherit that illustration label.
6. When backend support is implemented, add these values to local `server/.env`
   and Render → server service → Environment, then redeploy:

   ```dotenv
   CLOUDINARY_CLOUD_NAME=your_cloud_name
   CLOUDINARY_API_KEY=your_api_key
   CLOUDINARY_API_SECRET=your_api_secret
   CLOUDINARY_UPLOAD_PRESET=merrycircle_covers
   CLOUDINARY_COVER_FOLDER=merrycircle/prod/covers
   ```

   Use the dev folder locally. These are **proposed new backend settings**, not
   settings the current server already reads. Add them to its Settings model and
   `.env.example` as part of that implementation. Keep `.env` private.

7. Send the cloud name, preset name and curated public IDs when ready. Keep the API
   secret in your backend settings. Then connect and test device cover uploads.

## Cloudinary: backend contract to implement

Recommended flow: phone → FastAPI upload authorization → direct image upload to
Cloudinary → FastAPI finalization → attach the asset to the gathering. The file
bytes bypass Render, reducing API RAM, bandwidth and request time. FastAPI owns
authorization, validation, asset records and event changes. Supabase continues to
store PostgreSQL data, not the image files.

Use the official Cloudinary Python SDK to generate upload authorizations and
verify provider results. Add a small `services/media.py`, matching media routes,
schemas, settings, migration and tests following the existing server structure.

Proposed endpoints (under `/api/v1`):

| Endpoint                                 | Responsibility                                                                                                                                                                                                                                                        |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /media/covers/upload-intents`      | Authenticate, apply existing CSRF/origin checks, authorize the draft/event manager, enforce upload rate/quota limits, create a pending asset with an opaque ID, and return the SDK-generated upload parameters, expiry, allowed type/size and Cloudinary URL.         |
| `POST /media/covers/{asset_id}/complete` | Authenticate the same owner, verify the provider asset with the SDK/API, expected public ID, resource type, format, bytes, dimensions and upload intent. Mark READY and return trusted delivery URLs. Never accept an arbitrary user-provided URL as proof of upload. |
| Existing event draft/update routes       | Accept an owned READY cover asset ID (or an existing builtin `photo0`–`photo3`), retain focal coordinates, recheck management rights, and save/publish normally.                                                                                                      |
| `DELETE /media/covers/{asset_id}`        | Optional cleanup for owned unattached assets. Do not delete a shared cover or a cover attached to another event.                                                                                                                                                      |

Add a `cover_assets` table: opaque ID, owner ID, optional event ID, provider public
ID and version, state (PENDING/READY/FAILED), width, height, bytes, format and
timestamps. Store metadata, not image bytes. Keep original filenames out of URLs.
An existing `cover_asset_id` string can reference a builtin or the new asset ID;
the current `EventDraft` schema is a four-value Literal and must be extended with
server ownership validation. Preserve old rows and covers without destructive
backfill. Add trusted `cover_url`, responsive variants and a source/illustration
flag to read schemas, regenerate OpenAPI and frontend types.

Display cards, previews and event covers at **3:2**. Return limited CDN widths
(480, 800, 1200) using Cloudinary `f_auto`/`q_auto`, fixed crop options and a
readable fallback. Use center/automatic crop as the default and show a crop
preview before saving; retain `focal_x`/`focal_y` for the selected focal point.
Generate the chosen focal crop through a server-controlled SDK transformation;
never accept arbitrary transformation strings from clients. Keep transformations
to a small allowlist to control usage. Do not permanently stretch the original.

The next frontend upload step should use a labelled file input, image validation,
3:2 preview, replace/remove controls, upload progress, cancellation and retry.
Only attach the READY ID after server finalization; keep the previous cover on
failure and preserve selection across wizard navigation. Handle camera HEIC
explicitly (supported conversion or a clear JPEG/PNG/WebP message). Clean up
abandoned pending uploads with the existing worker later. Covers must be suitable
for public delivery and contain no private addresses or identity documents.

Verification must include unauthorized asset attachment, spoofed MIME type,
oversize/dimensions, unsupported formats, duplicate completion/retries, revoked
management access, failed upload, focal crop, old builtin covers, quota exhaustion
and cleanup. Do not add image upload delivery to notification jobs.

References: [signed uploads](https://cloudinary.com/documentation/upload_images),
[upload presets](https://cloudinary.com/documentation/upload_presets),
[transformations](https://cloudinary.com/documentation/image_transformations),
[Free plan limits](https://cloudinary.com/documentation/developer_onboarding_faq_free_plan),
[PWA installation](https://web.dev/learn/pwa/installation).

## Verify locally

In `frontend`: `npm run test:mobile` builds the user app and runs the isolated
mobile/PWA suite against mocked APIs, with one Chrome worker. `npm run test:admin`
checks shared-loader regressions. `npm run typecheck` and `npm test` run type and
component checks. Browser screenshots are saved in `.local/screens/mobile`.

In `server`: `.\.venv\Scripts\python.exe -m pytest tests/test_session_lifetime.py -q`
runs session expiry and cookie tests without a database. No local PostgreSQL is
installed or started by any of these checks.
