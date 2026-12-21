# Gathering wizard validation

Continue validates the current step before saving or advancing. Required
essentials, schedule, venue, arrival guidance and permission fields have adjacent
red messages, invalid borders and accessible error associations. The first
invalid control receives focus only on an explicit validation attempt; correcting
one error does not move focus to another field while the user is typing.

Publish rechecks every step and returns to the earliest incomplete step, preserving
the entered values and theme. It sends no save/publication mutation until these
checks pass. Backend field errors are mapped to the relevant control where
possible; authorization, stale-version and other operational failures retain the
existing error panel. The server remains authoritative.

Partial drafts can still be saved through Save draft and exit, or when going Back.
The backend may still reject an invalid value or contradictory dates; those errors
are also shown against fields. Optional map, cancellation deadline, accessibility
notes and gifting remain optional according to the existing business rules.

`apps/web/src/wizardValidation.ts` mirrors the server's required publication
fields and timing relationships. Gifting fields are required only when enabled;
gift enrollment may close at the draw time, and the draw must precede event start.
Initial publication requires a future start and booking cutoff. Edits to an
ongoing published event do not incorrectly require a new future start.

`WizardField.tsx` provides wizard-only labels, hints and errors. Admin and other
shared field components remain unchanged. No backend changes, environment
variables, dependencies or migrations are needed.

Coverage: six validator unit tests and eight browser scenarios for missing
essentials, dates, arrival details, permission, map, capacity, optional gifting,
draft save, backend error mapping and successful publication. The mobile suite
also checks existing cover uploads, gift enrollment, navigation and PWA behavior.
