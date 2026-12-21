import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  CalendarDays,
  Gift,
  MapPin,
  Share2,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { api, type Event } from "../../../packages/api-client/src/client";
import {
  Back,
  Badge,
  Button,
  date,
  DemoBadge,
  Dialog,
  ErrorPanel,
  EventPhoto,
  Field,
  Loading,
  money,
  Notice,
  ThemeScope,
} from "../../../packages/ui/src";
import { useAction, useSession } from "../../shared/session";

export const useEvent = (id?: string) =>
  useQuery({
    queryKey: ["event", id],
    queryFn: () => api<Event>(`/events/${id}`),
    enabled: !!id,
    refetchOnWindowFocus: "always",
  });
export function EventPage({
  arrival = false,
  hostInfo = false,
  shareInitially = false,
}: {
  arrival?: boolean;
  hostInfo?: boolean;
  shareInitially?: boolean;
}) {
  const { eventId } = useParams();
  const query = useEvent(eventId);
  const [share, setShare] = useState(shareInitially),
    [copied, setCopied] = useState(false),
    [copyError, setCopyError] = useState("");
  if (query.isPending)
    return (
      <main className="container">
        <Loading />
      </main>
    );
  if (query.error)
    return (
      <main className="container narrow">
        <Back to="/discover" />
        <ErrorPanel error={query.error} retry={() => query.refetch()} />
      </main>
    );
  const event = query.data!;
  const link = new URL(`/events/${event.id}`, location.origin).href;
  const canBook =
    event.status === "PUBLISHED" &&
    !event.suspended &&
    event.available_seats > 0 &&
    !!event.booking_deadline &&
    new Date(event.booking_deadline) > new Date(event.server_time);
  return (
    <ThemeScope theme={event.theme}>
      <main className="container" tabIndex={-1}>
        <div className="row">
          <Back to="/discover" label="Explore" />
          <button
            className="icon-button"
            aria-label="Share gathering"
            onClick={() => setShare(true)}
          >
            <Share2 size={19} />
          </button>
        </div>
        {!arrival && !hostInfo && (
          <div className="event-hero">
            <EventPhoto event={event} />
          </div>
        )}
        <div className="detail-layout">
          <div className="detail-main">
            <div className="event-heading">
              <div className="badge-row">
                <Badge>{event.category.replace("_", " ")}</Badge>
                {event.gift_enabled && (
                  <Badge>
                    <Gift size={13} />
                    Optional gift exchange
                  </Badge>
                )}
                {event.demo_verified && <DemoBadge />}
              </div>
              <h1>{event.title}</h1>
              <p className="muted">
                Hosted by {event.host_name} · {event.city}
              </p>
            </div>
            {event.suspended && (
              <Notice tone="warning">
                This listing is paused while the team reviews it. New bookings
                and check-in are unavailable.
              </Notice>
            )}
            {event.status !== "PUBLISHED" && (
              <Notice tone="warning">
                This gathering is {event.status.toLowerCase()}.
              </Notice>
            )}
            <div className="info-line">
              <CalendarDays size={22} />
              <p>
                <strong>{date(event.starts_at, event.timezone)}</strong>
                <br />
                <small>
                  Until {date(event.ends_at, event.timezone)} · {event.timezone}
                </small>
              </p>
            </div>
            <div className="info-line">
              <MapPin size={22} />
              <p>
                <strong>
                  {event.venue.address_hidden
                    ? "Private venue"
                    : event.venue.name}
                </strong>
                <br />
                <small>
                  {event.venue.general_area || event.city}
                  {event.venue.address_hidden
                    ? " · Exact address after confirmation"
                    : ""}
                </small>
              </p>
            </div>
            <section>
              <h2>A little about this circle.</h2>
              <p>{event.description}</p>
            </section>
            <section>
              <h2>Your first ten minutes.</h2>
              <p>
                {event.arrival_overview ||
                  "The host is still adding arrival guidance."}
              </p>
              <div className="info-line">
                <UserRound size={22} />
                <p>
                  <strong>
                    {event.greeter_label || "Greeting details to come"}
                  </strong>
                  <br />
                  <small>Your greeting contact at the gathering.</small>
                </p>
              </div>
            </section>
            <section>
              <h2>Getting there.</h2>
              {event.venue.address_hidden ? (
                <Notice>
                  Keep it private. Exact directions appear in your confirmed
                  pass.
                </Notice>
              ) : (
                <>
                  <p>
                    <strong>{event.venue.name}</strong>
                    <br />
                    {event.venue.address}
                  </p>
                  <p>{event.venue.arrival_instructions}</p>
                  {event.venue.map_link && (
                    <a
                      className="inline-link"
                      href={event.venue.map_link}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Open directions
                    </a>
                  )}
                </>
              )}
              <p className="small">
                {event.venue.accessibility ||
                  "Ask the host about accessibility at arrival."}
              </p>
              <Badge>
                {event.venue.venue_type.replaceAll("_", " ").toLowerCase()}
              </Badge>
            </section>
            {event.gift_enabled && (
              <section>
                <h2>A small surprise. A first hello.</h2>
                <p>{event.gift_instructions}</p>
                <p>
                  Optional gift exchange · up to{" "}
                  {money(event.gift_budget_paise)} per gift. The gift budget is
                  separate from your ticket.
                </p>
                <small>
                  Join by {date(event.gift_opt_in_deadline, event.timezone)}.
                  The host can draw after{" "}
                  {date(event.planned_draw_time, event.timezone)}.
                </small>
              </section>
            )}
            <section>
              <h2>Meet your host.</h2>
              <p>{event.host_description}</p>
              {event.demo_verified && <DemoBadge />}
              <p className="small muted" style={{ marginTop: 12 }}>
                Demo review does not confirm identity or guarantee safety. Venue
                details and host review are separate.
              </p>
              <Link
                className="inline-link small"
                to={`/events/${event.id}/report`}
              >
                Report a concern
              </Link>
            </section>
          </div>
          <aside className="booking-summary">
            <div className="eyebrow">One seat. New possibilities.</div>
            <h2>
              {event.ticket_price_paise
                ? money(event.ticket_price_paise)
                : "A free gathering"}
            </h2>
            <p className="small muted">
              {event.available_seats} seats available · one per account
            </p>
            <hr />
            <div className="price-line">
              <span>Ticket</span>
              <strong>{money(event.ticket_price_paise)}</strong>
            </div>
            <div className="price-line">
              <span>Platform fee</span>
              <strong>
                {money(
                  Math.round(
                    (event.ticket_price_paise * event.platform_fee_bps) / 10000,
                  ),
                )}
              </strong>
            </div>
            <p className="small">
              {event.visibility === "INVITE_ONLY"
                ? "Your redeemed invitation gives access; your seat is reserved only when booking succeeds."
                : "Come as you are. You don’t need to bring a friend."}
            </p>
            <Link
              to={canBook ? `/events/${event.id}/reserve` : "#"}
              className={`button ${canBook ? "primary" : "secondary"}`}
              aria-disabled={!canBook}
              onClick={(e) => {
                if (!canBook) e.preventDefault();
              }}
            >
              {canBook
                ? "Save me a seat"
                : event.available_seats === 0
                  ? "This gathering is full"
                  : "Bookings unavailable"}
              {canBook && <ArrowRight size={18} />}
            </Link>
            <p className="small muted" style={{ marginTop: 15 }}>
              Simulation only. No real money changes hands.
            </p>
            {event.can_manage && (
              <Link
                className="inline-link small"
                to={`/host/events/${event.id}`}
              >
                Manage this gathering
              </Link>
            )}
          </aside>
        </div>
        {share && (
          <Dialog
            title="Share a little possibility."
            onClose={() => setShare(false)}
          >
            <p>
              {event.visibility === "INVITE_ONLY"
                ? "Create a single-use invitation from the host dashboard to invite someone. This listing link alone does not grant access."
                : "Anyone holding an unlisted link can forward it. Private address details stay protected."}
            </p>
            <Field label="Gathering link">
              <input readOnly value={link} onFocus={(e) => e.target.select()} />
            </Field>
            <Button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(link);
                  setCopied(true);
                } catch {
                  setCopyError(
                    "Copy is unavailable. Select the link above and copy it manually.",
                  );
                }
              }}
            >
              {copied ? "Link copied" : "Copy link"}
              <Share2 size={16} />
            </Button>
            {navigator.share && (
              <Button
                variant="secondary"
                onClick={() => {
                  void navigator
                    .share({ title: event.title, url: link })
                    .catch(() => {});
                }}
              >
                Share
              </Button>
            )}
            {copyError && <Notice>{copyError}</Notice>}
          </Dialog>
        )}
      </main>
    </ThemeScope>
  );
}

export function ReportPage() {
  const { eventId } = useParams();
  const [category, setCategory] = useState("venue"),
    [description, setDescription] = useState("");
  const query = useEvent(eventId);
  const mutation = useAction(`/events/${eventId}/reports`);
  return (
    <main className="container narrow" tabIndex={-1}>
      <Back to={`/events/${eventId}`} />
      <h1>Tell us what’s wrong.</h1>
      <p className="muted">
        The platform team will review your concern about{" "}
        {query.data?.title || "this gathering"}.
      </p>
      {mutation.isSuccess ? (
        <Notice tone="success">
          Report received. Thank you for helping the circle.
        </Notice>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate({ category, description });
          }}
        >
          <Field label="Concern">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="venue">Venue details</option>
              <option value="description">Event description</option>
              <option value="conduct">Conduct</option>
              <option value="other">Something else</option>
            </select>
          </Field>
          <Field label="What should we know?">
            <textarea
              minLength={10}
              maxLength={2000}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </Field>
          <Button pending={mutation.isPending}>Send report</Button>
          {mutation.error && <ErrorPanel error={mutation.error} />}
        </form>
      )}
    </main>
  );
}

export function InvitationPage() {
  const { session } = useSession();
  const navigate = useNavigate();
  const [ready, setReady] = useState(session.pending_invitation),
    [error, setError] = useState<unknown>(null);
  const started = useRef(false);
  const redeem = useAction<{ id: string }>(
    "/invitations/redeem",
    "POST",
    (result) => navigate(`/events/${result.id}/reserve`, { replace: true }),
  );
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const fragment = new URLSearchParams(location.hash.slice(1));
    const token = fragment.get("token");
    if (token) {
      history.replaceState(
        history.state,
        "",
        location.pathname + location.search,
      );
      void api("/invitations/context", "POST", { token })
        .then(() => setReady(true))
        .catch(setError);
    }
  }, []);
  return (
    <main className="container narrow" tabIndex={-1}>
      <Back to="/discover" />
      <div className="eyebrow">A seat, just for you</div>
      <h1>You’re invited.</h1>
      <p>
        A single-use invitation gives you access to a private gathering. Your
        seat is confirmed only after booking.
      </p>
      {error ? (
        <ErrorPanel error={error} />
      ) : !ready ? (
        <Notice>Open your invitation link to continue.</Notice>
      ) : session.user ? (
        <>
          <Notice>
            Ready for {session.user.display_name}. Redeeming binds this
            invitation to your account.
          </Notice>
          <Button
            pending={redeem.isPending}
            onClick={() => redeem.mutate(undefined)}
          >
            Accept invitation <ArrowRight size={17} />
          </Button>
          {redeem.error && <ErrorPanel error={redeem.error} />}
        </>
      ) : (
        <>
          <Notice>
            Sign in or create an account to accept. Your invitation is waiting
            in this tab’s session.
          </Notice>
          <Link
            className="button primary"
            to="/login?next=%2Finvitations%2Fredeem"
          >
            Sign in to continue
          </Link>
          <Link
            className="button secondary"
            to="/signup?next=%2Finvitations%2Fredeem"
          >
            Create account
          </Link>
        </>
      )}
    </main>
  );
}
