import { CursorControls, useCursorPage } from "../../shared/pagination";
import { useEffect, useState } from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  CalendarDays,
  Check,
  Gift,
  MapPin,
  Ticket,
} from "lucide-react";
import {
  api,
  type Booking,
  type Page,
} from "../../../packages/api-client/src/client";
import {
  Back,
  Badge,
  Button,
  date,
  Dialog,
  Empty,
  ErrorPanel,
  EventPhoto,
  Loading,
  money,
  Notice,
  ThemeScope,
} from "../../../packages/ui/src";
import { useAction } from "../../shared/session";
import { useEvent } from "./Events";

export function ReservePage() {
  const { eventId } = useParams();
  const query = useEvent(eventId);
  const navigate = useNavigate();
  const reserve = useAction<Booking>(
    `/events/${eventId}/bookings`,
    "POST",
    (b) =>
      navigate(
        `/bookings/${b.id}/${b.state === "HELD" ? "checkout" : "confirmation"}`,
      ),
  );
  if (query.isPending)
    return (
      <main className="container narrow">
        <Loading />
      </main>
    );
  if (query.error)
    return (
      <main className="container narrow">
        <ErrorPanel error={query.error} retry={() => query.refetch()} />
      </main>
    );
  const event = query.data!;
  const fee = Math.round(
    (event.ticket_price_paise * event.platform_fee_bps) / 10000,
  );
  return (
    <ThemeScope theme={event.theme}>
      <main className="container narrow" tabIndex={-1}>
        <Back to={`/events/${eventId}`} />
        <div className="eyebrow">A little closer</div>
        <h1>Review your booking.</h1>
        <div className="event-hero" style={{ height: 220 }}>
          <EventPhoto event={event} />
        </div>
        <h2>{event.title}</h2>
        <p>
          {date(event.starts_at, event.timezone)}
          <br />
          One seat · {event.city}
        </p>
        <div className="price-line">
          <span>Ticket</span>
          <strong>{money(event.ticket_price_paise)}</strong>
        </div>
        <div className="price-line">
          <span>Platform fee</span>
          <strong>{money(fee)}</strong>
        </div>
        <div className="price-line total">
          <span>Total</span>
          <strong>{money(event.ticket_price_paise + fee)}</strong>
        </div>
        {event.venue.address_hidden && (
          <Notice>
            Private venue. Exact directions appear after your seat is confirmed.
          </Notice>
        )}
        {event.gift_enabled && (
          <p className="small" style={{ marginTop: 24 }}>
            Gift exchange is optional. If you join, bring a gift worth up to{" "}
            {money(event.gift_budget_paise)} separately.
          </p>
        )}
        <p className="small muted">
          Cancel before{" "}
          {date(event.cancellation_deadline || event.starts_at, event.timezone)}{" "}
          for a full simulated refund. No real money changes hands.
        </p>
        {reserve.error && <ErrorPanel error={reserve.error} />}
        {reserve.error?.code === "BOOKING_ALREADY_ACTIVE" && (
          <p>
            <Link to="/bookings">
              Open My plans to view your pass or finish checkout.
            </Link>
          </p>
        )}
        <Button
          className="full"
          pending={reserve.isPending}
          onClick={() => reserve.mutate(undefined)}
        >
          {event.ticket_price_paise
            ? "Continue to demo checkout"
            : "Confirm my seat"}
          <ArrowRight size={17} />
        </Button>
      </main>
    </ThemeScope>
  );
}

function useCountdown(
  expires: string | null | undefined,
  server: string | undefined,
) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!expires || !server) {
      setSeconds(0);
      return;
    }
    const remaining = new Date(expires).getTime() - new Date(server).getTime();
    const start = performance.now();
    const update = () =>
      setSeconds(
        Math.max(
          0,
          Math.ceil((remaining - (performance.now() - start)) / 1000),
        ),
      );
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [expires, server]);
  return seconds;
}

export function BookingPage() {
  const { bookingId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const query = useQuery({
    queryKey: ["booking", bookingId],
    queryFn: () => api<Booking>(`/bookings/${bookingId}`),
    refetchOnWindowFocus: "always",
  });
  const [cancelOpen, setCancelOpen] = useState(false);
  const seconds = useCountdown(
    query.data?.hold_expires_at,
    query.data?.server_time,
  );
  const checkout = useAction<Booking>(
    `/bookings/${bookingId}/simulated-checkout`,
    "POST",
    (b) => {
      void query.refetch();
      navigate(
        `/bookings/${b.id}/${b.state === "CONFIRMED" ? "confirmation" : ""}`,
        { replace: true },
      );
    },
  );
  const cancel = useAction<Booking>(
    `/bookings/${bookingId}/cancel`,
    "POST",
    () => {
      setCancelOpen(false);
      void query.refetch();
    },
  );
  if (query.isPending)
    return (
      <main className="container narrow">
        <Loading />
      </main>
    );
  if (query.error)
    return (
      <main className="container narrow">
        <ErrorPanel error={query.error} retry={() => query.refetch()} />
      </main>
    );
  const booking = query.data!,
    event = booking.event;
  const confirmation =
    location.pathname.endsWith("/confirmation") &&
    booking.state === "CONFIRMED";
  const held = booking.state === "HELD";
  return (
    <ThemeScope theme={event.theme}>
      <main className="container narrow" tabIndex={-1}>
        <Back to="/bookings" label="My plans" />
        {held ? (
          <>
            <div className="eyebrow">No real payment required</div>
            <h1>Demo checkout.</h1>
            <h2>{event.title}</h2>
            <Notice tone={seconds ? "info" : "warning"}>
              {seconds
                ? `Seat held for ${Math.floor(seconds / 60)
                    .toString()
                    .padStart(
                      2,
                      "0",
                    )}:${(seconds % 60).toString().padStart(2, "0")}`
                : "Your hold has expired. Start a new booking to check availability."}
            </Notice>
            <div className="price-line">
              <span>One ticket</span>
              <strong>{money(booking.ticket_paise)}</strong>
            </div>
            <div className="price-line">
              <span>Platform fee</span>
              <strong>{money(booking.fee_paise)}</strong>
            </div>
            <div className="price-line total">
              <span>Quoted total</span>
              <strong>{money(booking.total_paise)}</strong>
            </div>
            <Notice>
              Simulation only. No card details or real payment are needed.
            </Notice>
            {checkout.error && <ErrorPanel error={checkout.error} />}
            <Button
              className="full"
              disabled={
                !seconds || event.suspended || event.status !== "PUBLISHED"
              }
              pending={checkout.isPending}
              onClick={() => checkout.mutate({ outcome: "SUCCESS" })}
            >
              Simulate payment · {money(booking.total_paise)}
            </Button>
            <Button
              className="full"
              variant="quiet"
              style={{ marginTop: 12 }}
              disabled={!seconds || checkout.isPending}
              onClick={() => checkout.mutate({ outcome: "FAILURE" })}
            >
              Simulate failure
            </Button>
            {!seconds && (
              <Link
                className="button secondary full"
                to={`/events/${event.id}/reserve`}
              >
                Check availability again
              </Link>
            )}
          </>
        ) : booking.state !== "CONFIRMED" ? (
          <Empty
            title={
              booking.state === "EXPIRED"
                ? "Your hold expired."
                : booking.payment_status === "FAILED"
                  ? "Payment failed."
                  : "Booking cancelled."
            }
          >
            {booking.payment_status === "FAILED"
              ? "The simulated payment failed. Your hold was released."
              : "Your previous attempt is preserved. You can book again if eligible and a seat is available."}
            <p>
              <Link
                className="button primary"
                to={`/events/${event.id}/reserve`}
              >
                Check seats again
              </Link>
            </p>
          </Empty>
        ) : (
          <>
            {confirmation && (
              <>
                <div className="badge">
                  <Check size={15} />
                  You’re on the list
                </div>
                <h1 style={{ marginTop: 20 }}>
                  One seat.
                  <br />
                  <em>A whole new circle.</em>
                </h1>
                <p>Your place at {event.title} is confirmed.</p>
              </>
            )}
            <article className="pass">
              <EventPhoto event={event} />
              <div className="pass-body">
                <div className="eyebrow">Your entry pass</div>
                <h2>{event.title}</h2>
                <p>
                  <CalendarDays size={15} />{" "}
                  {date(event.starts_at, event.timezone)}
                </p>
                <p>
                  <MapPin size={15} /> {event.venue.name || event.city}
                </p>
                <small>SHOW YOUR REFERENCE TO THE HOST</small>
                <div className="reference">MC {booking.display_reference}</div>
                <div className="row">
                  <span>One confirmed seat</span>
                  <Badge>
                    {booking.checked_in ? "Checked in" : "Confirmed"}
                  </Badge>
                </div>
              </div>
            </article>
            {event.suspended && (
              <Notice tone="warning">
                This gathering is paused. Your booking remains recorded;
                activity is restricted.
              </Notice>
            )}
            <section className="panel" style={{ marginTop: 22 }}>
              <h2>Your arrival.</h2>
              <p>{event.arrival_overview}</p>
              <p>
                <strong>{event.greeter_label}</strong>
              </p>
              {!event.venue.address_hidden && (
                <>
                  <p>{event.venue.address}</p>
                  <p>{event.venue.arrival_instructions}</p>
                  {event.venue.map_link && (
                    <a
                      href={event.venue.map_link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-link"
                    >
                      Open directions
                    </a>
                  )}
                </>
              )}
              <small>{event.venue.accessibility}</small>
            </section>
            {event.gift_enabled && (
              <Link className="data-row" to={`/events/${event.id}/gifts`}>
                <span className="icon-disc">
                  <Gift size={20} />
                </span>
                <span className="grow">
                  <strong>
                    {event.drawn_at
                      ? "My gift exchange"
                      : "Join gift exchange and add interests"}
                  </strong>
                  <p>
                    {event.drawn_at
                      ? "View your exchange privately"
                      : `Optional · up to ${money(event.gift_budget_paise)} · choose your interests before ${date(event.gift_opt_in_deadline, event.timezone)}`}
                  </p>
                </span>
                <ArrowRight size={19} />
              </Link>
            )}
            {!event.gift_enabled && (
              <Notice>
                This host has not enabled a gift exchange. Interests are
                collected only for an optional event gift exchange, not as a
                public profile.
              </Notice>
            )}
            {!booking.checked_in && (
              <Button
                variant="quiet"
                className="full"
                style={{ marginTop: 25 }}
                onClick={() => setCancelOpen(true)}
              >
                Cancel booking
              </Button>
            )}
            <p className="footer-note">
              Keep private venue details to yourself. Your booking reference is
              not a public lookup or proof of identity.
            </p>
          </>
        )}
        {cancel.error && <ErrorPanel error={cancel.error} />}{" "}
        {cancelOpen && (
          <Dialog
            title="Release your seat?"
            onClose={() => setCancelOpen(false)}
          >
            <p>
              Your pass will stop working. Before the cancellation cutoff, the
              full eligible amount is refunded in this simulation.
            </p>
            {event.drawn_at && (
              <Notice tone="warning">
                Your gift assignment stays in place. Cancelling also notifies
                the host that gift intervention is needed.
              </Notice>
            )}
            <Button
              variant="danger"
              pending={cancel.isPending}
              onClick={() => cancel.mutate(undefined)}
            >
              Yes, cancel booking
            </Button>
            <Button variant="quiet" onClick={() => setCancelOpen(false)}>
              Keep my seat
            </Button>
          </Dialog>
        )}
      </main>
    </ThemeScope>
  );
}

export function BookingsPage() {
  const [params, setParams] = useSearchParams();
  const period = params.get("period") || "upcoming";
  const query = useCursorPage<Booking>("/me/bookings", ["bookings", period]);
  return (
    <main className="container reading" tabIndex={-1}>
      <div className="eyebrow">Good things ahead</div>
      <h1>My plans.</h1>
      <CursorControls navigation={query.navigation} />
      <div className="cluster" style={{ marginBottom: 25 }}>
        {["upcoming", "past"].map((p) => (
          <button
            key={p}
            className={`chip ${p === period ? "selected" : ""}`}
            onClick={() => setParams({ period: p })}
          >
            {p === "past" ? "Past plans" : "Coming up"}
          </button>
        ))}
      </div>
      {query.isPending ? (
        <Loading />
      ) : query.error ? (
        <ErrorPanel error={query.error} retry={() => query.refetch()} />
      ) : query.data?.items.length ? (
        query.data.items.map((b) => (
          <ThemeScope theme={b.event.theme} key={b.id} className="panel">
            <Link
              to={`/bookings/${b.id}`}
              className="data-row"
              style={{ border: 0 }}
            >
              <span className="icon-disc">
                <Ticket size={21} />
              </span>
              <span className="grow">
                <strong>{b.event.title}</strong>
                <p>
                  {date(b.event.starts_at, b.event.timezone)} · {b.event.city}
                </p>
                <Badge>{b.state}</Badge>
              </span>
              <ArrowRight size={20} />
            </Link>
          </ThemeScope>
        ))
      ) : (
        <Empty title="A little space for possibility.">
          Your gatherings will appear here.
          <p>
            <Link className="button primary" to="/discover">
              Find a gathering
            </Link>
          </p>
        </Empty>
      )}
    </main>
  );
}
