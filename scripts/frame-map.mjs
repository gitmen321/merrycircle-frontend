import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
const source=JSON.parse(readFileSync(new URL('../docs/frame-index.json',import.meta.url),'utf8'));
// Stable IDs, never frame order or a wildcard fallback.
const groups=`
start|/|anonymous|Welcome|public configuration|R|welcome and anonymous navigation
login|/login|anonymous|UserAuthPage|GET /auth/google/config; POST /auth/google/challenge; POST /auth/google/login; GET /auth/session|M|Google-only login safe return path and account-link guidance
signup|/signup -> /login|anonymous|UserAuthRedirect + Google onboarding|POST /auth/google/login|M|inline adult attestation no password form and no admin selection
alog|admin:/login|admin|AdminLogin|POST /admin/auth/login|A|separate cookie and empty credentials
reset sent password|/recovery -> /login|account|UserAuthRedirect|GET /auth/google/config|M|password recovery UI deferred retained backend API and token-free redirect
home homeN homeC|/discover?theme=...|any|Discovery|GET /events|R|theme filter and real count
filter|/discover|any|FilterDialog|GET /events|R|URL filter restoration
xmas nye coffee|/events/:eventId|viewer|EventDetail|GET /events/:eventId|R|theme privacy and real event
share shareN shareC copied customshare|/events/:eventId/share|viewer|ShareDialog|GET /events/:eventId; Clipboard/Share API|F|canonical selected event and copy fallback
aboutnye aboutcoffee venue|/events/:eventId/arrival|viewer|ArrivalPanel|GET /events/:eventId|R|private address serialization
person|/events/:eventId/host|viewer|HostSummary|GET /events/:eventId|R|safe event-context profile no messaging
report reported|/events/:eventId/report|account|ReportForm|POST /events/:eventId/reports|M|correct target and acknowledgement
booking bookN bookC|/events/:eventId/reserve|account|Reservation|POST /events/:eventId/bookings|B|free/paid and last seat
pay payN|/bookings/:bookingId/checkout|owner|SimulatedCheckout|POST /bookings/:bookingId/simulated-checkout|B|server countdown and quote
done doneN doneC|/bookings/:bookingId/confirmation|owner|Confirmation|GET /bookings/:bookingId|F|committed success only
ticket ticketN ticketC private noexchange matchedpass|/bookings/:bookingId|owner|Pass|GET /bookings/:bookingId|R|reference confirmed address gift eligibility
failed expired full cancelled invalid|origin resource route|viewer|BusinessResult|GET current resource|F|failure expiry soldout cancelled invalid
cancel|/bookings/:bookingId|owner|CancelDialog|POST /bookings/:bookingId/cancel|M|deadline refund withdrawal
invite checkaddress|/invitations/redeem|invitee|InvitationReview|POST /invitations/context; POST /invitations/redeem|B|login rotation atomic redemption privacy
plans past|/bookings?period=...|account|BookingList|GET /me/bookings|R|own records and actual dates
rules drawer|/events/:eventId/gifts|viewer|GiftExplanation|GET event; GET gift-status|G|optional deadline and budget
prefs prefs2|/events/:eventId/gifts|confirmed participant|Preferences|PUT gift-enrollment|G|private selected chip states
wait|/events/:eventId/gifts|participant|EnrollmentStatus|GET gift-status|G|manual draw status
leave|/events/:eventId/gifts|participant|LeaveDialog|DELETE gift-enrollment|G|deadline and seat retained
reveal recipient|/events/:eventId/gifts/reveal|giver|PrivateReveal|GET my-recipient on activation|G|no prefetch or shared cache
withdraw issue absent|/events/:eventId/gifts|participant|WithdrawalStatus|POST gift-withdrawal; GET my-recipient|G|mapping preserved and safe notices
inbox|/notifications|account|Inbox|GET/PATCH notifications|R|own inbox and private-free copy
profile editprofile|/profile|account|Profile|GET/PATCH /me|M|allowlisted changes
about|/about|any|About|static content|R|developer contact not login
onboard|/host/setup|account|OrganizerSetup|GET/PUT organizer-profile|M|individual hosts supported
orgnew org orgedit|/organizations/:organizationId?|member|Organization|organization CRUD|M|organization boundary
member membership|/organizations/:organizationId|owner|MemberEditor|membership CRUD|M|organization-wide role and last owner
verify pending approved rejected|/host/review|organizer|DemoReview|organizer-profile; organizer-reviews|M|demo label and resubmission
host events|/host; /host/events|manager|HostDashboard|GET /host/events|R|real owner-specific counts
new newN newC newO|/host/events/:eventId/edit/theme|manager|WizardTheme|POST/PATCH /events|W|four persistent themes
info infoN infoC infoO|/host/events/:eventId/edit/essentials|manager|WizardEssentials|PATCH /events/:eventId|W|preserve identity and fields
time timeN timeC timeO|/host/events/:eventId/edit/schedule|manager|WizardSchedule|PATCH /events/:eventId|W|IANA offsets and deadlines
place placeN placeC placeO|/host/events/:eventId/edit/venue|manager|WizardVenue|PATCH /events/:eventId|W|private directions and permission
seats seatsN seatsC seatsO|/host/events/:eventId/edit/pricing|manager|WizardPricing|PATCH /events/:eventId|W|capacity and zero fees
access accessN accessC accessO|/host/events/:eventId/edit/visibility|manager|WizardVisibility|PATCH /events/:eventId|W|public review gate
gifting giftingN giftingC giftingO|/host/events/:eventId/edit/gifting|manager|WizardGifting|PATCH /events/:eventId|W|optional exchange timing
preview previewN previewC previewO|/host/events/:eventId/edit/review|manager|WizardReview|POST /events/:eventId/publish|W|server publication eligibility
live liveN liveC liveO|/host/events/:eventId|manager|PublishedManagement|GET /events/:eventId|F|actual committed event
cover|wizard essentials|manager|CuratedCover|PATCH /events/:eventId|W|no upload and focal persistence
types privateplace arrival|wizard venue|manager|VenueFields|PATCH /events/:eventId|W|type independent of visibility
public unlisted inviteonly|wizard visibility|manager|VisibilityChoice|PATCH /events/:eventId|W|correct enum and descriptions
giftOff nogift|wizard gifting/review|manager|GiftDisabled|PATCH event; POST publish|W|no stale gift actions
giftOnN giftOnC giftOnO giftconfirmN giftconfirmC giftconfirmO|wizard gifting/review|manager|GiftEnabled|PATCH event; POST publish|W|theme variants not moderation
manage edit change|/host/events/:eventId|manager|ManagementAndWizard|GET/PATCH event|M|version conflict and durable notices
invites makeinvite revoke|/host/events/:eventId/invitations|manager|Invitations|invitation list/create/revoke|M|hashed single-use tokens
guests checkin|/host/events/:eventId/attendees; /check-in|manager|Attendees|GET attendees|R|minimal fields and pagination
admit admitted already|/host/events/:eventId/check-in|manager|CheckInDialog|POST /bookings/:bookingId/check-in|M|authorization duplicate and override
stats|/host/events/:eventId/statistics|manager|Statistics|GET statistics|R|real attendance and zero-fee finance
draw confirmdraw drawn drawstatus|/host/events/:eventId/gifts|manager|DrawManagement|GET gift-status; POST gift-draw|G|locked count and immutable draw
backup spare|no code route in v1|reference|ManualIntervention|existing withdrawal status only|D|no collection/readiness claim
stop stopped|/host/events/:eventId|manager|CancelEventDialog|POST event cancel|M|release refund notify once
admin menu|admin:/; /menu|admin|OverviewAndNavigation|GET admin statistics|A|separate session
organizers|admin:/organizers|admin|Directory|GET admin organizers|A|review separate from suspension
orgs|admin:/organizations|admin|Directory|GET admin organizations|A|actual organization records
aevents|admin:/events|admin|Directory|GET admin events|A|lifecycle and moderation independent
users|admin:/users|admin|Directory|GET admin users|A|minimized fields
abook|admin:/bookings|admin|Directory|GET admin bookings|A|attempts and stored quotes
reviews|admin:/reviews|admin|ReviewQueue|GET admin reviews|A|real pending state
reports|admin:/reports|admin|ReportQueue|GET admin reports|A|open and resolved state
audit|admin:/audit|admin|AuditList|GET admin audit|A|read only and private-free
revenue|admin:/revenue|admin|SimulatedRevenue|GET admin statistics|A|gross not revenue and zero fees
page2 afilter|origin admin directory|admin|PaginationFilters|origin list API|A|preserve directory sort page filters
review reject decision|admin:/reviews/:recordId|admin|ReviewInspection|POST review decision|A|reason stale decision audit
orgdetail|admin:/organizations/:recordId|admin|OrganizationInspection|GET organization detail|A|no impersonation
account|admin:/users/:recordId|admin|AccountInspection|GET user detail|A|no gifts
inspect0 inspect1 inspect2|admin:/events/:recordId|admin|ThemedEventInspection|GET event detail|A|audited private location
record recordN recordC|admin:/bookings/:recordId|admin|BookingInspection|GET booking detail|A|quote payment refund history
suspend hide restore|admin target detail|admin|ModerationDialog|POST suspend/restore|A|same target reason and audit
case resolved|admin:/reports/:recordId|admin|ReportResolution|POST resolve|A|no implicit event change
log|admin:/audit/:recordId|admin|AuditInspection|GET audit detail|A|read only sensitive exclusion
capacity noevents offline denied small few autherror paused loading|origin route|context role|SharedState|origin resource or command|F|each capacity empty offline denied draw auth suspension busy state
suspended restored|origin admin detail|admin|ModerationResult|origin moderation API|A|correct target preserved
theme0 theme1 theme2 theme3 type|documentation only|reference|DesignKit|none|D|tokens fonts icons visual checks
`;
const mapping=new Map();
for(const line of groups.trim().split('\n')){const [ids,...fields]=line.split('|');for(const id of ids.split(' ')){if(mapping.has(id))throw new Error(`Duplicate ${id}`);mapping.set(id,fields);}}
if(source.length!==193||mapping.size!==193||source.some(row=>!mapping.has(row.ID)))throw new Error('Incomplete frame coverage');
const stateText={R:'Skeleton; retry/network/401/403/404; loading/empty/privacy tests',M:'Pending/disabled; validation/conflict/denial; same-key retry/success tests',W:'Saved progress; retained input/version/eligibility errors; back/reload tests',B:'Authoritative quote/countdown; soldout/expiry/suspension; races and replay tests',G:'Status loading/on-demand reveal; deadline/draw/withdrawal errors; privacy/race tests',A:'Directory/row pending; expired admin/stale action errors; access/audit tests',F:'Server-derived feedback; reconcile stale/uncertain result; origin/state tests',D:'Not runtime UI; documented/deferred; no fake functionality test'};
mkdirSync('docs',{recursive:true});
let md='# Design frame implementation map\n\nAll 193 stable IDs; repeated themes are parameterized. Fixture examples are not production data. Contracts below define loading, errors and tests for every row.\n\n';
for(const [key,value]of Object.entries(stateText))md+=`- **${key}**: ${value}.\n`;
md+='\n| Frame | Stable ID | Route | Role | Component | API | State contract | Scenario test |\n|---|---|---|---|---|---|---|---|\n';
for(const row of source)md+=`| ${row.Frame} | ${row.ID} | ${mapping.get(row.ID).join(' | ')} |\n`;
writeFileSync('docs/FRAME_MAP.md',md);
console.log('Mapped all 193 frames with route, role, component, API, loading/error contract, and tests.');
