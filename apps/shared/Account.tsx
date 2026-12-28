import { CursorControls, useCursorPage } from "./pagination";
import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  Bell,
  Building2,
  ChevronRight,
  Download,
  LogOut,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import {
  api,
  adminApp,
  type Organizer,
  type Page,
  type Session,
} from "../../packages/api-client/src/client";
import {
  Back,
  Badge,
  Brand,
  Button,
  date,
  Empty,
  ErrorPanel,
  Field,
  Loading,
  Mark,
  Notice,
} from "../../packages/ui/src";
import { safeNext, useAction, useSession } from "./session";
import { GoogleAccountLink, GoogleSignIn } from "./GoogleSignIn";
import { UserAuthPage } from "./UserAuthPage";

export function AuthPage({ signup = false }: { signup?: boolean }) {
  return adminApp ? <PasswordAuthPage signup={signup} /> : <UserAuthPage />;
}

// Retained for password authentication's future return. Only the admin app
// currently mounts this form; the public app mounts Google-only sign-in.
function PasswordAuthPage({ signup = false }: { signup?: boolean }) {
  // Fixed by the app's Vite configuration, so the other realm's UI is removed
  // from the production bundle rather than selected by a URL or user input.
  const admin = adminApp;
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const {
    refresh,
    session,
    pending: sessionPending,
    error: sessionError,
  } = useSession();
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [name, setName] = useState(""),
    [adult, setAdult] = useState(false);
  const [factor, setFactor] = useState("");
  const [useRecoveryCode, setUseRecoveryCode] = useState(false);
  const mutation = useAction<Session>(
    admin ? "/admin/auth/login" : signup ? "/auth/register" : "/auth/login",
    "POST",
    async () => {
      await refresh();
      navigate(safeNext(params.get("next"), admin ? "/" : "/discover"), {
        replace: true,
      });
    },
  );
  function submit(e: FormEvent) {
    e.preventDefault();
    mutation.mutate(
      signup
        ? { email, password, display_name: name, adult_attested: adult }
        : admin
          ? {
              email,
              password,
              ...(useRecoveryCode
                ? { recovery_code: factor }
                : { otp_code: factor }),
            }
          : { email, password },
    );
  }
  if (sessionPending)
    return (
      <main className="container narrow">
        <Loading />
      </main>
    );
  if (sessionError)
    return (
      <main className="container narrow">
        <ErrorPanel
          error={sessionError}
          retry={() => {
            void refresh();
          }}
        />
      </main>
    );
  if (session.user && (!admin || session.user.is_admin))
    return (
      <main className="container narrow" tabIndex={-1}>
        <Notice>You're signed in as {session.user.display_name}.</Notice>
        <Link
          className="button primary"
          to={safeNext(params.get("next"), admin ? "/" : "/discover")}
        >
          Continue <ArrowRight size={16} />
        </Link>
      </main>
    );
  return (
    <main className="container narrow" tabIndex={-1}>
      <Back to={admin ? "/" : "/discover"} />
      <div className="auth-intro">
        <Mark className="auth-mark" />
        <div className="eyebrow">
          {admin ? "Platform access" : "Your account"}
        </div>
        <h1>
          {admin ? "Admin sign in" : signup ? "Let’s meet" : "Welcome back"}
        </h1>
        <p className="muted">
          {admin
            ? "Use your platform administrator account."
            : "One account to join a table or host your own."}
        </p>
        <form onSubmit={submit}>
          {signup && (
            <Field label="Display name">
              <input
                autoComplete="nickname"
                required
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </Field>
          )}
          <Field label="Email address">
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Field>
          <Field
            label="Password"
            hint={signup ? "At least 12 characters." : ""}
          >
            <input
              type="password"
              autoComplete={signup ? "new-password" : "current-password"}
              minLength={signup ? 12 : 1}
              maxLength={128}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
          {admin && (
            <>
              <Field
                label={
                  useRecoveryCode ? "Admin recovery code" : "Authenticator code"
                }
                hint={
                  useRecoveryCode
                    ? "Each saved recovery code can be used once."
                    : "Enter the six-digit code from your authenticator app."
                }
              >
                <input
                  required
                  value={factor}
                  autoComplete="one-time-code"
                  inputMode={useRecoveryCode ? "text" : "numeric"}
                  pattern={useRecoveryCode ? undefined : "[0-9]{6}"}
                  minLength={useRecoveryCode ? 20 : 6}
                  maxLength={useRecoveryCode ? 128 : 6}
                  onChange={(e) => setFactor(e.target.value)}
                />
              </Field>
              <button
                className="inline-link small"
                type="button"
                onClick={() => {
                  setUseRecoveryCode(!useRecoveryCode);
                  setFactor("");
                }}
              >
                {useRecoveryCode
                  ? "Use authenticator instead"
                  : "Use a recovery code"}
              </button>
            </>
          )}
          {signup && (
            <label className="small">
              <input
                type="checkbox"
                checked={adult}
                required
                onChange={(e) => setAdult(e.target.checked)}
              />
              I confirm I’m 18 or older. This is self-declared.
            </label>
          )}
          {!signup && (
            <Link className="inline-link small" to="/recovery">
              Forgot password?
            </Link>
          )}
          {mutation.error && <ErrorPanel error={mutation.error} />}
          <Button
            className="full"
            style={{ marginTop: 24 }}
            pending={mutation.isPending}
          >
            {signup ? "Create account" : "Sign in"}
            <ArrowRight size={17} />
          </Button>
        </form>
        {!admin && (
          <GoogleSignIn
            signup={signup}
            adult={adult}
            displayName={name}
            onSuccess={async () => {
              await queryClient.invalidateQueries({
                predicate: (query) => query.queryKey[0] !== "session",
              });
              await refresh();
              navigate(safeNext(params.get("next"), "/discover"), {
                replace: true,
              });
            }}
          />
        )}
        {!admin && (
          <p className="small" style={{ textAlign: "center", marginTop: 25 }}>
            {signup ? "Already a member?" : "New here?"}{" "}
            <Link
              className="inline-link"
              to={`/${signup ? "login" : "signup"}?${params}`}
            >
              {signup ? "Sign in" : "Create an account"}
            </Link>
          </p>
        )}
      </div>
    </main>
  );
}
export function RecoveryPage() {
  const [token, setToken] = useState(""),
    [password, setPassword] = useState(""),
    [confirm, setConfirm] = useState("");
  const { refresh } = useSession();
  const mutation = useAction("/auth/recovery/complete", "POST", () => {
    void refresh();
  });
  return (
    <main className="container narrow" tabIndex={-1}>
      <Back to="/login" />
      <h1>Let’s get you back in.</h1>
      <p>
        Password recovery is handled by the pilot operator. After checking your
        identity offline, they can give you a private, short-lived recovery
        code.
      </p>
      <Notice>No email is sent automatically. Keep your code private.</Notice>
      {mutation.isSuccess ? (
        <Notice tone="success">
          Password updated.{" "}
          <Link className="inline-link" to="/login">
            Sign in again
          </Link>
          .
        </Notice>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (password === confirm) mutation.mutate({ token, password });
          }}
        >
          <Field label="Recovery code">
            <input
              required
              autoComplete="off"
              value={token}
              onChange={(e) => setToken(e.target.value)}
            />
          </Field>
          <Field label="New password">
            <input
              required
              type="password"
              minLength={12}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
          <Field label="Confirm password">
            <input
              required
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
          </Field>
          {confirm && password !== confirm && (
            <Notice tone="error">Passwords don’t match.</Notice>
          )}
          {mutation.error && <ErrorPanel error={mutation.error} />}
          <Button pending={mutation.isPending} disabled={password !== confirm}>
            Update password
          </Button>
        </form>
      )}
    </main>
  );
}
export function ProfilePage() {
  const { session, refresh } = useSession();
  const client = useQueryClient();
  const navigate = useNavigate();
  const [name, setName] = useState(session.user?.display_name || "");
  const organizer = useQuery({
    queryKey: ["organizer"],
    queryFn: () => api<Organizer | null>("/me/organizer-profile"),
  });
  const save = useAction("/me", "PATCH", () => {
    void refresh();
  });
  const logout = useAction("/auth/logout", "POST", async () => {
    client.clear();
    await refresh();
    navigate("/");
  });
  return (
    <main className="container narrow" tabIndex={-1}>
      <div className="eyebrow">Your circle starts with you</div>
      <h1>My profile</h1>
      <div className="avatar">{name.slice(0, 1)}</div>
      <p style={{ textAlign: "center" }}>
        {session.user?.email}
        <br />
        <Badge>
          {session.user?.email_verified ? "Email verified" : "Email unverified"}
        </Badge>
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate({ display_name: name });
        }}
      >
        <Field label="Display name">
          <input
            value={name}
            maxLength={80}
            required
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <Button pending={save.isPending}>Save profile</Button>
        {save.error && <ErrorPanel error={save.error} />}{" "}
        {save.isSuccess && <Notice tone="success">Profile saved.</Notice>}
      </form>
      <GoogleAccountLink />
      <hr />
      <div className="list-nav">
        <Link to="/host/setup">
          <UserRound size={20} />
          {organizer.data ? "Organizer profile" : "Become an organizer"}
          <ChevronRight size={17} />
        </Link>
        <Link to="/organizations">
          <Building2 size={20} />
          Organizations
        </Link>
        <Link to="/host/review">
          <ShieldCheck size={20} />
          Demo host review
        </Link>
        <Link to="/notifications">
          <Bell size={20} />
          Inbox
        </Link>
        <Link to="/install">
          <Download size={20} />
          Install MerryCircle
        </Link>
        <Link to="/about">About MerryCircle</Link>
      </div>
      <Button
        variant="quiet"
        onClick={() => logout.mutate(undefined)}
        pending={logout.isPending}
      >
        <LogOut size={18} />
        Sign out
      </Button>
      {logout.error && <ErrorPanel error={logout.error} />}
    </main>
  );
}
export function AboutPage() {
  return (
    <main className="container narrow" tabIndex={-1}>
      <Back to="/profile" />
      <Brand />
      <h1 className="page-title">
        A little courage.
        <br />
        <em>A new circle.</em>
      </h1>
      <p>
        MerryCircle brings people together around real tables, small activities,
        and the occasional wrapped surprise.
      </p>
      <p>Come solo. Find your circle.</p>
      <Notice>
        Payments and organizer review are simulated in this prototype. A demo
        review does not verify identity or guarantee safety.
      </Notice>
      <h2>Made with care</h2>
      <p>
        <Link className="inline-link" to="/privacy">
          Privacy and Google sign-in
        </Link>
      </p>
      <p>
        Developer contact
        <br />
        <a className="inline-link" href="mailto:raazraz621@gmail.com">
          raazraz621@gmail.com
        </a>
      </p>
      <p className="small muted">
        The curated photographs illustrate fictional gatherings. They do not
        identify hosts or actual attendees. DM Sans and Fraunces are used under
        the SIL Open Font License.
      </p>
    </main>
  );
}

export function PrivacyPage() {
  return (
    <main className="container reading" tabIndex={-1}>
      <Back to="/about" />
      <Brand />
      <h1>Privacy at MerryCircle</h1>
      <p>
        MerryCircle uses account information to help you attend or host
        gatherings, manage bookings and deliver your in-app updates. Optional
        gift interests and private addresses are restricted to the people
        authorized to see them.
      </p>
      <h2>When you choose Google</h2>
      <p>
        Google sign-in shares an account identifier, email address and profile
        name with our backend. We store the identifier to recognize your
        account. We do not request Gmail, contacts, calendars or Google Drive
        access, and we do not receive your Google password.
      </p>
      <p>
        When enabled, Google’s sign-in script loads on user sign-in, signup and
        account-linking screens. Google handles its own sign-in experience.
        Existing password accounts require password confirmation before
        connecting Google.
      </p>
      <h2>Your MerryCircle session</h2>
      <p>
        We use a secure session cookie to keep you signed in for up to seven
        days. Google’s identity token is checked during sign-in and is not
        stored in browser local storage or used as your MerryCircle API session.
        Signing out ends the current MerryCircle session.
      </p>
      <h2>Storage and requests</h2>
      <p>
        Our custom backend runs on Render, the web apps on Vercel, account and
        event records in Supabase PostgreSQL, and uploaded covers in Cloudinary.
        Some public discovery results are cached in Redis. Private
        authentication responses and gift results are not placed in shared
        caches.
      </p>
      <p>
        Manage Google’s third-party access in your Google Account settings. That
        is separate from signing out of MerryCircle. For questions or
        account/data requests, contact{" "}
        <a className="inline-link" href="mailto:raazraz621@gmail.com">
          raazraz621@gmail.com
        </a>
        .
      </p>
    </main>
  );
}
type InboxItem = {
  id: string;
  kind: string;
  message: string;
  href: string;
  read: boolean;
  created_at: string;
};
export function InboxPage() {
  const query = useCursorPage<InboxItem>("/notifications", ["notifications"]);
  const client = useQueryClient();
  return (
    <main className="container narrow" tabIndex={-1}>
      <Back to="/discover" />
      <h1>A little update.</h1>
      <CursorControls navigation={query.navigation} />
      <p className="muted">Your bookings, gatherings, and surprises.</p>
      {query.isPending ? (
        <Loading />
      ) : query.error ? (
        <ErrorPanel error={query.error} retry={() => query.refetch()} />
      ) : query.data?.items.length ? (
        query.data.items.map((n) => (
          <Link
            className="data-row"
            key={n.id}
            to={n.href}
            onClick={() => {
              void api(`/notifications/${n.id}`, "PATCH", { read: true }).then(
                () => client.invalidateQueries({ queryKey: ["notifications"] }),
              );
            }}
          >
            <span className="icon-disc">
              <Bell size={20} />
            </span>
            <span className="grow">
              <strong>{n.message}</strong>
              <p>
                {date(n.created_at)}
                {!n.read ? " · New" : ""}
              </p>
            </span>
            <ChevronRight size={18} />
          </Link>
        ))
      ) : (
        <Empty title="All quiet for now">Updates will find you here.</Empty>
      )}
    </main>
  );
}
