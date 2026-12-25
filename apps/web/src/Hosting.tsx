import { CursorControls, useCursorPage } from "../../shared/pagination";
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Building2, Plus } from "lucide-react";
import {
  api,
  ApiError,
  type Event,
  type EventDraft,
  type Organizer,
  type Page,
  type Theme,
} from "../../../packages/api-client/src/client";
import {
  Back,
  Badge,
  Button,
  date,
  DemoBadge,
  Empty,
  ErrorPanel,
  EventCard,
  Field,
  Loading,
  money,
  Notice,
  photos,
  StepProgress,
  ThemeScope,
  themeNames,
  themeStyle,
} from "../../../packages/ui/src";
import { useAction, useSession } from "../../shared/session";
import { useEvent } from "./Events";
import { CoverPicker, type UploadedCover } from "./CoverPicker";
import { WizardErrorContext, WizardField } from "./WizardField";
import {
  fieldSteps,
  validateWizard,
  type WizardErrors,
} from "./wizardValidation";

type Member = {
  id: string;
  user_id: string;
  display_name: string;
  role: "OWNER" | "MANAGER" | "MEMBER";
};
export type Organization = {
  id: string;
  name: string;
  city: string;
  description: string;
  my_role: Member["role"];
  members: Member[];
};
function useOrganizerStatus() {
  return useQuery({
    queryKey: ["organizer"],
    queryFn: () => api<Organizer | null>("/me/organizer-profile"),
    refetchOnWindowFocus: "always",
    refetchOnMount: "always",
    refetchInterval: (query) =>
      query.state.data?.review_status === "PENDING" ? 15_000 : false,
  });
}
export function HostDashboard() {
  const { session } = useSession();
  const query = useCursorPage<Event>("/host/events", ["host-events"]);
  const organizer = useOrganizerStatus();
  return (
    <main className="container" tabIndex={-1}>
      <div className="eyebrow">Host mode</div>
      <div className="row host-dashboard-heading">
        <div>
          <h1>Hello, {session.user?.display_name}.</h1>
          <p className="muted">A little hospitality goes a long way.</p>
        </div>
        <Link
          className="button primary"
          to={organizer.data ? "/host/events/new" : "/host/setup"}
        >
          <Plus size={18} />
          Create a gathering
        </Link>
      </div>
      {organizer.data?.review_status === "VERIFIED" ? (
        <DemoBadge />
      ) : (
        <Notice>
          Public events need demo host approval. You can still prepare drafts
          and publish unlisted or invite-only gatherings.{" "}
          <Link className="inline-link" to="/host/review">
            Review status
          </Link>
        </Notice>
      )}
      {query.isPending ? (
        <Loading message="Gathering your host tools…" />
      ) : query.error ? (
        <ErrorPanel error={query.error} retry={() => query.refetch()} />
      ) : query.data?.items.length ? (
        <>
          <div className="row section-heading">
            <h2>Your gatherings</h2>
            <small>{query.data.items.length} shown</small>
          </div>
          {query.data.items.some((event) => event.status === "DRAFT") && (
            <Notice>
              Drafts stay private until you publish them. Open a draft, complete
              the steps, then choose Publish gathering on the final review
              screen. Host Demo verification is separate from saving a draft.
            </Notice>
          )}
          <div className="event-grid">
            {query.data.items.map((e) => (
              <EventCard
                key={e.id}
                event={e}
                to={
                  e.status === "DRAFT"
                    ? `/host/events/${e.id}/edit/theme`
                    : `/host/events/${e.id}`
                }
              />
            ))}
          </div>
        </>
      ) : (
        <Empty title="Make room for a new circle.">
          Start with a coffee, a book, or a table. We’ll guide you through it.
        </Empty>
      )}
      <CursorControls navigation={query.navigation} />
      <Link className="data-row" to="/organizations">
        <Building2 size={21} />
        Organizations and teammates <ArrowRight size={18} />
      </Link>
      <Link className="inline-link small" to="/discover">
        Switch to guest mode
      </Link>
    </main>
  );
}

export function HostSetup() {
  const { session } = useSession();
  const query = useQuery({
    queryKey: ["organizer"],
    queryFn: () => api<Organizer | null>("/me/organizer-profile"),
  });
  const [city, setCity] = useState(""),
    [description, setDescription] = useState(""),
    [contact, setContact] = useState(session.user?.email || ""),
    [website, setWebsite] = useState("");
  const save = useAction<Organizer>("/me/organizer-profile", "PUT", () => {
    void query.refetch();
  });
  useEffect(() => {
    if (query.data) {
      setCity(query.data.city);
      setDescription(query.data.description);
      setContact(query.data.contact_email);
      setWebsite(query.data.website || "");
    }
  }, [query.data]);
  return (
    <main className="container narrow" tabIndex={-1}>
      <Back to="/profile" />
      <h1>
        Make someone
        <br />
        <em>feel welcome.</em>
      </h1>
      <p>
        Host independently or bring your organization. You can keep joining
        gatherings too.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate({
            city,
            description,
            contact_email: contact,
            website: website || null,
          });
        }}
      >
        <Field label="City">
          <input
            required
            value={city}
            onChange={(e) => setCity(e.target.value)}
          />
        </Field>
        <Field label="About your hosting">
          <textarea
            required
            maxLength={2000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </Field>
        <Field label="Contact email · not public">
          <input
            type="email"
            required
            value={contact}
            onChange={(e) => setContact(e.target.value)}
          />
        </Field>
        <Field label="Public website · optional">
          <input
            type="url"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
        </Field>
        <Button
          pending={save.isPending}
          disabled={query.data?.review_status === "PENDING"}
        >
          Save organizer profile
        </Button>
        {save.error && <ErrorPanel error={save.error} />}{" "}
        {save.isSuccess && (
          <Notice tone="success">
            Profile saved.{" "}
            <Link className="inline-link" to="/host/review">
              Request demo review
            </Link>
          </Notice>
        )}
      </form>
      <Link className="data-row" to="/organizations">
        <Building2 size={20} />
        Add an organization · optional
        <ArrowRight size={18} />
      </Link>
    </main>
  );
}

export function HostReview() {
  const query = useOrganizerStatus();
  const submit = useAction("/me/organizer-reviews", "POST", () => {
    void query.refetch();
  });
  return (
    <main className="container narrow" tabIndex={-1}>
      <Back to="/host" />
      <h1>A little introduction.</h1>
      <p>
        This is a simulated organizer review. No government ID is needed or
        collected.
      </p>
      <Button
        variant="quiet"
        disabled={query.isFetching}
        onClick={() => void query.refetch()}
      >
        Refresh review status
      </Button>
      {query.isPending ? (
        <Loading />
      ) : query.error ? (
        <ErrorPanel error={query.error} />
      ) : !query.data ? (
        <Link className="button primary" to="/host/setup">
          Create organizer profile
        </Link>
      ) : (
        <>
          <Badge>
            {query.data.review_status === "VERIFIED"
              ? "Host approved · Demo verification"
              : query.data.review_status}
          </Badge>
          <h2 style={{ marginTop: 25 }}>{query.data.city}</h2>
          <p>{query.data.description}</p>
          {query.data.review_reason && (
            <Notice>{query.data.review_reason}</Notice>
          )}
          {query.data.review_status === "VERIFIED" ? (
            <DemoBadge />
          ) : query.data.review_status === "PENDING" ? (
            <Notice>
              Your request is waiting for the platform team. You can continue
              preparing gatherings.
            </Notice>
          ) : (
            <Button
              pending={submit.isPending}
              onClick={() => submit.mutate(undefined)}
            >
              Submit for demo review
            </Button>
          )}
          {submit.error && <ErrorPanel error={submit.error} />}
        </>
      )}
      <p className="footer-note">
        Approval appears as “Demo verification”. It does not confirm identity or
        guarantee safety.
      </p>
    </main>
  );
}

export function OrganizationPage() {
  const location = useLocation(),
    navigate = useNavigate();
  const id = location.pathname.split("/")[2];
  const query = useQuery({
    queryKey: ["organizations"],
    queryFn: () => api<Page<Organization>>("/organizations"),
  });
  const selected = query.data?.items.find((o) => o.id === id);
  const [name, setName] = useState(""),
    [city, setCity] = useState(""),
    [description, setDescription] = useState(""),
    [email, setEmail] = useState(""),
    [role, setRole] = useState("MEMBER");
  const create = useAction<Organization>("/organizations", "POST", (o) => {
    setName("");
    setCity("");
    navigate(`/organizations/${o.id}`);
  });
  const add = useAction(`/organizations/${id}/members`, "POST", () =>
    setEmail(""),
  );
  const edit = useAction(`/organizations/${id}`, "PATCH");
  return (
    <main className="container reading" tabIndex={-1}>
      <Back to={selected ? "/organizations" : "/profile"} />
      <h1>{selected ? selected.name : "Host together."}</h1>
      {query.isPending ? (
        <Loading />
      ) : query.error ? (
        <ErrorPanel error={query.error} />
      ) : selected ? (
        <>
          <p>{selected.description}</p>
          <Badge>Your role: {selected.my_role}</Badge>
          <Notice>
            Owners manage members. Owners and managers can manage all events
            belonging to this organization.
          </Notice>
          {selected.members.map((m) => (
            <MemberRow key={m.id} org={selected} member={m} />
          ))}
          {selected.my_role === "OWNER" && (
            <>
              <h2 className="section-heading">Add a teammate</h2>
              <p className="small muted">
                Use the email of an existing MerryCircle account. This does not
                send an email invitation.
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  add.mutate({ email, role });
                }}
              >
                <Field label="Registered email">
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </Field>
                <Field label="Organization role">
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                  >
                    <option value="MEMBER">Member · no event management</option>
                    <option value="MANAGER">
                      Manager · all organization events
                    </option>
                    <option value="OWNER">
                      Owner · events and memberships
                    </option>
                  </select>
                </Field>
                <Button pending={add.isPending}>Add member</Button>
                {add.error && <ErrorPanel error={add.error} />}
              </form>
              <details style={{ marginTop: 30 }}>
                <summary className="chip">Edit organization details</summary>
                <form
                  style={{ marginTop: 20 }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    edit.mutate(Object.fromEntries(f));
                  }}
                >
                  <Field label="Name">
                    <input name="name" required defaultValue={selected.name} />
                  </Field>
                  <Field label="City">
                    <input name="city" defaultValue={selected.city} />
                  </Field>
                  <Field label="Description">
                    <textarea
                      name="description"
                      defaultValue={selected.description}
                    />
                  </Field>
                  <Button pending={edit.isPending}>Save organization</Button>
                  {edit.error && <ErrorPanel error={edit.error} />}
                </form>
              </details>
            </>
          )}
        </>
      ) : (
        <>
          <p>
            Organizations are optional. Individual hosting works just as well.
          </p>
          {query.data?.items.map((o) => (
            <Link className="data-row" key={o.id} to={`/organizations/${o.id}`}>
              <span>
                <strong>{o.name}</strong>
                <small>
                  {o.members.length} members · {o.my_role}
                </small>
              </span>
              <ArrowRight size={18} />
            </Link>
          ))}
          <h2 className="section-heading">New organization</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              create.mutate({ name, city, description });
            }}
          >
            <Field label="Organization name">
              <input
                required
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </Field>
            <Field label="City">
              <input value={city} onChange={(e) => setCity(e.target.value)} />
            </Field>
            <Field label="Description">
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </Field>
            <Button pending={create.isPending}>Create organization</Button>
            {create.error && <ErrorPanel error={create.error} />}
          </form>
        </>
      )}
    </main>
  );
}
function MemberRow({ org, member }: { org: Organization; member: Member }) {
  const update = useAction(
    `/organizations/${org.id}/members/${member.id}`,
    "PATCH",
  );
  const remove = useAction(
    `/organizations/${org.id}/members/${member.id}`,
    "DELETE",
  );
  return (
    <div className="data-row">
      <div className="grow">
        <strong>{member.display_name}</strong>
        {org.my_role === "OWNER" ? (
          <select
            aria-label={`Role for ${member.display_name}`}
            value={member.role}
            disabled={update.isPending}
            onChange={(e) => update.mutate({ role: e.target.value })}
          >
            <option value="MEMBER">Member</option>
            <option value="MANAGER">Manager</option>
            <option value="OWNER">Owner</option>
          </select>
        ) : (
          <small>{member.role}</small>
        )}
        {(update.error || remove.error) && (
          <ErrorPanel error={update.error || remove.error} />
        )}
      </div>
      {org.my_role === "OWNER" && (
        <Button
          variant="quiet"
          pending={remove.isPending}
          onClick={() => {
            if (
              window.confirm(
                `Remove ${member.display_name} from this organization?`,
              )
            )
              remove.mutate(undefined);
          }}
        >
          Remove
        </Button>
      )}
    </div>
  );
}

const steps = [
  "theme",
  "essentials",
  "schedule",
  "venue",
  "pricing",
  "visibility",
  "gifting",
  "review",
];
const titles = [
  "Set the mood.",
  "The essentials.",
  "When shall we meet?",
  "A place to gather.",
  "Seats & pricing.",
  "Who can find you?",
  "A small surprise?",
  "Ready to welcome?",
];
const defaults: EventDraft = {
  theme: "custom",
  title: "",
  description: "",
  category: "custom",
  organization_id: null,
  cover_asset_id: "photo0",
  focal_x: 0.5,
  focal_y: 0.5,
  city: "",
  timezone: "Asia/Kolkata",
  starts_at: null,
  ends_at: null,
  booking_deadline: null,
  cancellation_deadline: null,
  capacity: 20,
  ticket_price_paise: 0,
  visibility: "PUBLIC",
  gift_enabled: false,
  gift_budget_paise: 50000,
  gift_opt_in_deadline: null,
  planned_draw_time: null,
  gift_instructions: "",
  arrival_overview: "",
  greeter_label: "",
  venue: {
    venue_type: "BUSINESS_VENUE",
    name: "",
    general_area: "",
    address: "",
    description: "",
    arrival_instructions: "",
    accessibility: "",
    map_link: null,
    permission_confirmed: false,
  },
};
function fromEvent(e: Event): EventDraft {
  const result = { ...defaults } as Record<string, unknown>;
  for (const k of Object.keys(defaults)) {
    if (k !== "venue") result[k] = (e as unknown as Record<string, unknown>)[k];
  }
  const v = { ...defaults.venue } as Record<string, unknown>;
  for (const k of Object.keys(v))
    v[k] = (e.venue as unknown as Record<string, unknown>)[k] ?? v[k];
  result.venue = v;
  return result as EventDraft;
}
export function localTime(iso: string | null | undefined, zone: string) {
  if (!iso) return "";
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const get = (t: string) => p.find((x) => x.type === t)?.value;
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}
export function instant(value: string, zone: string) {
  if (!value) return null;
  const target = Date.parse(`${value}:00Z`);
  let candidate = target;
  for (let i = 0; i < 3; i++) {
    const represented = Date.parse(
      `${localTime(new Date(candidate).toISOString(), zone)}:00Z`,
    );
    candidate += target - represented;
  }
  const iso = new Date(candidate).toISOString();
  if (localTime(iso, zone) !== value)
    throw new Error(
      "That local time does not exist in this time zone. Choose another time.",
    );
  return iso;
}
export function Wizard() {
  const { eventId } = useParams();
  const location = useLocation(),
    navigate = useNavigate();
  const index = steps.indexOf(location.pathname.split("/").at(-1) || "");
  const step = index < 0 ? 0 : index;
  const query = useEvent(eventId);
  const organizations = useQuery({
    queryKey: ["organizations"],
    queryFn: () => api<Page<Organization>>("/organizations"),
  });
  const [form, setForm] = useState<EventDraft>(structuredClone(defaults)),
    [version, setVersion] = useState(1),
    [problem, setProblem] = useState(""),
    [dirty, setDirty] = useState(false);
  const [coverBusy, setCoverBusy] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<WizardErrors>({});
  const [focusRequest, setFocusRequest] = useState(0);
  const [uploadedCover, setUploadedCover] = useState<UploadedCover>();
  const availableCover =
    uploadedCover ||
    (query.data?.cover_url && !/^photo[0-3]$/.test(query.data.cover_asset_id)
      ? {
          asset_id: query.data.cover_asset_id,
          cover_url: query.data.cover_url,
        }
      : undefined);
  const selectedCover =
    availableCover?.asset_id === form.cover_asset_id
      ? availableCover
      : undefined;
  useEffect(() => {
    if (query.data && !dirty && query.data.version >= version) {
      setForm(fromEvent(query.data));
      setVersion(query.data.version);
    }
  }, [query.data, dirty, version]);
  useEffect(() => {
    if (!dirty && !coverBusy) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, coverBusy]);
  const save = useAction<Event>(
    eventId ? `/events/${eventId}` : "/events",
    eventId ? "PATCH" : "POST",
  );
  const publish = useAction<Event>(`/events/${eventId}/publish`, "POST", (e) =>
    navigate(`/host/events/${e.id}`),
  );
  const serverNow = () =>
    query.data?.server_time
      ? Date.parse(query.data.server_time) +
        Math.max(0, Date.now() - query.dataUpdatedAt)
      : Date.now();
  const validate = (value = form) =>
    validateWizard(value, serverNow(), query.data?.status === "PUBLISHED");
  useEffect(() => {
    const key = Object.keys(fieldErrors).find(
      (key) => fieldSteps[key] === step,
    );
    if (!key) return;
    const frame = requestAnimationFrame(() => {
      const input = document.querySelector<HTMLElement>(
        `[data-wizard-field="${key}"] input, [data-wizard-field="${key}"] textarea, [data-wizard-field="${key}"] select`,
      );
      input?.focus({ preventScroll: true });
      input?.scrollIntoView({ block: "center", behavior: "instant" });
    });
    return () => cancelAnimationFrame(frame);
  }, [step, focusRequest]);
  function showIssues(errors: WizardErrors) {
    setFieldErrors(errors);
    setFocusRequest((value) => value + 1);
    setProblem("Please check the highlighted fields before continuing.");
    const first = Object.keys(errors).sort(
      (a, b) => (fieldSteps[a] ?? 7) - (fieldSteps[b] ?? 7),
    )[0];
    const target = fieldSteps[first];
    if (eventId && target !== undefined && target !== step)
      navigate(`/host/events/${eventId}/edit/${steps[target]}`);
  }
  function handleServerError(error: unknown) {
    if (!(error instanceof ApiError)) return;
    const errors: WizardErrors = {};
    const aliases: Record<string, string> = {
      "Map link": "venue.map_link",
      "Maximum guests": "capacity",
      "Ticket price": "ticket_price_paise",
      "Guests join by": "gift_opt_in_deadline",
      "Host can draw after": "planned_draw_time",
    };
    for (const item of error.fields) {
      const path = item.field.replace(/^body\./, "");
      const key =
        path in fieldSteps
          ? path
          : aliases[path] ||
            Object.keys(fieldSteps).find(
              (key) =>
                key.split(".").at(-1)?.replaceAll("_", " ").toLowerCase() ===
                path.toLowerCase(),
            );
      if (key) errors[key] = item.message;
    }
    const local = validate();
    const related: Record<string, string[]> = {
      CAPACITY_LIMIT: ["capacity"],
      INVALID_TIMING: [
        "starts_at",
        "ends_at",
        "booking_deadline",
        "cancellation_deadline",
      ],
      INVALID_GIFT_TIMING: ["gift_opt_in_deadline", "planned_draw_time"],
      EVENT_IN_PAST: ["starts_at", "booking_deadline"],
      GIFT_INCOMPLETE: [
        "gift_opt_in_deadline",
        "planned_draw_time",
        "gift_instructions",
      ],
      EVENT_INCOMPLETE: Object.keys(local),
    };
    for (const key of related[error.code] || [])
      if (!errors[key]) errors[key] = local[key] || error.message;
    if (Object.keys(errors).length) showIssues(errors);
  }
  function updateForm(next: EventDraft) {
    setForm(next);
    const checked = validate(next);
    const remaining = Object.fromEntries(
      Object.keys(fieldErrors)
        .filter((key) => checked[key])
        .map((key) => [key, checked[key]]),
    );
    setFieldErrors(remaining);
    if (
      !Object.keys(remaining).length &&
      problem === "Please check the highlighted fields before continuing."
    )
      setProblem("");
  }
  function set<K extends keyof EventDraft>(key: K, value: EventDraft[K]) {
    setDirty(true);
    updateForm({ ...form, [key]: value });
  }
  function venue(key: string, value: unknown) {
    setDirty(true);
    updateForm({
      ...form,
      venue: { ...defaults.venue!, ...form.venue, [key]: value },
    });
  }
  async function persist(next: number | "exit") {
    setProblem("");
    save.reset();
    publish.reset();
    if (typeof next === "number" && next > step) {
      const errors = Object.fromEntries(
        Object.entries(validate()).filter(([key]) => fieldSteps[key] === step),
      );
      if (Object.keys(errors).length) {
        showIssues(errors);
        return;
      }
    }
    try {
      const result = await save.mutateAsync(
        eventId ? { ...form, version } : form,
      );
      setForm(fromEvent(result));
      setVersion(result.version);
      setDirty(false);
      setFieldErrors({});
      navigate(
        next === "exit"
          ? "/host/events"
          : `/host/events/${result.id}/edit/${steps[next]}`,
      );
    } catch (error) {
      handleServerError(error);
    }
  }
  const theme = (form.theme || "custom") as Theme;
  const tz = form.timezone || "Asia/Kolkata";
  const schedule = (
    key:
      | "starts_at"
      | "ends_at"
      | "booking_deadline"
      | "cancellation_deadline"
      | "gift_opt_in_deadline"
      | "planned_draw_time",
    label: string,
  ) => (
    <WizardField key={key} name={key} label={label}>
      <input
        type="datetime-local"
        value={localTime(form[key], tz)}
        onChange={(e) => {
          try {
            set(key, instant(e.target.value, tz));
            setProblem("");
          } catch (err) {
            setProblem((err as Error).message);
          }
        }}
      />
    </WizardField>
  );
  if (eventId && query.isPending)
    return (
      <main className="container narrow">
        <Loading />
      </main>
    );
  if (query.error)
    return (
      <main className="container narrow">
        <ErrorPanel error={query.error} />
      </main>
    );
  return (
    <WizardErrorContext.Provider value={fieldErrors}>
      <ThemeScope theme={theme}>
        <main className="container narrow" tabIndex={-1}>
          <Back to="/host/events" label="My gatherings" />
          <div className="row">
            <div className="eyebrow">Create a gathering · {step + 1} / 8</div>
            <small>
              {dirty
                ? "Unsaved changes"
                : eventId
                  ? "Draft saved"
                  : "New draft"}
            </small>
          </div>
          <StepProgress step={step} />
          <h1>{titles[step]}</h1>
          {step === 0 && (
            <>
              <p className="muted">
                A little personality for your gathering. You can change it
                later.
              </p>
              <div className="theme-choices">
                {(Object.keys(themeNames) as Theme[]).map((t) => (
                  <button
                    key={t}
                    className={`event-theme theme-choice ${theme === t ? "selected" : ""}`}
                    style={themeStyle(t)}
                    aria-pressed={theme === t}
                    onClick={() => set("theme", t)}
                  >
                    <span>{themeNames[t]}</span>
                    <div className="theme-dots">
                      <i style={{ background: "var(--event-brand)" }} />
                      <i style={{ background: "var(--event-action)" }} />
                      <i style={{ background: "var(--event-highlight)" }} />
                    </div>
                  </button>
                ))}
              </div>
              <Notice>
                Themes change the look, not who can join or what they pay. Other
                gathering types use the custom base.
              </Notice>
            </>
          )}
          {step === 1 && (
            <>
              <WizardField name="title" label="Event title">
                <input
                  required
                  maxLength={140}
                  value={form.title}
                  onChange={(e) => set("title", e.target.value)}
                />
              </WizardField>
              <WizardField name="description" label="The story">
                <textarea
                  maxLength={5000}
                  value={form.description}
                  onChange={(e) => set("description", e.target.value)}
                />
              </WizardField>
              <WizardField name="category" label="Category">
                <select
                  value={form.category}
                  onChange={(e) =>
                    set("category", e.target.value as EventDraft["category"])
                  }
                >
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
                    <option value={c} key={c}>
                      {c.replace("_", " ")}
                    </option>
                  ))}
                </select>
              </WizardField>
              <WizardField name="organization_id" label="Hosting as">
                <select
                  value={form.organization_id || ""}
                  onChange={(e) =>
                    set("organization_id", e.target.value || null)
                  }
                >
                  <option value="">An individual host</option>
                  {organizations.data?.items
                    .filter((o) => o.my_role !== "MEMBER")
                    .map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}
                      </option>
                    ))}
                </select>
              </WizardField>
              <h2 className="section-heading">Choose a cover</h2>
              <CoverPicker
                eventId={eventId}
                selected={form.cover_asset_id || "photo0"}
                uploaded={availableCover}
                focalX={form.focal_x ?? 0.5}
                focalY={form.focal_y ?? 0.5}
                onBusy={setCoverBusy}
                onSelect={(id, cover) => {
                  if (cover) setUploadedCover(cover);
                  set("cover_asset_id", id);
                }}
              />
              <WizardField
                name="focal_x"
                label="Cover focal point · horizontal"
              >
                <input
                  type="range"
                  min="0"
                  max="1"
                  step=".05"
                  value={form.focal_x}
                  onChange={(e) => set("focal_x", Number(e.target.value))}
                />
              </WizardField>
              <WizardField name="focal_y" label="Cover focal point · vertical">
                <input
                  type="range"
                  min="0"
                  max="1"
                  step=".05"
                  value={form.focal_y}
                  onChange={(e) => set("focal_y", Number(e.target.value))}
                />
              </WizardField>
              <p className="small muted">
                Curated photographs illustrate fictional gatherings. They do not
                identify your guests.
              </p>
            </>
          )}
          {step === 2 && (
            <>
              <WizardField name="timezone" label="Event time zone">
                <select
                  value={form.timezone}
                  onChange={(e) => set("timezone", e.target.value)}
                >
                  {[
                    ...new Set([
                      tz,
                      "Asia/Kolkata",
                      "Asia/Dubai",
                      "Asia/Singapore",
                      "Europe/London",
                      "America/New_York",
                      "America/Los_Angeles",
                      "Australia/Sydney",
                    ]),
                  ].map((zone) => (
                    <option key={zone} value={zone}>
                      {zone}
                    </option>
                  ))}
                </select>
              </WizardField>
              <p className="small">
                All entries below are local to {tz}. Time zone becomes fixed
                after publication.
              </p>
              {schedule("starts_at", "Start")}
              {schedule("ends_at", "End")}
              {schedule("booking_deadline", "Bookings close")}
              {schedule(
                "cancellation_deadline",
                "Free cancellation until · defaults to start",
              )}
            </>
          )}
          {step === 3 && (
            <>
              <WizardField name="venue.venue_type" label="Venue type">
                <select
                  value={form.venue?.venue_type}
                  onChange={(e) => venue("venue_type", e.target.value)}
                >
                  <option value="BUSINESS_VENUE">Business venue</option>
                  <option value="PUBLIC_VENUE">Public venue</option>
                  <option value="PRIVATE_VENUE">Private venue</option>
                </select>
              </WizardField>
              <WizardField name="venue.name" label="Venue name">
                <input
                  value={form.venue?.name}
                  onChange={(e) => venue("name", e.target.value)}
                />
              </WizardField>
              <WizardField name="city" label="City">
                <input
                  value={form.city}
                  onChange={(e) => set("city", e.target.value)}
                />
              </WizardField>
              <WizardField
                name="venue.general_area"
                label="General area · shown before booking"
              >
                <input
                  value={form.venue?.general_area}
                  onChange={(e) => venue("general_area", e.target.value)}
                />
              </WizardField>
              <WizardField
                name="venue.address"
                label="Exact address"
                hint="Private-venue addresses stay hidden until confirmation. Don’t repeat them in public descriptions."
              >
                <textarea
                  value={form.venue?.address}
                  onChange={(e) => venue("address", e.target.value)}
                />
              </WizardField>
              <WizardField
                name="arrival_overview"
                label="Your first ten minutes · public overview"
              >
                <textarea
                  value={form.arrival_overview}
                  placeholder="Explain the welcome and first activity. Keep private directions below."
                  onChange={(e) => set("arrival_overview", e.target.value)}
                />
              </WizardField>
              <WizardField name="greeter_label" label="Who greets guests?">
                <input
                  value={form.greeter_label}
                  onChange={(e) => set("greeter_label", e.target.value)}
                />
              </WizardField>
              <WizardField
                name="venue.arrival_instructions"
                label="Exact meeting and arrival instructions"
              >
                <textarea
                  value={form.venue?.arrival_instructions}
                  onChange={(e) =>
                    venue("arrival_instructions", e.target.value)
                  }
                />
              </WizardField>
              <WizardField name="venue.accessibility" label="Accessibility">
                <input
                  value={form.venue?.accessibility}
                  onChange={(e) => venue("accessibility", e.target.value)}
                />
              </WizardField>
              <WizardField
                name="venue.map_link"
                label="Map link · optional HTTPS"
              >
                <input
                  type="url"
                  value={form.venue?.map_link || ""}
                  onChange={(e) => venue("map_link", e.target.value || null)}
                />
              </WizardField>
              <div
                data-wizard-field="venue.permission_confirmed"
                className={`wizard-permission${fieldErrors["venue.permission_confirmed"] ? " invalid" : ""}`}
              >
                <label>
                  <input
                    type="checkbox"
                    checked={form.venue?.permission_confirmed}
                    aria-invalid={!!fieldErrors["venue.permission_confirmed"]}
                    aria-describedby={
                      fieldErrors["venue.permission_confirmed"]
                        ? "venue-permission-error"
                        : undefined
                    }
                    onChange={(e) =>
                      venue("permission_confirmed", e.target.checked)
                    }
                  />
                  I have permission to host here.
                </label>
                {fieldErrors["venue.permission_confirmed"] && (
                  <p
                    className="field-error"
                    role="alert"
                    id="venue-permission-error"
                  >
                    {fieldErrors["venue.permission_confirmed"]}
                  </p>
                )}
              </div>
            </>
          )}
          {step === 4 && (
            <>
              <WizardField name="capacity" label="Maximum guests">
                <input
                  type="number"
                  min="1"
                  max="500"
                  value={form.capacity}
                  onChange={(e) => set("capacity", Number(e.target.value))}
                />
              </WizardField>
              <WizardField
                name="ticket_price_paise"
                label="Ticket price · INR"
                hint="Use 0 for a free gathering. Checkout is a simulation."
              >
                <input
                  type="number"
                  min="0"
                  max="1000000"
                  step=".01"
                  value={(form.ticket_price_paise || 0) / 100}
                  onChange={(e) =>
                    set(
                      "ticket_price_paise",
                      Math.round(Number(e.target.value) * 100),
                    )
                  }
                />
              </WizardField>
              <Notice>
                No host, creation, or platform fees in this pilot. Guests pay no
                real money.
              </Notice>
            </>
          )}
          {step === 5 && (
            <>
              <WizardField name="visibility" label="Visibility">
                <select
                  value={form.visibility}
                  onChange={(e) =>
                    set(
                      "visibility",
                      e.target.value as EventDraft["visibility"],
                    )
                  }
                >
                  <option value="PUBLIC">Public · listed in Explore</option>
                  <option value="UNLISTED">
                    Unlisted · anyone holding the link
                  </option>
                  <option value="INVITE_ONLY">
                    Invite only · one guest per invitation
                  </option>
                </select>
              </WizardField>
              <Notice>
                {form.visibility === "PUBLIC"
                  ? "Public publishing requires Demo verification."
                  : form.visibility === "UNLISTED"
                    ? "The link can be forwarded. An unlisted link is not participant-only privacy."
                    : "Create separate single-use invitations after publishing. Redemption does not reserve a seat."}
              </Notice>
              <p>
                Private-venue addresses stay hidden until a confirmed booking,
                regardless of visibility.
              </p>
            </>
          )}
          {step === 6 && (
            <>
              <label>
                <input
                  type="checkbox"
                  checked={form.gift_enabled}
                  onChange={(e) => set("gift_enabled", e.target.checked)}
                />
                Enable an optional gift exchange
              </label>
              {form.gift_enabled && (
                <>
                  <WizardField
                    name="gift_budget_paise"
                    label="Maximum gift budget · INR"
                  >
                    <input
                      type="number"
                      min="0"
                      step=".01"
                      value={(form.gift_budget_paise || 0) / 100}
                      onChange={(e) =>
                        set(
                          "gift_budget_paise",
                          Math.round(Number(e.target.value) * 100),
                        )
                      }
                    />
                  </WizardField>
                  {schedule("gift_opt_in_deadline", "Guests join by")}
                  {schedule("planned_draw_time", "Host can draw after")}
                  <WizardField
                    name="gift_instructions"
                    label="Gift instructions"
                  >
                    <textarea
                      value={form.gift_instructions}
                      onChange={(e) => set("gift_instructions", e.target.value)}
                    />
                  </WizardField>
                  <Notice>
                    The host draws manually. Names stay private; completed draws
                    cannot be reshuffled.
                  </Notice>
                </>
              )}
            </>
          )}
          {step === 7 && (
            <>
              <div className="event-hero" style={{ height: 230 }}>
                <img
                  className="event-photo"
                  src={
                    selectedCover?.cover_url ||
                    photos[
                      Number(
                        (form.cover_asset_id || "photo0").replace("photo", ""),
                      )
                    ]
                  }
                  style={{
                    objectPosition: `${(form.focal_x || 0) * 100}% ${(form.focal_y || 0) * 100}%`,
                  }}
                  alt={
                    selectedCover
                      ? "Your uploaded gathering cover"
                      : "Fictional gathering cover"
                  }
                />
              </div>
              <h2>{form.title || "Your gathering title"}</h2>
              <div className="badge-row">
                <Badge>{themeNames[theme]}</Badge>
                <Badge>{form.visibility}</Badge>
                <Badge>{form.capacity} seats</Badge>
              </div>
              <p>{form.description || "Add your story in essentials."}</p>
              <div className="data-row">
                <span>Date and time</span>
                <strong>{date(form.starts_at, tz)}</strong>
              </div>
              <div className="data-row">
                <span>Venue</span>
                <strong>{form.venue?.name || "Add a venue"}</strong>
              </div>
              <div className="data-row">
                <span>Ticket · simulation</span>
                <strong>{money(form.ticket_price_paise || 0)}</strong>
              </div>
              <div className="data-row">
                <span>Gifting</span>
                <strong>
                  {form.gift_enabled
                    ? `Optional · ${money(form.gift_budget_paise || 0)}`
                    : "Off"}
                </strong>
              </div>
              <h2 className="section-heading">The first hello.</h2>
              <p>{form.arrival_overview || "Add your arrival overview."}</p>
              <p>{form.greeter_label || "Add who greets guests."}</p>
              <Notice>
                This preview uses your draft. Placeholder guidance is not
                published as event information. All pilot fees are zero.
              </Notice>
              {form.visibility === "PUBLIC" && !query.data?.demo_verified && (
                <Notice tone="warning">
                  Public publication needs Demo verification.{" "}
                  <Link className="inline-link" to="/host/review">
                    View review status
                  </Link>
                </Notice>
              )}
            </>
          )}
          {problem && <Notice tone="error">{problem}</Notice>}
          {save.error && <ErrorPanel error={save.error} />}{" "}
          {publish.error && <ErrorPanel error={publish.error} />}
          <div className="wizard-footer">
            {step > 0 && (
              <Button
                variant="quiet"
                disabled={save.isPending || coverBusy}
                onClick={() => void persist(step - 1)}
              >
                Back
              </Button>
            )}
            {step < 7 ? (
              <Button
                pending={save.isPending}
                disabled={coverBusy}
                onClick={() => void persist(step + 1)}
              >
                Continue <ArrowRight size={17} />
              </Button>
            ) : (
              <Button
                pending={publish.isPending || save.isPending}
                disabled={
                  coverBusy ||
                  (form.visibility === "PUBLIC" && !query.data?.demo_verified)
                }
                onClick={async () => {
                  setProblem("");
                  save.reset();
                  publish.reset();
                  const errors = validate();
                  if (Object.keys(errors).length) {
                    showIssues(errors);
                    return;
                  }
                  try {
                    const saved = await save.mutateAsync({ ...form, version });
                    setVersion(saved.version);
                    setDirty(false);
                    await publish.mutateAsync(undefined);
                  } catch (error) {
                    handleServerError(error);
                  }
                }}
              >
                Publish gathering
              </Button>
            )}
            <Button
              variant="quiet"
              disabled={save.isPending || coverBusy}
              onClick={() => void persist("exit")}
            >
              Save draft and exit
            </Button>
          </div>
        </main>
      </ThemeScope>
    </WizardErrorContext.Provider>
  );
}
