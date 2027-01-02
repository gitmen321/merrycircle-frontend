import { useEffect, Component, lazy, Suspense, type ReactNode } from "react";
import { Link, NavLink, Route, Routes, useLocation } from "react-router-dom";
import {
  ArrowRight,
  Bell,
  Compass,
  Download,
  Gift,
  MapPin,
  Plus,
  Ticket,
  UserRound,
} from "lucide-react";
import {
  Brand,
  SkipLink,
  Empty,
  Loading,
  photos,
  curatedPhoto,
} from "../../../packages/ui/src";
import { NavigationEffects, Protected, useSession } from "../../shared/session";
import { ModeSwitch, useAppMode } from "./ModeSwitch";
import { Discovery } from "./Discovery";

const AuthPage = lazy(() =>
  import("../../shared/UserAuthPage").then((m) => ({
    default: m.UserAuthPage,
  })),
);
const UserAuthRedirect = lazy(() =>
  import("../../shared/UserAuthPage").then((m) => ({
    default: m.UserAuthRedirect,
  })),
);
const AboutPage = lazy(() =>
  import("../../shared/Account").then((m) => ({ default: m.AboutPage })),
);
const PrivacyPage = lazy(() =>
  import("../../shared/Account").then((m) => ({ default: m.PrivacyPage })),
);
const ProfilePage = lazy(() =>
  import("../../shared/Account").then((m) => ({ default: m.ProfilePage })),
);
const InboxPage = lazy(() =>
  import("../../shared/Account").then((m) => ({ default: m.InboxPage })),
);
const InstallPage = lazy(() =>
  import("./Install").then((m) => ({ default: m.InstallPage })),
);
const EventPage = lazy(() =>
  import("./Events").then((m) => ({ default: m.EventPage })),
);
const InvitationPage = lazy(() =>
  import("./Events").then((m) => ({ default: m.InvitationPage })),
);
const ReportPage = lazy(() =>
  import("./Events").then((m) => ({ default: m.ReportPage })),
);
const BookingPage = lazy(() =>
  import("./Bookings").then((m) => ({ default: m.BookingPage })),
);
const BookingsPage = lazy(() =>
  import("./Bookings").then((m) => ({ default: m.BookingsPage })),
);
const ReservePage = lazy(() =>
  import("./Bookings").then((m) => ({ default: m.ReservePage })),
);
const GiftsPage = lazy(() =>
  import("./Gifts").then((m) => ({ default: m.GiftsPage })),
);
const HostDashboard = lazy(() =>
  import("./Hosting").then((m) => ({ default: m.HostDashboard })),
);
const HostSetup = lazy(() =>
  import("./Hosting").then((m) => ({ default: m.HostSetup })),
);
const HostReview = lazy(() =>
  import("./Hosting").then((m) => ({ default: m.HostReview })),
);
const OrganizationPage = lazy(() =>
  import("./Hosting").then((m) => ({ default: m.OrganizationPage })),
);
const Wizard = lazy(() =>
  import("./Hosting").then((m) => ({ default: m.Wizard })),
);
const ManagePage = lazy(() =>
  import("./Manage").then((m) => ({ default: m.ManagePage })),
);

function RouteLoading() {
  useEffect(
    () => () => {
      requestAnimationFrame(() => {
        const main = document.querySelector<HTMLElement>(
          "main:not([data-route-loading])",
        );
        if (main && document.activeElement === document.body)
          main.focus({ preventScroll: true });
      });
    },
    [],
  );
  return (
    <main className="container narrow" data-route-loading tabIndex={-1}>
      <Loading message="Getting your circle ready..." />
    </main>
  );
}

class RouteBoundary extends Component<
  { path: string; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidUpdate(
    previous: Readonly<{ path: string; children: ReactNode }>,
  ) {
    if (this.state.failed && previous.path !== this.props.path)
      this.setState({ failed: false });
  }
  render() {
    return this.state.failed ? (
      <main className="container narrow" tabIndex={-1}>
        <Empty title="This page could not load.">
          Check your connection, then reload this page.
          <p>
            <button
              className="button secondary"
              onClick={() => window.location.reload()}
            >
              Reload page
            </button>
          </p>
        </Empty>
      </main>
    ) : (
      this.props.children
    );
  }
}

export function App() {
  const location = useLocation();
  const { session } = useSession();
  const host = useAppMode();
  const landing = location.pathname === "/";
  const authScreen =
    ["/login", "/signup"].includes(location.pathname) ||
    location.pathname.startsWith("/recovery");
  return (
    <div className={`app-shell${authScreen ? " user-auth-shell" : ""}`}>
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
              <Link
                to={location.pathname === "/login" ? "/discover" : "/login"}
                className="button quiet"
              >
                {location.pathname === "/login" ? "Explore" : "Sign in"}
              </Link>
            )}
          </div>
          {session.user && <ModeSwitch host={host} />}
        </header>
      )}
      <RouteBoundary path={location.pathname}>
        <Suspense fallback={<RouteLoading />}>
          <Routes>
            <Route path="/" element={<Welcome />} />
            <Route path="/discover" element={<Discovery />} />
            <Route path="/login" element={<AuthPage />} />
            <Route path="/signup" element={<UserAuthRedirect />} />
            <Route path="/recovery/*" element={<UserAuthRedirect />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/install" element={<InstallPage />} />
            <Route path="/events/:eventId" element={<EventPage />} />
            <Route
              path="/events/:eventId/arrival"
              element={<EventPage arrival />}
            />
            <Route
              path="/events/:eventId/host"
              element={<EventPage hostInfo />}
            />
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
        </Suspense>
      </RouteBoundary>
      {!landing && !authScreen && (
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
            srcSet={[480, 800, 1200]
              .map((width) => `${curatedPhoto(1, width)} ${width}w`)
              .join(", ")}
            sizes="(min-width: 900px) 45vw, calc(100vw - 48px)"
            width={1200}
            height={800}
            fetchPriority="high"
            decoding="async"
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
            Your circle starts here.{" "}
            <Link to="/login" style={{ textDecoration: "underline" }}>
              Continue with Google
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
