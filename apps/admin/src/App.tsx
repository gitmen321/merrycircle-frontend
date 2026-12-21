import { useCallback, useState } from "react";
import {
  Link,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  Activity,
  ArrowRight,
  BarChart3,
  Building2,
  ClipboardList,
  FileClock,
  Flag,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  Ticket,
  Users,
} from "lucide-react";
import { api, type Event } from "../../../packages/api-client/src/client";
import {
  Back,
  Badge,
  Brand,
  SkipLink,
  Button,
  Dialog,
  Empty,
  ErrorPanel,
  Field,
  Loading,
  money,
  Notice,
  ThemeScope,
} from "../../../packages/ui/src";
import { AuthPage, RecoveryPage } from "../../shared/Account";
import { Protected, useAction, useSession } from "../../shared/session";
import { AdminNavigationEffects } from "./NavigationEffects";
import { useDirectoryFilters } from "./useDirectoryFilters";
import {
  type AdminRecord,
  directoryTitles,
  directoryColumns,
  display,
  fieldLabel,
  recordValue,
  loadDirectory,
} from "./directory";

const nav = [
  ["", "Overview", LayoutDashboard],
  ["organizers", "Organizers", Users],
  ["reviews", "Host reviews", ShieldCheck],
  ["organizations", "Organizations", Building2],
  ["events", "Events", Ticket],
  ["users", "Users", Users],
  ["bookings", "Bookings", ClipboardList],
  ["reports", "Reports", Flag],
  ["revenue", "Revenue", BarChart3],
  ["audit", "Audit history", FileClock],
  ["jobs", "Operations", Activity],
] as const;
function AdminNav() {
  return (
    <nav className="list-nav" aria-label="Admin sections">
      {nav.map(([path, label, Icon]) => (
        <NavLink key={path} to={`/${path}`} end={!path}>
          <Icon size={19} />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}
export function AdminApp() {
  const { session, refresh } = useSession();
  const queryClient = useQueryClient(),
    navigate = useNavigate();
  const location = useLocation();
  const logout = useAction("/auth/logout", "POST", async () => {
    queryClient.clear();
    await refresh();
    navigate("/login");
  });
  const auth =
    location.pathname === "/login" || location.pathname.startsWith("/recovery");
  return (
    <div className={`admin-layout${auth ? " admin-auth-layout" : ""}`}>
      <SkipLink />
      <AdminNavigationEffects />
      {!auth && (
        <aside className="admin-sidebar">
          <Brand />
          <p className="eyebrow" style={{ marginTop: 15 }}>
            Platform administration
          </p>
          <AdminNav />
          <Button
            variant="quiet"
            style={{ marginTop: 30 }}
            onClick={() => logout.mutate(undefined)}
            pending={logout.isPending}
          >
            <LogOut size={16} />
            Sign out
          </Button>
        </aside>
      )}
      <div className="admin-main">
        <header className="topbar">
          <Brand />
          <Badge>Admin</Badge>
          {session.user && <small>{session.user.display_name}</small>}
        </header>
        {logout.error && (
          <div className="admin-session-error">
            <ErrorPanel error={logout.error} />
          </div>
        )}
        <Routes>
          <Route path="/login" element={<AuthPage admin />} />
          <Route path="/recovery/*" element={<RecoveryPage />} />
          <Route
            path="/"
            element={
              <Protected admin>
                <Overview />
              </Protected>
            }
          />
          <Route
            path="/revenue"
            element={
              <Protected admin>
                <Overview revenue />
              </Protected>
            }
          />
          <Route
            path="/menu"
            element={
              <Protected admin>
                <main className="container">
                  <AdminNav />
                  <Button
                    variant="quiet"
                    pending={logout.isPending}
                    onClick={() => logout.mutate(undefined)}
                  >
                    Sign out
                  </Button>
                </main>
              </Protected>
            }
          />
          <Route
            path="/:directory/:recordId"
            element={
              <Protected admin>
                <Inspection />
              </Protected>
            }
          />
          <Route
            path="/:directory"
            element={
              <Protected admin>
                <Directory />
              </Protected>
            }
          />
        </Routes>
        {!auth && (
          <nav className="bottom-nav" aria-label="Admin navigation">
            <NavLink to="/" end>
              <LayoutDashboard />
              Overview
            </NavLink>
            <NavLink to="/reviews">
              <ShieldCheck />
              Reviews
            </NavLink>
            <NavLink to="/reports">
              <Flag />
              Reports
            </NavLink>
            <NavLink to="/menu">
              <Menu />
              Menu
            </NavLink>
          </nav>
        )}
      </div>
    </div>
  );
}

function Overview({ revenue = false }: { revenue?: boolean }) {
  const [seed, setSeed] = useState("all");
  const [from, setFrom] = useState(""),
    [to, setTo] = useState("");
  const invalidRange = Boolean(from && to && from > to);
  const query = useQuery({
    queryKey: ["admin-metrics", seed, from, to],
    queryFn: () =>
      api<Record<string, number | boolean>>(
        `/admin/statistics?seed=${seed}${from ? `&date_from=${encodeURIComponent(from + "T00:00:00Z")}` : ""}${to ? `&date_to=${encodeURIComponent(to + "T23:59:59Z")}` : ""}`,
      ),
    enabled: !invalidRange,
    placeholderData: keepPreviousData,
  });
  const labels: Record<string, string> = revenue
    ? {
        gross_ticket_value_paise: "Gross ticket value",
        refunds_paise: "Refunds",
        platform_fees_paise: "Platform fees",
        organizer_proceeds_paise: "Organizer proceeds",
        event_creation_fees_paise: "Event creation fees",
        platform_revenue_paise: "Platform revenue",
      }
    : {
        registered_users: "Registered users",
        organizer_profiles: "Organizer profiles",
        organizations: "Organizations",
        organization_members: "Organization members",
        created_events: "Events created",
        published_events: "Published events",
        confirmed_bookings: "Confirmed bookings",
        attendance: "Attendance",
        pending_reviews: "Pending host reviews",
        open_reports: "Open reports",
      };
  return (
    <main className="container" tabIndex={-1}>
      <div className="eyebrow">MerryCircle administration</div>
      <h1>{revenue ? "Simulated financials." : "A view of the circle."}</h1>
      <p className="muted">
        Live database totals. Demo host review and all payments are simulations.
      </p>
      <Field label="Activity">
        <select value={seed} onChange={(e) => setSeed(e.target.value)}>
          <option value="all">All activity</option>
          <option value="demo">Synthetic demo activity</option>
          <option value="testers">Tester activity</option>
        </select>
      </Field>
      <div className="split-fields">
        <Field label="From date · UTC">
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </Field>
        <Field label="To date · UTC">
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </Field>
      </div>
      <p className="small muted">
        Dates select creation cohorts. Financials include current refunds for
        the selected booking attempts.
      </p>
      {invalidRange ? (
        <Notice tone="error">
          Choose an end date on or after the start date.
        </Notice>
      ) : query.isPending ? (
        <Loading />
      ) : query.error ? (
        <ErrorPanel error={query.error} retry={() => query.refetch()} />
      ) : (
        <div className="metric-grid">
          {Object.entries(labels).map(([key, label]) => (
            <div className="metric" key={key}>
              <small>{label}</small>
              <strong>
                {key.endsWith("paise")
                  ? money(Number(query.data?.[key] || 0))
                  : String(query.data?.[key] || 0)}
              </strong>
            </div>
          ))}
        </div>
      )}
      {revenue ? (
        <Notice>
          All fees start at zero. Gross ticket value is not platform revenue. No
          real money is collected or paid out.
        </Notice>
      ) : (
        <div className="cluster">
          <Link className="button primary" to="/reviews">
            Review hosts <ArrowRight size={16} />
          </Link>
          <Link className="button secondary" to="/reports">
            Review reports
          </Link>
        </div>
      )}
    </main>
  );
}

function Directory() {
  const { directory = "" } = useParams();
  const { params, param, draftSearch, setSearch, draftCity, setCity } =
    useDirectoryFilters(directory);
  const states: Record<string, string[]> = {
    users: ["ACTIVE", "SUSPENDED"],
    organizers: ["UNVERIFIED", "PENDING", "VERIFIED", "REJECTED"],
    reviews: ["PENDING", "VERIFIED", "REJECTED"],
    events: ["DRAFT", "PUBLISHED", "COMPLETED", "CANCELLED"],
    bookings: ["HELD", "CONFIRMED", "EXPIRED", "CANCELLED"],
    reports: ["OPEN", "RESOLVED"],
    jobs: ["PENDING", "RUNNING", "DONE", "FAILED"],
  };
  const query = useQuery({
    queryKey: ["admin-directory", directory, params.toString()],
    queryFn: ({ signal }) => loadDirectory(directory, params, signal),
    enabled: directory in directoryTitles,
    placeholderData: keepPreviousData,
  });
  const columns = directoryColumns[directory] || [];
  const returnTo = `/${directory}${params.size ? `?${params}` : ""}`;
  if (!(directory in directoryTitles))
    return (
      <main className="container">
        <Empty title="Page unavailable">
          Choose a section from the admin menu.
        </Empty>
      </main>
    );
  return (
    <main className="container" tabIndex={-1}>
      <div className="eyebrow">Platform directory</div>
      <h1>{directoryTitles[directory]}</h1>
      {directory === "events" && (
        <Notice>
          Drafts are saved gatherings, not pending approval requests. Hosts
          publish eligible drafts from the final wizard step. Use Status → DRAFT
          to inspect them.
        </Notice>
      )}
      {directory === "reviews" && (
        <Notice>
          This queue reviews host profiles for Demo verification. It does not
          approve individual gatherings.{" "}
          <Link className="inline-link" to="/events?status=DRAFT">
            View draft gatherings
          </Link>
        </Notice>
      )}
      <div className="split-fields">
        <Field label="Search">
          <input
            type="search"
            autoComplete="off"
            value={draftSearch}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Name or reference"
          />
        </Field>
        <Field label="Sort by">
          <select
            value={params.get("sort") || "newest"}
            onChange={(e) => param("sort", e.target.value)}
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
          </select>
        </Field>
        {states[directory] && (
          <Field label="Status">
            <select
              value={params.get("status") || ""}
              onChange={(e) => param("status", e.target.value)}
            >
              <option value="">All statuses</option>
              {states[directory].map((s) => (
                <option key={s} value={s}>
                  {display(s)}
                </option>
              ))}
            </select>
          </Field>
        )}
        {["events", "organizers", "organizations"].includes(directory) && (
          <Field label="City">
            <input
              value={draftCity}
              autoComplete="off"
              onChange={(e) => setCity(e.target.value)}
            />
          </Field>
        )}
      </div>
      <p
        className="small muted admin-results-status"
        role="status"
        aria-live="polite"
      >
        {query.isFetching
          ? "Updating results…"
          : query.data
            ? `${query.data.total} ${query.data.total === 1 ? "record" : "records"}`
            : ""}
      </p>
      {query.isPending ? (
        <Loading />
      ) : query.error ? (
        <ErrorPanel error={query.error} retry={() => query.refetch()} />
      ) : query.data?.items.length ? (
        <>
          <div
            className="admin-desktop-table table-wrap"
            role="region"
            aria-label={`${directoryTitles[directory]} results`}
            tabIndex={0}
            aria-busy={query.isFetching}
          >
            <table>
              <caption className="sr-only">
                {directoryTitles[directory]} results. Dates and times are UTC.
              </caption>
              <thead>
                <tr>
                  {columns.map((k) => (
                    <th key={k} scope="col">
                      {directory === "reviews" && k === "created_at"
                        ? "Submitted"
                        : fieldLabel(k)}
                    </th>
                  ))}
                  <th scope="col">Details</th>
                </tr>
              </thead>
              <tbody>
                {query.data.items.map((r) => (
                  <tr key={r.id}>
                    {columns.map((k) => (
                      <td key={k}>{recordValue(k, r[k])}</td>
                    ))}
                    <td>
                      <Link
                        className="inline-link"
                        to={`/${directory}/${r.id}`}
                        state={{ returnTo }}
                        aria-label={`Inspect ${display(r.display_name || r.title || r.name || r.display_reference || directoryTitles[directory])}`}
                      >
                        Inspect
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="admin-mobile-list">
            {query.data.items.map((r) => (
              <article className="admin-record" key={r.id}>
                <dl>
                  {columns.map((k) => (
                    <div key={k}>
                      <dt>
                        {directory === "reviews" && k === "created_at"
                          ? "Submitted"
                          : fieldLabel(k)}
                      </dt>
                      <dd>{recordValue(k, r[k])}</dd>
                    </div>
                  ))}
                </dl>
                <Link
                  className="button secondary"
                  to={`/${directory}/${r.id}`}
                  state={{ returnTo }}
                  aria-label={`Inspect ${display(r.display_name || r.title || r.name || r.display_reference || directoryTitles[directory])}`}
                >
                  Inspect <ArrowRight size={15} />
                </Link>
              </article>
            ))}
          </div>
          <div className="pagination">
            <Button
              variant="quiet"
              disabled={query.isFetching || query.data.page <= 1}
              onClick={() => param("page", String(query.data!.page - 1))}
            >
              Previous
            </Button>
            <small>Page {query.data.page}</small>
            <Button
              variant="quiet"
              disabled={
                query.isFetching ||
                query.data.page * query.data.page_size >= query.data.total
              }
              onClick={() => param("page", String(query.data!.page + 1))}
            >
              Next
            </Button>
          </div>
        </>
      ) : (
        <Empty title="Nothing to review here.">
          Try another filter or return later.
        </Empty>
      )}
      {directory === "audit" && (
        <p className="small muted">
          Audit history is read-only. It contains no passwords, tokens, or
          private gift assignments.
        </p>
      )}
    </main>
  );
}

function Inspection() {
  const { directory = "", recordId = "" } = useParams();
  return (
    <RecordInspection
      key={`${directory}/${recordId}`}
      directory={directory}
      recordId={recordId}
    />
  );
}

function RecordInspection({
  directory,
  recordId,
}: {
  directory: string;
  recordId: string;
}) {
  const location = useLocation();
  const requestedReturn = location.state?.returnTo;
  const returnTo =
    typeof requestedReturn === "string" &&
    (requestedReturn === `/${directory}` ||
      requestedReturn.startsWith(`/${directory}?`))
      ? requestedReturn
      : `/${directory}`;
  const query = useQuery({
    queryKey: ["admin-record", directory, recordId],
    queryFn: () => api<AdminRecord>(`/admin/${directory}/${recordId}`),
    enabled: directory in directoryTitles,
  });
  const [action, setAction] = useState(""),
    [reason, setReason] = useState("");
  const endpoint =
    directory === "reviews"
      ? `/admin/reviews/${recordId}/decision`
      : `/admin/${directory}/${recordId}/${action}`;
  const mutation = useAction(endpoint, "POST", () => {
    setAction("");
    setReason("");
    void query.refetch();
  });
  const closeAction = useCallback(() => {
    if (!mutation.isPending) setAction("");
  }, [mutation.isPending]);
  function chooseAction(value: string) {
    mutation.reset();
    setReason("");
    setAction(value);
  }
  if (!(directory in directoryTitles))
    return (
      <main className="container">
        <Empty title="Page unavailable">
          Choose a section from the admin menu.
        </Empty>
      </main>
    );
  if (query.isPending)
    return (
      <main className="container">
        <Loading />
      </main>
    );
  if (query.error)
    return (
      <main className="container">
        <Back to={returnTo} label="Back to events or directory" />
        <h1>{directoryTitles[directory]} inspection</h1>
        <ErrorPanel error={query.error} retry={() => query.refetch()} />
      </main>
    );
  const row = query.data!;
  const event = row.event as Event | undefined;
  const content = (
    <>
      <Back to={returnTo} />
      <div className="eyebrow">Administrative inspection</div>
      <h1>
        {String(
          row.title ||
            row.display_name ||
            row.name ||
            directoryTitles[directory] ||
            "Record",
        )}
      </h1>
      <Badge>Read from database</Badge>
      <dl className="panel" style={{ marginTop: 24 }}>
        {Object.entries(row)
          .filter(
            ([k, v]) => !["event", "user"].includes(k) && typeof v !== "object",
          )
          .map(([k, v]) => (
            <div className="data-row" key={k}>
              <dt>{fieldLabel(k)}</dt>
              <dd>{recordValue(k, v)}</dd>
            </div>
          ))}
      </dl>
      {directory === "users" && row.user && typeof row.user === "object" && (
        <section className="panel" style={{ marginTop: 18 }}>
          <h2>Account details</h2>
          <dl>
            {["display_name", "email", "is_admin", "suspended"].map((key) => (
              <div className="data-row" key={key}>
                <dt>{fieldLabel(key)}</dt>
                <dd>
                  {recordValue(key, (row.user as Record<string, unknown>)[key])}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      {event && (
        <section className="panel" style={{ marginTop: 18 }}>
          <h2>Venue inspection</h2>
          <p>
            {event.venue.name}
            <br />
            {event.venue.address}
          </p>
          <p>{event.venue.arrival_instructions}</p>
          <Notice>
            This private detail access is audited. Gift mappings are not
            available.
          </Notice>
        </section>
      )}
      {directory === "reviews" && row.state === "PENDING" && (
        <>
          <Notice>
            Simulated profile review only. No identity documents were collected.
            The public badge must say “Demo verification”.
          </Notice>
          <div className="cluster">
            <Button onClick={() => chooseAction("VERIFIED")}>
              Approve demo profile
            </Button>
            <Button variant="quiet" onClick={() => chooseAction("REJECTED")}>
              Reject with reason
            </Button>
          </div>
        </>
      )}
      {["users", "events"].includes(directory) && (
        <Button
          variant="quiet"
          style={{ marginTop: 20 }}
          onClick={() => chooseAction(row.suspended ? "restore" : "suspend")}
        >
          {row.suspended ? "Restore access" : "Suspend access"}
        </Button>
      )}
      {directory === "reports" && row.state === "OPEN" && (
        <div className="cluster" style={{ marginTop: 20 }}>
          <Button onClick={() => chooseAction("resolve")}>
            Resolve report
          </Button>
          <Link className="button quiet" to={`/events/${row.event_id}`}>
            Inspect event
          </Link>
        </div>
      )}
      {action && (
        <Dialog
          title={
            action === "VERIFIED"
              ? "Approve demo profile?"
              : action === "REJECTED"
                ? "Reject this review?"
                : action === "resolve"
                  ? "Resolve this report?"
                  : action === "restore"
                    ? "Restore access?"
                    : "Suspend access?"
          }
          onClose={closeAction}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              mutation.mutate(
                directory === "reviews"
                  ? { decision: action, reason: reason.trim() }
                  : { reason: reason.trim() },
              );
            }}
          >
            <Field label="Reason · recorded in audit">
              <textarea
                required
                maxLength={1000}
                disabled={mutation.isPending}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </Field>
            <Button pending={mutation.isPending} disabled={!reason.trim()}>
              Confirm action
            </Button>
            <Button
              type="button"
              variant="quiet"
              disabled={mutation.isPending}
              onClick={() => setAction("")}
            >
              Go back
            </Button>
            {mutation.error && <ErrorPanel error={mutation.error} />}
          </form>
        </Dialog>
      )}
    </>
  );
  return event ? (
    <ThemeScope theme={event.theme}>
      <main className="container reading admin-inspection" tabIndex={-1}>
        {content}
      </main>
    </ThemeScope>
  ) : (
    <main className="container reading admin-inspection" tabIndex={-1}>
      {content}
    </main>
  );
}
