import { useState } from "react";
import {
  Link,
  NavLink,
  Route,
  Routes,
  useLocation,
  useSearchParams,
} from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Bell,
  Compass,
  Download,
  Gift,
  MapPin,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Ticket,
  UserRound,
} from "lucide-react";
import {
  api,
  type Event,
  type Page,
  type Theme,
} from "../../../packages/api-client/src/client";
import {
  Brand,
  SkipLink,
  Button,
  Dialog,
  Empty,
  ErrorPanel,
  EventCard,
  Field,
  Loading,
  photos,
} from "../../../packages/ui/src";
import {
  AboutPage,
  AuthPage,
  InboxPage,
  ProfilePage,
  RecoveryPage,
} from "../../shared/Account";
import { NavigationEffects, Protected, useSession } from "../../shared/session";
import { EventPage, InvitationPage, ReportPage } from "./Events";
import { BookingPage, BookingsPage, ReservePage } from "./Bookings";
import { GiftsPage } from "./Gifts";
import {
  HostDashboard,
  HostSetup,
  HostReview,
  OrganizationPage,
  Wizard,
} from "./Hosting";
import { ManagePage } from "./Manage";
import { ModeSwitch, useAppMode } from "./ModeSwitch";
import { PullToRefresh } from "./PullToRefresh";
import { InstallPage } from "./Install";

export function App() {
  const location = useLocation();
  const { session } = useSession();
  const host = useAppMode();
  const landing = location.pathname === "/";
  return (
    <div className="app-shell">
      <SkipLink />
      <NavigationEffects />
      {!landing && (
        <header className="topbar">
          <Brand />
          <div className="top-actions">
            {session.user ? (
              <>
                <Link
                  to="/notifications"
                  className="icon-button"
                  aria-label="Open inbox"
                >
                  <Bell size={20} />
                </Link>
              </>
            ) : (
              <Link to="/login" className="button quiet">
                Sign in
              </Link>
            )}
          </div>
          {session.user && <ModeSwitch host={host} />}
        </header>
      )}
      <Routes>
        <Route path="/" element={<Welcome />} />
        <Route path="/discover" element={<Discovery />} />
        <Route path="/login" element={<AuthPage />} />
        <Route path="/signup" element={<AuthPage signup />} />
        <Route path="/recovery/*" element={<RecoveryPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/install" element={<InstallPage />} />
        <Route path="/events/:eventId" element={<EventPage />} />
        <Route
          path="/events/:eventId/arrival"
          element={<EventPage arrival />}
        />
        <Route path="/events/:eventId/host" element={<EventPage hostInfo />} />
        <Route
          path="/events/:eventId/share"
          element={<EventPage shareInitially />}
        />
        <Route
          path="/events/:eventId/report"
          element={
            <Protected>
              <ReportPage />
            </Protected>
          }
        />
        <Route
          path="/events/:eventId/reserve"
          element={
            <Protected>
              <ReservePage />
            </Protected>
          }
        />
        <Route
          path="/events/:eventId/gifts/*"
          element={
            <Protected>
              <GiftsPage />
            </Protected>
          }
        />
        <Route path="/invitations/redeem" element={<InvitationPage />} />
        <Route
          path="/bookings"
          element={
            <Protected>
              <BookingsPage />
            </Protected>
          }
        />
        <Route
          path="/bookings/:bookingId/*"
          element={
            <Protected>
              <BookingPage />
            </Protected>
          }
        />
        <Route
          path="/profile/*"
          element={
            <Protected>
              <ProfilePage />
            </Protected>
          }
        />
        <Route
          path="/notifications"
          element={
            <Protected>
              <InboxPage />
            </Protected>
          }
        />
        <Route
          path="/host/setup"
          element={
            <Protected>
              <HostSetup />
            </Protected>
          }
        />
        <Route
          path="/host/review"
          element={
            <Protected>
              <HostReview />
            </Protected>
          }
        />
        <Route
          path="/organizations/*"
          element={
            <Protected>
              <OrganizationPage />
            </Protected>
          }
        />
        <Route
          path="/host/events/new"
          element={
            <Protected>
              <Wizard />
            </Protected>
          }
        />
        <Route
          path="/host/events/:eventId/edit/*"
          element={
            <Protected>
              <Wizard />
            </Protected>
          }
        />
        <Route
          path="/host/events/:eventId/*"
          element={
            <Protected>
              <ManagePage />
            </Protected>
          }
        />
        <Route
          path="/host/*"
          element={
            <Protected>
              <HostDashboard />
            </Protected>
          }
        />
        <Route
          path="*"
          element={
            <main className="container narrow" tabIndex={-1}>
              <Empty title="That page has moved.">
                Let’s find your way back.
                <p>
                  <Link className="button primary" to="/discover">
                    Explore gatherings
                  </Link>
                </p>
              </Empty>
            </main>
          }
        />
      </Routes>
      {!landing && (
        <nav
          className="bottom-nav"
          aria-label={host ? "Organizer navigation" : "Main navigation"}
        >
          {host ? (
            <>
              <NavLink to="/host" end>
                <Compass />
                Overview
              </NavLink>
              <NavLink to="/host/events" end>
                <Ticket />
                Events
              </NavLink>
              <NavLink to="/host/events/new">
                <Plus />
                Create
              </NavLink>
              <NavLink to="/profile">
                <UserRound />
                Profile
              </NavLink>
            </>
          ) : (
            <>
              <NavLink to="/discover">
                <Compass />
                Explore
              </NavLink>
              <NavLink to="/bookings">
                <Ticket />
                My plans
              </NavLink>
              <NavLink to="/install">
                <Download />
                Install
              </NavLink>
              <NavLink to="/profile">
                <UserRound />
                Profile
              </NavLink>
            </>
          )}
        </nav>
      )}
    </div>
  );
}

function Welcome() {
  return (
    <div className="hero-welcome">
      <header className="topbar">
        <Brand light />
        <Link className="button quiet" to="/login">
          Sign in <ArrowRight size={16} />
        </Link>
      </header>
      <main className="welcome-inner" tabIndex={-1}>
        <div className="welcome-photo">
          <img
            src={photos[1]}
            alt="A fictional gathering with conversation and a wrapped gift"
          />
          <span className="welcome-note">
            An illustration of a gathering, not actual attendees.
          </span>
        </div>
        <div className="welcome-copy">
          <div className="eyebrow">Good company starts with a hello</div>
          <h1>
            Come solo.
            <br />
            <em>Find your circle.</em>
          </h1>
          <p>
            A shared table. A little conversation. A small surprise. Your next
            friend might be saving you a seat.
          </p>
          <Link className="button primary" to="/discover">
            Find a gathering <ArrowRight size={19} />
          </Link>
          <div className="welcome-footer">
            <span>
              <MapPin size={15} /> Meet in person
            </span>
            <span>
              <Gift size={15} /> A little serendipity
            </span>
          </div>
          <p className="small" style={{ marginTop: 24 }}>
            New here?{" "}
            <Link to="/signup" style={{ textDecoration: "underline" }}>
              Create an account
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}

function Discovery() {
  const [params, setParams] = useSearchParams();
  const [filter, setFilter] = useState(false);
  const query = useQuery({
    queryKey: ["events", params.toString()],
    queryFn: () => api<Page<Event>>(`/events?${params}`),
  });
  const city = params.get("city") || "";
  const [draftCity, setDraftCity] = useState(city),
    [draftPrice, setDraftPrice] = useState(params.get("price") || ""),
    [draftCategory, setDraftCategory] = useState(params.get("category") || ""),
    [draftGift, setDraftGift] = useState(params.get("gift") === "true"),
    [from, setFrom] = useState("");
  const theme = params.get("theme") || "";
  function chooseTheme(t: Theme) {
    const next = new URLSearchParams(params);
    next.get("theme") === t ? next.delete("theme") : next.set("theme", t);
    next.delete("page");
    setParams(next);
  }
  return (
    <PullToRefresh refresh={() => query.refetch()} busy={query.isFetching}>
      <main className="container discovery-page" tabIndex={-1}>
        <div className="welcome-greeting">
          <MapPin size={16} />
          {city || "Choose your city. Find your people."}
        </div>
        <div className="row">
          <div>
            <div className="eyebrow">A place to begin</div>
            <h1>
              There’s a seat
              <br />
              <em>with your name on it.</em>
            </h1>
          </div>
          <button
            className="icon-button"
            aria-label="Filter gatherings"
            onClick={() => setFilter(true)}
          >
            <SlidersHorizontal size={21} />
          </button>
        </div>
        <div className="filter-bar">
          {(["christmas", "new_year", "coffee"] as Theme[]).map((t) => (
            <button
              key={t}
              className={`chip ${theme === t ? "selected" : ""}`}
              onClick={() => chooseTheme(t)}
            >
              {t === "new_year"
                ? "New Year"
                : t === "christmas"
                  ? "Christmas"
                  : "Coffee"}
            </button>
          ))}
          <button className="chip" onClick={() => setFilter(true)}>
            All filters
          </button>
        </div>
        <div className="row section-heading">
          <h2>{city ? `Around ${city}` : "Find your next gathering"}</h2>
          <button
            type="button"
            className="icon-button refresh-button"
            aria-label="Refresh gatherings"
            aria-busy={query.isFetching}
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
          >
            <RefreshCw size={20} />
          </button>
        </div>
        {query.data && (
          <p className="small muted results-count">
            {query.data.total}{" "}
            {query.data.total === 1 ? "gathering" : "gatherings"} · Pull down to
            refresh, or use the refresh button.
          </p>
        )}
        {query.isFetching && !query.isPending && (
          <Loading message="Refreshing your circle…" compact />
        )}
        {query.isPending ? (
          <Loading message="Finding a seat for you…" />
        ) : query.error ? (
          <ErrorPanel error={query.error} retry={() => query.refetch()} />
        ) : query.data?.items.length ? (
          <>
            <div className="event-grid">
              {query.data.items.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>
            <div className="pagination">
              <Button
                variant="quiet"
                disabled={Number(params.get("page") || 1) <= 1}
                onClick={() => {
                  const n = new URLSearchParams(params);
                  n.set("page", String(Number(n.get("page") || 1) - 1));
                  setParams(n);
                }}
              >
                Previous
              </Button>
              <small>Page {query.data.page}</small>
              <Button
                variant="quiet"
                disabled={
                  query.data.page * query.data.page_size >= query.data.total
                }
                onClick={() => {
                  const n = new URLSearchParams(params);
                  n.set("page", String(Number(n.get("page") || 1) + 1));
                  setParams(n);
                }}
              >
                Next
              </Button>
            </div>
          </>
        ) : (
          <Empty title="Nothing nearby yet.">
            Try another city or date. A new circle might be just around the
            corner.
            <p>
              <Button variant="secondary" onClick={() => setFilter(true)}>
                Change filters
              </Button>
            </p>
          </Empty>
        )}
        <p className="footer-note">
          Curated covers are fictional illustrations; hosts may upload their own
          photos. Prices and checkout are simulated during this pilot.
        </p>
        {filter && (
          <Dialog title="Find a gathering" onClose={() => setFilter(false)}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const n = new URLSearchParams(params);
                for (const [k, v] of Object.entries({
                  city: draftCity,
                  price: draftPrice,
                  category: draftCategory,
                  gift: draftGift ? "true" : "",
                  date_from: from
                    ? new Date(`${from}T00:00:00`).toISOString()
                    : "",
                })) {
                  v ? n.set(k, v) : n.delete(k);
                }
                n.delete("page");
                setParams(n);
                setFilter(false);
              }}
            >
              <Field label="City">
                <input
                  value={draftCity}
                  placeholder="Type a city"
                  onChange={(e) => setDraftCity(e.target.value)}
                />
              </Field>
              <Field label="From date">
                <input
                  type="date"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                />
              </Field>
              <Field label="Category">
                <select
                  value={draftCategory}
                  onChange={(e) => setDraftCategory(e.target.value)}
                >
                  <option value="">All gatherings</option>
                  {[
                    "christmas",
                    "new_year",
                    "birthday",
                    "coffee",
                    "books",
                    "games",
                    "food",
                    "alumni",
                    "community",
                    "celebration",
                    "custom",
                  ].map((c) => (
                    <option key={c} value={c}>
                      {c.replace("_", " ")}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Price">
                <select
                  value={draftPrice}
                  onChange={(e) => setDraftPrice(e.target.value)}
                >
                  <option value="">Free or demo paid</option>
                  <option value="free">Free</option>
                  <option value="paid">Demo paid</option>
                </select>
              </Field>
              <label>
                <input
                  type="checkbox"
                  checked={draftGift}
                  onChange={(e) => setDraftGift(e.target.checked)}
                />
                Gift exchange available
              </label>
              <Button className="full" style={{ marginTop: 25 }}>
                Show gatherings
              </Button>
            </form>
          </Dialog>
        )}
      </main>
    </PullToRefresh>
  );
}
