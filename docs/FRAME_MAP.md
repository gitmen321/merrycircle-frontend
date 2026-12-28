# Design frame implementation map

All 193 stable IDs; repeated themes are parameterized. Fixture examples are not production data. Contracts below define loading, errors and tests for every row.

- **R**: Skeleton; retry/network/401/403/404; loading/empty/privacy tests.
- **M**: Pending/disabled; validation/conflict/denial; same-key retry/success tests.
- **W**: Saved progress; retained input/version/eligibility errors; back/reload tests.
- **B**: Authoritative quote/countdown; soldout/expiry/suspension; races and replay tests.
- **G**: Status loading/on-demand reveal; deadline/draw/withdrawal errors; privacy/race tests.
- **A**: Directory/row pending; expired admin/stale action errors; access/audit tests.
- **F**: Server-derived feedback; reconcile stale/uncertain result; origin/state tests.
- **D**: Not runtime UI; documented/deferred; no fake functionality test.

| Frame | Stable ID | Route | Role | Component | API | State contract | Scenario test |
|---|---|---|---|---|---|---|---|
| 1 | start | / | anonymous | Welcome | public configuration | R | welcome and anonymous navigation |
| 2 | login | /login | anonymous | UserAuthPage | GET /auth/google/config; POST /auth/google/challenge; POST /auth/google/login; GET /auth/session | M | Google-only login safe return path and account-link guidance |
| 3 | signup | /signup -> /login | anonymous | UserAuthRedirect + Google onboarding | POST /auth/google/login | M | inline adult attestation no password form and no admin selection |
| 4 | alog | admin:/login | admin | AdminLogin | POST /admin/auth/login | A | separate cookie and empty credentials |
| 5 | reset | /recovery -> /login | account | UserAuthRedirect | GET /auth/google/config | M | password recovery UI deferred retained backend API and token-free redirect |
| 6 | sent | /recovery -> /login | account | UserAuthRedirect | GET /auth/google/config | M | password recovery UI deferred retained backend API and token-free redirect |
| 7 | password | /recovery -> /login | account | UserAuthRedirect | GET /auth/google/config | M | password recovery UI deferred retained backend API and token-free redirect |
| 8 | home | /discover?theme=... | any | Discovery | GET /events | R | theme filter and real count |
| 9 | homeN | /discover?theme=... | any | Discovery | GET /events | R | theme filter and real count |
| 10 | homeC | /discover?theme=... | any | Discovery | GET /events | R | theme filter and real count |
| 11 | filter | /discover | any | FilterDialog | GET /events | R | URL filter restoration |
| 12 | xmas | /events/:eventId | viewer | EventDetail | GET /events/:eventId | R | theme privacy and real event |
| 13 | share | /events/:eventId/share | viewer | ShareDialog | GET /events/:eventId; Clipboard/Share API | F | canonical selected event and copy fallback |
| 14 | nye | /events/:eventId | viewer | EventDetail | GET /events/:eventId | R | theme privacy and real event |
| 15 | shareN | /events/:eventId/share | viewer | ShareDialog | GET /events/:eventId; Clipboard/Share API | F | canonical selected event and copy fallback |
| 16 | aboutnye | /events/:eventId/arrival | viewer | ArrivalPanel | GET /events/:eventId | R | private address serialization |
| 17 | coffee | /events/:eventId | viewer | EventDetail | GET /events/:eventId | R | theme privacy and real event |
| 18 | shareC | /events/:eventId/share | viewer | ShareDialog | GET /events/:eventId; Clipboard/Share API | F | canonical selected event and copy fallback |
| 19 | aboutcoffee | /events/:eventId/arrival | viewer | ArrivalPanel | GET /events/:eventId | R | private address serialization |
| 20 | copied | /events/:eventId/share | viewer | ShareDialog | GET /events/:eventId; Clipboard/Share API | F | canonical selected event and copy fallback |
| 21 | person | /events/:eventId/host | viewer | HostSummary | GET /events/:eventId | R | safe event-context profile no messaging |
| 22 | venue | /events/:eventId/arrival | viewer | ArrivalPanel | GET /events/:eventId | R | private address serialization |
| 23 | report | /events/:eventId/report | account | ReportForm | POST /events/:eventId/reports | M | correct target and acknowledgement |
| 24 | reported | /events/:eventId/report | account | ReportForm | POST /events/:eventId/reports | M | correct target and acknowledgement |
| 25 | booking | /events/:eventId/reserve | account | Reservation | POST /events/:eventId/bookings | B | free/paid and last seat |
| 26 | pay | /bookings/:bookingId/checkout | owner | SimulatedCheckout | POST /bookings/:bookingId/simulated-checkout | B | server countdown and quote |
| 27 | done | /bookings/:bookingId/confirmation | owner | Confirmation | GET /bookings/:bookingId | F | committed success only |
| 28 | ticket | /bookings/:bookingId | owner | Pass | GET /bookings/:bookingId | R | reference confirmed address gift eligibility |
| 29 | bookN | /events/:eventId/reserve | account | Reservation | POST /events/:eventId/bookings | B | free/paid and last seat |
| 30 | payN | /bookings/:bookingId/checkout | owner | SimulatedCheckout | POST /bookings/:bookingId/simulated-checkout | B | server countdown and quote |
| 31 | doneN | /bookings/:bookingId/confirmation | owner | Confirmation | GET /bookings/:bookingId | F | committed success only |
| 32 | ticketN | /bookings/:bookingId | owner | Pass | GET /bookings/:bookingId | R | reference confirmed address gift eligibility |
| 33 | bookC | /events/:eventId/reserve | account | Reservation | POST /events/:eventId/bookings | B | free/paid and last seat |
| 34 | doneC | /bookings/:bookingId/confirmation | owner | Confirmation | GET /bookings/:bookingId | F | committed success only |
| 35 | ticketC | /bookings/:bookingId | owner | Pass | GET /bookings/:bookingId | R | reference confirmed address gift eligibility |
| 36 | failed | origin resource route | viewer | BusinessResult | GET current resource | F | failure expiry soldout cancelled invalid |
| 37 | expired | origin resource route | viewer | BusinessResult | GET current resource | F | failure expiry soldout cancelled invalid |
| 38 | full | origin resource route | viewer | BusinessResult | GET current resource | F | failure expiry soldout cancelled invalid |
| 39 | cancelled | origin resource route | viewer | BusinessResult | GET current resource | F | failure expiry soldout cancelled invalid |
| 40 | invalid | origin resource route | viewer | BusinessResult | GET current resource | F | failure expiry soldout cancelled invalid |
| 41 | cancel | /bookings/:bookingId | owner | CancelDialog | POST /bookings/:bookingId/cancel | M | deadline refund withdrawal |
| 42 | invite | /invitations/redeem | invitee | InvitationReview | POST /invitations/context; POST /invitations/redeem | B | login rotation atomic redemption privacy |
| 43 | private | /bookings/:bookingId | owner | Pass | GET /bookings/:bookingId | R | reference confirmed address gift eligibility |
| 44 | plans | /bookings?period=... | account | BookingList | GET /me/bookings | R | own records and actual dates |
| 45 | past | /bookings?period=... | account | BookingList | GET /me/bookings | R | own records and actual dates |
| 46 | rules | /events/:eventId/gifts | viewer | GiftExplanation | GET event; GET gift-status | G | optional deadline and budget |
| 47 | prefs | /events/:eventId/gifts | confirmed participant | Preferences | PUT gift-enrollment | G | private selected chip states |
| 48 | prefs2 | /events/:eventId/gifts | confirmed participant | Preferences | PUT gift-enrollment | G | private selected chip states |
| 49 | wait | /events/:eventId/gifts | participant | EnrollmentStatus | GET gift-status | G | manual draw status |
| 50 | leave | /events/:eventId/gifts | participant | LeaveDialog | DELETE gift-enrollment | G | deadline and seat retained |
| 51 | reveal | /events/:eventId/gifts/reveal | giver | PrivateReveal | GET my-recipient on activation | G | no prefetch or shared cache |
| 52 | recipient | /events/:eventId/gifts/reveal | giver | PrivateReveal | GET my-recipient on activation | G | no prefetch or shared cache |
| 53 | withdraw | /events/:eventId/gifts | participant | WithdrawalStatus | POST gift-withdrawal; GET my-recipient | G | mapping preserved and safe notices |
| 54 | issue | /events/:eventId/gifts | participant | WithdrawalStatus | POST gift-withdrawal; GET my-recipient | G | mapping preserved and safe notices |
| 55 | absent | /events/:eventId/gifts | participant | WithdrawalStatus | POST gift-withdrawal; GET my-recipient | G | mapping preserved and safe notices |
| 56 | inbox | /notifications | account | Inbox | GET/PATCH notifications | R | own inbox and private-free copy |
| 57 | profile | /profile | account | Profile | GET/PATCH /me | M | allowlisted changes |
| 58 | about | /about | any | About | static content | R | developer contact not login |
| 59 | editprofile | /profile | account | Profile | GET/PATCH /me | M | allowlisted changes |
| 60 | onboard | /host/setup | account | OrganizerSetup | GET/PUT organizer-profile | M | individual hosts supported |
| 61 | orgnew | /organizations/:organizationId? | member | Organization | organization CRUD | M | organization boundary |
| 62 | org | /organizations/:organizationId? | member | Organization | organization CRUD | M | organization boundary |
| 63 | orgedit | /organizations/:organizationId? | member | Organization | organization CRUD | M | organization boundary |
| 64 | member | /organizations/:organizationId | owner | MemberEditor | membership CRUD | M | organization-wide role and last owner |
| 65 | membership | /organizations/:organizationId | owner | MemberEditor | membership CRUD | M | organization-wide role and last owner |
| 66 | verify | /host/review | organizer | DemoReview | organizer-profile; organizer-reviews | M | demo label and resubmission |
| 67 | pending | /host/review | organizer | DemoReview | organizer-profile; organizer-reviews | M | demo label and resubmission |
| 68 | approved | /host/review | organizer | DemoReview | organizer-profile; organizer-reviews | M | demo label and resubmission |
| 69 | rejected | /host/review | organizer | DemoReview | organizer-profile; organizer-reviews | M | demo label and resubmission |
| 70 | host | /host; /host/events | manager | HostDashboard | GET /host/events | R | real owner-specific counts |
| 71 | events | /host; /host/events | manager | HostDashboard | GET /host/events | R | real owner-specific counts |
| 72 | new | /host/events/:eventId/edit/theme | manager | WizardTheme | POST/PATCH /events | W | four persistent themes |
| 73 | info | /host/events/:eventId/edit/essentials | manager | WizardEssentials | PATCH /events/:eventId | W | preserve identity and fields |
| 74 | time | /host/events/:eventId/edit/schedule | manager | WizardSchedule | PATCH /events/:eventId | W | IANA offsets and deadlines |
| 75 | place | /host/events/:eventId/edit/venue | manager | WizardVenue | PATCH /events/:eventId | W | private directions and permission |
| 76 | seats | /host/events/:eventId/edit/pricing | manager | WizardPricing | PATCH /events/:eventId | W | capacity and zero fees |
| 77 | access | /host/events/:eventId/edit/visibility | manager | WizardVisibility | PATCH /events/:eventId | W | public review gate |
| 78 | gifting | /host/events/:eventId/edit/gifting | manager | WizardGifting | PATCH /events/:eventId | W | optional exchange timing |
| 79 | preview | /host/events/:eventId/edit/review | manager | WizardReview | POST /events/:eventId/publish | W | server publication eligibility |
| 80 | live | /host/events/:eventId | manager | PublishedManagement | GET /events/:eventId | F | actual committed event |
| 81 | newN | /host/events/:eventId/edit/theme | manager | WizardTheme | POST/PATCH /events | W | four persistent themes |
| 82 | infoN | /host/events/:eventId/edit/essentials | manager | WizardEssentials | PATCH /events/:eventId | W | preserve identity and fields |
| 83 | timeN | /host/events/:eventId/edit/schedule | manager | WizardSchedule | PATCH /events/:eventId | W | IANA offsets and deadlines |
| 84 | placeN | /host/events/:eventId/edit/venue | manager | WizardVenue | PATCH /events/:eventId | W | private directions and permission |
| 85 | seatsN | /host/events/:eventId/edit/pricing | manager | WizardPricing | PATCH /events/:eventId | W | capacity and zero fees |
| 86 | accessN | /host/events/:eventId/edit/visibility | manager | WizardVisibility | PATCH /events/:eventId | W | public review gate |
| 87 | giftingN | /host/events/:eventId/edit/gifting | manager | WizardGifting | PATCH /events/:eventId | W | optional exchange timing |
| 88 | previewN | /host/events/:eventId/edit/review | manager | WizardReview | POST /events/:eventId/publish | W | server publication eligibility |
| 89 | liveN | /host/events/:eventId | manager | PublishedManagement | GET /events/:eventId | F | actual committed event |
| 90 | newC | /host/events/:eventId/edit/theme | manager | WizardTheme | POST/PATCH /events | W | four persistent themes |
| 91 | infoC | /host/events/:eventId/edit/essentials | manager | WizardEssentials | PATCH /events/:eventId | W | preserve identity and fields |
| 92 | timeC | /host/events/:eventId/edit/schedule | manager | WizardSchedule | PATCH /events/:eventId | W | IANA offsets and deadlines |
| 93 | placeC | /host/events/:eventId/edit/venue | manager | WizardVenue | PATCH /events/:eventId | W | private directions and permission |
| 94 | seatsC | /host/events/:eventId/edit/pricing | manager | WizardPricing | PATCH /events/:eventId | W | capacity and zero fees |
| 95 | accessC | /host/events/:eventId/edit/visibility | manager | WizardVisibility | PATCH /events/:eventId | W | public review gate |
| 96 | giftingC | /host/events/:eventId/edit/gifting | manager | WizardGifting | PATCH /events/:eventId | W | optional exchange timing |
| 97 | previewC | /host/events/:eventId/edit/review | manager | WizardReview | POST /events/:eventId/publish | W | server publication eligibility |
| 98 | liveC | /host/events/:eventId | manager | PublishedManagement | GET /events/:eventId | F | actual committed event |
| 99 | newO | /host/events/:eventId/edit/theme | manager | WizardTheme | POST/PATCH /events | W | four persistent themes |
| 100 | infoO | /host/events/:eventId/edit/essentials | manager | WizardEssentials | PATCH /events/:eventId | W | preserve identity and fields |
| 101 | timeO | /host/events/:eventId/edit/schedule | manager | WizardSchedule | PATCH /events/:eventId | W | IANA offsets and deadlines |
| 102 | placeO | /host/events/:eventId/edit/venue | manager | WizardVenue | PATCH /events/:eventId | W | private directions and permission |
| 103 | seatsO | /host/events/:eventId/edit/pricing | manager | WizardPricing | PATCH /events/:eventId | W | capacity and zero fees |
| 104 | accessO | /host/events/:eventId/edit/visibility | manager | WizardVisibility | PATCH /events/:eventId | W | public review gate |
| 105 | giftingO | /host/events/:eventId/edit/gifting | manager | WizardGifting | PATCH /events/:eventId | W | optional exchange timing |
| 106 | previewO | /host/events/:eventId/edit/review | manager | WizardReview | POST /events/:eventId/publish | W | server publication eligibility |
| 107 | liveO | /host/events/:eventId | manager | PublishedManagement | GET /events/:eventId | F | actual committed event |
| 108 | customshare | /events/:eventId/share | viewer | ShareDialog | GET /events/:eventId; Clipboard/Share API | F | canonical selected event and copy fallback |
| 109 | cover | wizard essentials | manager | CuratedCover | PATCH /events/:eventId | W | no upload and focal persistence |
| 110 | types | wizard venue | manager | VenueFields | PATCH /events/:eventId | W | type independent of visibility |
| 111 | privateplace | wizard venue | manager | VenueFields | PATCH /events/:eventId | W | type independent of visibility |
| 112 | arrival | wizard venue | manager | VenueFields | PATCH /events/:eventId | W | type independent of visibility |
| 113 | public | wizard visibility | manager | VisibilityChoice | PATCH /events/:eventId | W | correct enum and descriptions |
| 114 | unlisted | wizard visibility | manager | VisibilityChoice | PATCH /events/:eventId | W | correct enum and descriptions |
| 115 | inviteonly | wizard visibility | manager | VisibilityChoice | PATCH /events/:eventId | W | correct enum and descriptions |
| 116 | giftOff | wizard gifting/review | manager | GiftDisabled | PATCH event; POST publish | W | no stale gift actions |
| 117 | nogift | wizard gifting/review | manager | GiftDisabled | PATCH event; POST publish | W | no stale gift actions |
| 118 | manage | /host/events/:eventId | manager | ManagementAndWizard | GET/PATCH event | M | version conflict and durable notices |
| 119 | edit | /host/events/:eventId | manager | ManagementAndWizard | GET/PATCH event | M | version conflict and durable notices |
| 120 | change | /host/events/:eventId | manager | ManagementAndWizard | GET/PATCH event | M | version conflict and durable notices |
| 121 | invites | /host/events/:eventId/invitations | manager | Invitations | invitation list/create/revoke | M | hashed single-use tokens |
| 122 | makeinvite | /host/events/:eventId/invitations | manager | Invitations | invitation list/create/revoke | M | hashed single-use tokens |
| 123 | revoke | /host/events/:eventId/invitations | manager | Invitations | invitation list/create/revoke | M | hashed single-use tokens |
| 124 | guests | /host/events/:eventId/attendees; /check-in | manager | Attendees | GET attendees | R | minimal fields and pagination |
| 125 | checkin | /host/events/:eventId/attendees; /check-in | manager | Attendees | GET attendees | R | minimal fields and pagination |
| 126 | admit | /host/events/:eventId/check-in | manager | CheckInDialog | POST /bookings/:bookingId/check-in | M | authorization duplicate and override |
| 127 | admitted | /host/events/:eventId/check-in | manager | CheckInDialog | POST /bookings/:bookingId/check-in | M | authorization duplicate and override |
| 128 | already | /host/events/:eventId/check-in | manager | CheckInDialog | POST /bookings/:bookingId/check-in | M | authorization duplicate and override |
| 129 | stats | /host/events/:eventId/statistics | manager | Statistics | GET statistics | R | real attendance and zero-fee finance |
| 130 | draw | /host/events/:eventId/gifts | manager | DrawManagement | GET gift-status; POST gift-draw | G | locked count and immutable draw |
| 131 | confirmdraw | /host/events/:eventId/gifts | manager | DrawManagement | GET gift-status; POST gift-draw | G | locked count and immutable draw |
| 132 | drawn | /host/events/:eventId/gifts | manager | DrawManagement | GET gift-status; POST gift-draw | G | locked count and immutable draw |
| 133 | drawstatus | /host/events/:eventId/gifts | manager | DrawManagement | GET gift-status; POST gift-draw | G | locked count and immutable draw |
| 134 | backup | no code route in v1 | reference | ManualIntervention | existing withdrawal status only | D | no collection/readiness claim |
| 135 | spare | no code route in v1 | reference | ManualIntervention | existing withdrawal status only | D | no collection/readiness claim |
| 136 | stop | /host/events/:eventId | manager | CancelEventDialog | POST event cancel | M | release refund notify once |
| 137 | stopped | /host/events/:eventId | manager | CancelEventDialog | POST event cancel | M | release refund notify once |
| 138 | admin | admin:/; /menu | admin | OverviewAndNavigation | GET admin statistics | A | separate session |
| 139 | menu | admin:/; /menu | admin | OverviewAndNavigation | GET admin statistics | A | separate session |
| 140 | organizers | admin:/organizers | admin | Directory | GET admin organizers | A | review separate from suspension |
| 141 | orgs | admin:/organizations | admin | Directory | GET admin organizations | A | actual organization records |
| 142 | aevents | admin:/events | admin | Directory | GET admin events | A | lifecycle and moderation independent |
| 143 | users | admin:/users | admin | Directory | GET admin users | A | minimized fields |
| 144 | abook | admin:/bookings | admin | Directory | GET admin bookings | A | attempts and stored quotes |
| 145 | reviews | admin:/reviews | admin | ReviewQueue | GET admin reviews | A | real pending state |
| 146 | reports | admin:/reports | admin | ReportQueue | GET admin reports | A | open and resolved state |
| 147 | audit | admin:/audit | admin | AuditList | GET admin audit | A | read only and private-free |
| 148 | page2 | origin admin directory | admin | PaginationFilters | origin list API | A | preserve directory sort page filters |
| 149 | afilter | origin admin directory | admin | PaginationFilters | origin list API | A | preserve directory sort page filters |
| 150 | review | admin:/reviews/:recordId | admin | ReviewInspection | POST review decision | A | reason stale decision audit |
| 151 | reject | admin:/reviews/:recordId | admin | ReviewInspection | POST review decision | A | reason stale decision audit |
| 152 | decision | admin:/reviews/:recordId | admin | ReviewInspection | POST review decision | A | reason stale decision audit |
| 153 | orgdetail | admin:/organizations/:recordId | admin | OrganizationInspection | GET organization detail | A | no impersonation |
| 154 | account | admin:/users/:recordId | admin | AccountInspection | GET user detail | A | no gifts |
| 155 | inspect0 | admin:/events/:recordId | admin | ThemedEventInspection | GET event detail | A | audited private location |
| 156 | record | admin:/bookings/:recordId | admin | BookingInspection | GET booking detail | A | quote payment refund history |
| 157 | inspect1 | admin:/events/:recordId | admin | ThemedEventInspection | GET event detail | A | audited private location |
| 158 | recordN | admin:/bookings/:recordId | admin | BookingInspection | GET booking detail | A | quote payment refund history |
| 159 | inspect2 | admin:/events/:recordId | admin | ThemedEventInspection | GET event detail | A | audited private location |
| 160 | recordC | admin:/bookings/:recordId | admin | BookingInspection | GET booking detail | A | quote payment refund history |
| 161 | suspend | admin target detail | admin | ModerationDialog | POST suspend/restore | A | same target reason and audit |
| 162 | hide | admin target detail | admin | ModerationDialog | POST suspend/restore | A | same target reason and audit |
| 163 | restore | admin target detail | admin | ModerationDialog | POST suspend/restore | A | same target reason and audit |
| 164 | case | admin:/reports/:recordId | admin | ReportResolution | POST resolve | A | no implicit event change |
| 165 | log | admin:/audit/:recordId | admin | AuditInspection | GET audit detail | A | read only sensitive exclusion |
| 166 | revenue | admin:/revenue | admin | SimulatedRevenue | GET admin statistics | A | gross not revenue and zero fees |
| 167 | capacity | origin route | context role | SharedState | origin resource or command | F | each capacity empty offline denied draw auth suspension busy state |
| 168 | noevents | origin route | context role | SharedState | origin resource or command | F | each capacity empty offline denied draw auth suspension busy state |
| 169 | offline | origin route | context role | SharedState | origin resource or command | F | each capacity empty offline denied draw auth suspension busy state |
| 170 | denied | origin route | context role | SharedState | origin resource or command | F | each capacity empty offline denied draw auth suspension busy state |
| 171 | small | origin route | context role | SharedState | origin resource or command | F | each capacity empty offline denied draw auth suspension busy state |
| 172 | few | origin route | context role | SharedState | origin resource or command | F | each capacity empty offline denied draw auth suspension busy state |
| 173 | autherror | origin route | context role | SharedState | origin resource or command | F | each capacity empty offline denied draw auth suspension busy state |
| 174 | paused | origin route | context role | SharedState | origin resource or command | F | each capacity empty offline denied draw auth suspension busy state |
| 175 | loading | origin route | context role | SharedState | origin resource or command | F | each capacity empty offline denied draw auth suspension busy state |
| 176 | theme0 | documentation only | reference | DesignKit | none | D | tokens fonts icons visual checks |
| 177 | theme1 | documentation only | reference | DesignKit | none | D | tokens fonts icons visual checks |
| 178 | theme2 | documentation only | reference | DesignKit | none | D | tokens fonts icons visual checks |
| 179 | theme3 | documentation only | reference | DesignKit | none | D | tokens fonts icons visual checks |
| 180 | type | documentation only | reference | DesignKit | none | D | tokens fonts icons visual checks |
| 181 | noexchange | /bookings/:bookingId | owner | Pass | GET /bookings/:bookingId | R | reference confirmed address gift eligibility |
| 182 | matchedpass | /bookings/:bookingId | owner | Pass | GET /bookings/:bookingId | R | reference confirmed address gift eligibility |
| 183 | drawer | /events/:eventId/gifts | viewer | GiftExplanation | GET event; GET gift-status | G | optional deadline and budget |
| 184 | checkaddress | /invitations/redeem | invitee | InvitationReview | POST /invitations/context; POST /invitations/redeem | B | login rotation atomic redemption privacy |
| 185 | resolved | admin:/reports/:recordId | admin | ReportResolution | POST resolve | A | no implicit event change |
| 186 | suspended | origin admin detail | admin | ModerationResult | origin moderation API | A | correct target preserved |
| 187 | restored | origin admin detail | admin | ModerationResult | origin moderation API | A | correct target preserved |
| 188 | giftOnN | wizard gifting/review | manager | GiftEnabled | PATCH event; POST publish | W | theme variants not moderation |
| 189 | giftconfirmN | wizard gifting/review | manager | GiftEnabled | PATCH event; POST publish | W | theme variants not moderation |
| 190 | giftOnC | wizard gifting/review | manager | GiftEnabled | PATCH event; POST publish | W | theme variants not moderation |
| 191 | giftconfirmC | wizard gifting/review | manager | GiftEnabled | PATCH event; POST publish | W | theme variants not moderation |
| 192 | giftOnO | wizard gifting/review | manager | GiftEnabled | PATCH event; POST publish | W | theme variants not moderation |
| 193 | giftconfirmO | wizard gifting/review | manager | GiftEnabled | PATCH event; POST publish | W | theme variants not moderation |
