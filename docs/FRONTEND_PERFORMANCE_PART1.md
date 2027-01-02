# Frontend performance - Part 1

This change is confined to the frontend. Cloudinary, the FastAPI contract, Supabase, Redis,
server-side image checks, sessions, authorization and booking/gift rules remain in place.
AWS S3/Lambda and Cloudflare hosting are later parts, not deployed features.

## Rendering and discovery

`apps/web/src/App.tsx` keeps the application shell mounted and lazy-loads account, event,
booking, gift, hosting and management routes. A branded loading message and a recoverable
chunk-loading error protect navigation. This is client rendering, not SSR or prerendering.

`useDiscovery.ts` uses TanStack Query infinite queries and the existing `/events?pagination=cursor`
API. Filter parameters and the signed-in viewer are part of the cache key. Cursor pages append;
event IDs are deduplicated and repeated cursors cannot create an endless request loop.
The IntersectionObserver sentinel requests the next page near the bottom; Load more also works
without IntersectionObserver. Failures keep loaded cards available and require an explicit retry.
Only the first page is fetched by explicit refresh; the previous feed remains until that succeeds.
Filters cancel old refresh work and never display results or refresh errors from another scope.
Legacy cursor URLs still open and provide a First results recovery action.

The query cache retains a visited feed for Back navigation and is garbage-collected five minutes
after it becomes inactive. Window focus/reconnection do not refetch an entire loaded cursor chain;
use Refresh or pull down to get a fresh first page. Displayed seats remain informational: the
server always checks current eligibility and capacity during reservation. No browser cache is
an authorization boundary.

`DiscoveryFeed.tsx` preloads the virtual-list chunk when another page is likely. At 40 loaded
items, `VirtualEventFeed.tsx` virtualizes measured rows, using one to three responsive columns,
two overscan rows and a retained focused row. It uses natural window scrolling, preserves
measurement snapshots for Back, and does not impose a fixed card height. Short feeds use normal
HTML lists. The accessible Load more button, list positions and live loaded-count message remain.
Virtualization bounds mounted DOM, not the number of loaded records in an active query.
Admin pagination is unchanged.

The first discovery image and welcome image receive higher priority. Other card images load
lazily. Responsive source selection, explicit image dimensions and stable cover containers reduce
unnecessary downloads and layout shifts. User zoom and font scaling remain supported.

## Cover preparation and upload

- `coverHeader.ts`: inspect bounded JPEG/PNG/WebP headers to reject excessive dimensions before pixel allocation.
- `coverImage.ts`: existing JPEG/PNG/WebP, 8 MiB and 25-megapixel limits, orientation-aware
  decoding, proportional resize to a 2048 px longest edge, and encoding at quality 0.85.
- Photographs prefer WebP, falling back to JPEG if the encoder does not support WebP.
  PNG remains PNG to preserve transparency. Small images are never enlarged.
- Keep the accepted input when re-encoding would be larger. The 2048 px edge is a preparation
  target, not a new server restriction; the backend still validates and generates delivery sizes.
- `coverPreparation.worker.ts` runs image work off the UI thread where supported.
  `coverPreparation.ts` controls cancellation, a worker deadline, termination and browser fallback.
- `CoverPicker.tsx` shows preparation, savings, upload progress and verification. It retains the
  same prepared file and idempotency key across retries. A lost upload response is checked before
  uploading again. The selected event cover changes only after backend verification succeeds.
- Decoded bitmaps, temporary canvas storage and object URLs are released after use. The source
  photo stays on the user's device; the prepared upload is the cover source, not an archival copy.
- Frontend checks are a convenience. They cannot replace the backend's authorization, byte,
  image-format, dimension and ownership checks. No credentials are exposed to the browser.

## Measured build comparison

On this checkout with the same Vite production build:

| JavaScript entry | Before | After |
| --- | ---: | ---: |
| Uncompressed | 414.18 kB | 332.97 kB |
| Gzip | 127.19 kB | 105.17 kB |

This is about 20% less entry JavaScript, not a claim that total JavaScript or page-load time
fell by 20%. Feature chunks download when needed; the virtualizer downloads for growing feeds.
The production virtualization dependency is pinned to `@tanstack/react-virtual` 3.15.7.

## Verification and manual checks

```powershell
npm.cmd run typecheck
npm.cmd test
npm.cmd run test:mobile
npm.cmd run test:admin
npm.cmd run build
```

Browser suites use mocked API responses and one Chrome worker. They do not write cloud test or
production records. Coverage includes immediate shells, errors/retry, automatic and manual cursor
loading, filter changes, refresh, repeated requests, bounded virtual rows, responsive widths,
Back navigation, real image compression, fallback/cancellation, existing upload retries, sign-in,
wizard validation and PWA behavior.

For a manual run, start the existing backend, then:

```powershell
npm.cmd run dev
```

Open `http://localhost:5173/discover` so the Google origin matches local configuration.
With network throttling, verify that headings and skeletons appear while requests wait. Scroll
through multiple pages, open a gathering, return, change filters, and use Refresh. Check an
interrupted next-page request without losing earlier cards. Try a large landscape/portrait photo;
check preparation feedback, preview, focal point and upload retry. Test 320 px and desktop widths,
keyboard access, 200% text scaling and reduced motion. Check physical iPhone/Safari and Android
before rollout; automated desktop Chrome is not a substitute for device testing.

Production uses the existing Vercel web build and environment. No new backend environment,
migration, storage provider or paid service is needed. Merge/deploy only after manual review;
keep the branch independently revertible.

## Verification record (2027-01-02)

- TypeScript: passed; 21 unit tests passed.
- Full mobile/PWA regression run: 45 passed.
- Final performance scenarios in development and production: 20 passed, including the three
  additional cursor-expiry, refresh-race and local-date regressions.
- Admin regression: 15 passed. Both Vercel artifacts passed app/API isolation checks.
- Generated API types and all 193 design-frame mappings reproduced without changes.
- Production scroll transition regression also passed repeated checks after preventing browser
  anchoring to footer controls during feed growth.
- The mobile CI command now includes 58 scenarios: 47 source-browser, 10 production-browser and
  one PWA scenario. All constituent scenarios were exercised locally before commit.
- Browser coverage used installed Chrome. Real Android/iOS device checks remain manual.
