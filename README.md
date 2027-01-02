# MerryCircle frontend

![MerryCircle current system design](docs/architecture/images/01-system.png)

[Full-size SVG](docs/architecture/images/01-system.svg) · [Editable Mermaid source](docs/architecture/mermaid/01-system.mmd) · [Packages, tests, deployment split, commands and migrations](docs/STACK_AND_OPERATIONS.md)

The user app currently shows Google-only sign-in, configured by the backend's public `/api/v1/auth/google/config` response. Password registration and recovery screens are hidden; their backend APIs and saved credentials remain intact. Add GOOGLE_CLIENT_ID in the backend only, after migration 0006. No additional Vercel Google variable or client secret is needed. See [Google-only UI and existing-account guidance](docs/GOOGLE_ONLY_UI.md) and the server repository's `docs/GOOGLE_SIGNIN.md` for Console origins, safe linking and rollout. Admin sign-in remains password plus MFA.

Guest discovery now loads cursor pages as you scroll, with an accessible Load more fallback and
virtual rows for long feeds. Hosting, plans, inbox, attendees and admin lists retain their cursor
Previous/Next controls. Cover uploads are prepared in the browser before the existing Cloudinary
upload and verification flow. Host, booking, gift and account routes load separately.
See [Frontend performance Part 1](docs/FRONTEND_PERFORMANCE_PART1.md) for the implementation,
measurements, limits and manual checks. No backend, AWS or hosting migration is required for this update.

Current checkout: `C:\Users\Lenovo\projects\event_organizer\merrycircle-frontend`, alongside `server`.
The backend [Part 2 guide](https://github.com/gitmen321/merrycircle-server/blob/main/docs/PERFORMANCE_PART2.md)
contains the index migration, query measurements, concurrency coverage, and manual checks.

Two mobile-first React applications with shared TypeScript UI and generated API types. Custom Python backend lives in the separate [merrycircle-server](https://github.com/gitmen321/merrycircle-server) repository.

```text
apps/web       Guest and organizer application
apps/admin     Separate administration application
apps/shared    Session/account primitives
packages/ui    Tokens, accessible primitives, licensed fonts, illustrations
packages/api-client  Authoritative OpenAPI snapshot and generated types
tests          Unit and real-browser tests
docs           All 193 stable design-frame mappings
```

## Start locally

Use Node 24 LTS and npm. Keep `merrycircle-frontend/` beside `server/` for the supplied integration scripts.

```powershell
npm ci
npm run dev
```

Open http://localhost:5173 so the browser origin matches the configured Google client. In another terminal:

```powershell
npm run dev:admin
```

Admin: http://127.0.0.1:5174/login. Both Vite servers proxy `/api` to the custom FastAPI server on 8000. Admin sign-in requires its independent password and authenticator/recovery code. Each app has its own Vite dependency cache. No frontend Supabase credentials or API keys are required.

Use your own Google account for manual user-app checks. Synthetic accounts in the server's gitignored `.local/demo-pilot.json` are used through the retained API in optional product-journey tests. They are not hard-coded UI identities, and seeding does not create an administrator. Admin credentials and MFA are enrolled separately by the operator. Google confirms account identity; demo host review does not verify a host's real-world identity or guarantee safety. All payments are explicitly simulated.

## Checks and contract sync

```powershell
npm run typecheck
npm test
npm run build
npm run generate:api
npm run frames
npm run test:e2e
```

API generation uses `packages/api-client/openapi.json`, exported by the backend. From sibling checkouts, update it first:

```powershell
Copy-Item ..\server\openapi.json packages\api-client\openapi.json
npm run generate:api
```

Browser tests use installed Google Chrome, one worker, the local API, and the server's development seed file. They never message people. Auth traces are disabled; screenshots and test artifacts are gitignored. Run them after backend cloud tests to avoid competing for the small free database.

## Design and assets

[FRAME_MAP.md](docs/FRAME_MAP.md) maps every indexed design ID to route, role, component, API, loading/error behavior and scenario test. Repeated themes are parameterized. Fixed example identities/counters/navigation shortcuts are not application logic.

DM Sans and Fraunces are bundled with the supplied SIL Open Font Licenses. Illustrations come from the owner-supplied MerryCircle design package and depict fictional gatherings, not actual attendees. See `public/licenses/` and [asset records](docs/ASSETS.md).

Production builds are separate in `dist/web` and `dist/admin` and must be deployed to separate Vercel projects. Each app uses its own same-origin API proxy and host-only cookies. The user project returns 404 for `/admin` and never packages the admin dashboard.

## Render + Vercel pilot

`npm run build:hosting` packages exactly one app as a Vercel Build Output API artifact in `.vercel/output`. Set `MERRYCIRCLE_APP=web` on the public project and `MERRYCIRCLE_APP=admin` on a second project using the same repository. Both need `MERRYCIRCLE_API_ORIGIN` set to the exact HTTPS Render origin, without a trailing slash. Clear the old Output Directory override. `node scripts/check-hosting.mjs` verifies the built app/API boundaries without deploying. No database or MFA credentials belong in Vercel. See the backend repository's `docs/ADMIN_SECURITY.md` and `docs/GOOGLE_SIGNIN.md` before rollout: the backend must be at migration 0006 and administrator enrollment is required. This frontend UI change introduces no further migration or environment variables.

Follow the [complete setup guide](https://github.com/gitmen321/merrycircle-server/blob/main/docs/HOSTING_RENDER_VERCEL.md) for Render variables, Supabase session-pooler credentials, origin matching, admin promotion and checks before sharing. This prepares configuration; it does not create or deploy cloud services. Free Render sleep delays inbox jobs and initial requests.
