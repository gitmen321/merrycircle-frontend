# Admin frontend checks

Run `npm run test:admin` for the isolated administration browser suite and
`npm run build:admin` for the administration production build. The browser suite
starts only the admin Vite server and uses one Chrome worker. No backend process
or database is needed. API responses and moderation mutations are synthetic;
these checks never approve, suspend, or change live records.

Coverage includes sign-in and recovery, desktop and phone layouts (320–1920 px),
search focus and debounce, name searches across result pages, host review names,
filters, pagination, Back navigation, all admin sections, readable dates and
amounts, retry states, confirmation dialogs, session expiry, non-admin access,
keyboard entry, enlarged text, reduced motion, and high contrast preferences.
Screenshots are saved under `.local/screens/admin` and failure artifacts under
`test-results` (both ignored by Git).

Admin auth styling is scoped in `apps/admin/src/admin.css`; it prevents the
sidebar grid from constraining sign-in and recovery forms. Admin navigation
effects preserve input focus during query-string changes. Directory filters
wait 300 ms after typing before updating the URL and retain previous results
while fetching. Lists use explicit labelled columns instead of response key
order, including the existing review `display_name` field.

The organizer and review APIs currently search references rather than names.
Their admin-only adapter searches the existing authorized list pages, retaining
status/city filters and cancelling obsolete requests. This is suitable for the
prototype; large directories should eventually use backend name search. No
backend or participant/host frontend code was changed for these fixes.
