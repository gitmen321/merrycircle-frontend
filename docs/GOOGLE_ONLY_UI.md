# Google-only user sign-in

The public user app currently shows Google sign-in only. The admin app retains its existing email/password and MFA form. This release changes frontend presentation and routing only: backend APIs, credentials, session rules, authorization, Google proof verification and the age requirement remain intact.

The mobile design uses one centered card with 16px outer gutters, natural scrolling, a readable heading and a single Google entry point. Larger screens add a forest-green welcome panel beside the card. The inline age confirmation has a padded checkbox area and vertically separated, full-width actions. Keyboard focus moves to its heading; text enlargement and accessibility zoom remain available. Google's official button is rerendered to fit when its container changes width without changing the login nonce.

`/signup` and `/recovery/*` redirect to `/login`, keeping only a validated `next` destination; recovery tokens are not forwarded. Welcome and invitation links use the same Google entry point. New Google users confirm 18+ inline after choosing their account; returning linked users skip that step. Missing configuration and provider failures show retry/browse options, without suggesting hidden password forms.

Existing password accounts are never automatically linked by email. An already signed-in user can still connect Google from Profile using the existing password confirmation. A signed-out, unlinked password user sees support guidance. The operator must verify identity through the existing supported process; this frontend change introduces no account-linking bypass or administrative override. Consider this access limitation before rolling out to existing password users.

The password forms are preserved in `apps/shared/Account.tsx` as `PasswordAuthPage` and `RecoveryPage`, for a future email-enabled release. Restore user routing and entry points together when those features return; backend routes were not removed. `AuthPage` selects the app at build time, keeping administrator UI out of the public artifact and Google sign-in out of the admin artifact.

Implementation: `apps/shared/UserAuthPage.tsx`, `apps/shared/GoogleSignIn.tsx`, `apps/web/src/user-auth.css`, and public routes/links in `apps/web/src/App.tsx` and `Events.tsx`. No environment variables or database migration are added by this UI update.

Automated Google browser tests use synthetic provider responses, including new-user onboarding, unchanged linking, expiry, unavailable configuration/script failure, recovery redirects, 320/390/768/1440px layouts and enlarged text. Optional real-backend product journeys establish synthetic user sessions through the retained password API; they do not claim to test live Google consent.

Verification on 2026-12-28: 38 mobile/PWA tests, 15 admin tests and 13 frontend unit tests passed. After the final visual adjustments, all nine Google browser tests passed again. TypeScript, all 193 frame mappings and both isolated production builds passed. The small-phone and desktop layouts were inspected from screenshots using synthetic Google controls; the real provider button is still rendered by Google's SDK. No backend code, production deployment, environment variables or application data were changed.
