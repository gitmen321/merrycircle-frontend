import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import {
  api,
  ApiError,
  type Session,
} from "../../packages/api-client/src/client";
import type { components } from "../../packages/api-client/src/schema";
import {
  Button,
  ErrorPanel,
  Field,
  Loading,
  Notice,
} from "../../packages/ui/src";
import { safeNext, useSession } from "./session";

type Config = components["schemas"]["GoogleConfig"];
type Challenge = components["schemas"]["GoogleChallenge"];
type Identity = {
  initialize: (options: {
    client_id: string;
    nonce: string;
    auto_select: boolean;
    callback: (response: { credential: string }) => void;
  }) => void;
  renderButton: (
    parent: HTMLElement,
    options: {
      type: string;
      theme: string;
      size: string;
      text: string;
      width: number;
    },
  ) => void;
};
type GoogleWindow = Window & { google?: { accounts?: { id?: Identity } } };
let scriptPromise: Promise<Identity> | undefined;
let challengeQueue: Promise<unknown> = Promise.resolve();

function issueChallenge(purpose: "login" | "link") {
  // Serialize abandoned/restarted renders too: an older request must not
  // overwrite the nonce belonging to the currently displayed Google button.
  const next = challengeQueue.then(() =>
    api<Challenge>("/auth/google/challenge", "POST", { purpose }),
  );
  challengeQueue = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

function loadGoogle(): Promise<Identity> {
  const existing = (window as GoogleWindow).google?.accounts?.id;
  if (existing) return Promise.resolve(existing);
  if (!scriptPromise) {
    scriptPromise = new Promise<Identity>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      let settled = false;
      const fail = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        script.remove();
        reject(
          new Error("Google could not load. Retry, or use email and password."),
        );
      };
      const timer = window.setTimeout(fail, 15_000);
      script.onload = () => {
        const identity = (window as GoogleWindow).google?.accounts?.id;
        if (!identity) return fail();
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(identity);
      };
      script.onerror = fail;
      document.head.appendChild(script);
    }).catch((error) => {
      scriptPromise = undefined;
      throw error;
    });
  }
  return scriptPromise;
}

export function useGoogleConfig() {
  return useQuery<Config>({
    queryKey: ["google-config"],
    queryFn: () => api<Config>("/auth/google/config"),
    staleTime: 60_000,
    retry: false,
  });
}

export function GoogleSignIn({
  purpose = "login",
  signup = false,
  adult = false,
  displayName,
  password,
  onSuccess,
}: {
  purpose?: "login" | "link";
  signup?: boolean;
  adult?: boolean;
  displayName?: string;
  password?: string;
  onSuccess: (value: Session) => Promise<void>;
}) {
  const [params] = useSearchParams();
  const config = useGoogleConfig();
  const container = useRef<HTMLDivElement>(null);
  const latest = useRef({ adult, displayName, password, onSuccess });
  latest.current = { adult, displayName, password, onSuccess };
  const [attempt, setAttempt] = useState(0),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [expired, setExpired] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const ready = (!signup || adult) && (purpose !== "link" || Boolean(password));
  const processing = useRef(false);
  useEffect(() => {
    if (!config.data?.enabled || !config.data.client_id || !ready) return;
    let cancelled = false;
    let timer: number | undefined;
    setLoading(true);
    setExpired(false);
    setError(null);
    const target = container.current;
    if (!target) return;
    target.replaceChildren();
    void (async () => {
      try {
        const identity = await loadGoogle();
        if (cancelled) return;
        const challenge = await issueChallenge(purpose);
        if (cancelled) return;
        timer = window.setTimeout(() => {
          if (!processing.current) setExpired(true);
        }, challenge.expires_in_seconds * 1000);
        identity.initialize({
          client_id: config.data!.client_id!,
          nonce: challenge.nonce,
          auto_select: false,
          callback: ({ credential }) => {
            if (cancelled || processing.current) return;
            processing.current = true;
            setBusy(true);
            setError(null);
            // The credential stays in this callback only, never in a query cache,
            // URL, storage, error message or persisted mutation variables.
            void (async () => {
              try {
                const body =
                  purpose === "link"
                    ? { credential, password: latest.current.password }
                    : {
                        credential,
                        adult_attested: latest.current.adult,
                        display_name: latest.current.displayName || undefined,
                      };
                const result = await api<Session>(
                  `/auth/google/${purpose}`,
                  "POST",
                  body,
                );
                if (!cancelled) await latest.current.onSuccess(result);
              } catch (failure) {
                if (!cancelled) {
                  setError(failure);
                  setExpired(true);
                }
              } finally {
                processing.current = false;
                if (!cancelled) setBusy(false);
              }
            })();
          },
        });
        identity.renderButton(target, {
          type: "standard",
          theme: "outline",
          size: "large",
          text: "continue_with",
          width: Math.min(360, Math.max(200, Math.floor(target.clientWidth))),
        });
        setLoading(false);
      } catch (failure) {
        if (!cancelled) {
          setError(failure);
          setLoading(false);
          setExpired(true);
        }
      }
    })();
    return () => {
      cancelled = true;
      clearTimeout(timer);
      target.replaceChildren();
    };
  }, [config.data?.enabled, config.data?.client_id, ready, purpose, attempt]);

  if (!config.data?.enabled) return null;
  return (
    <section
      aria-label={purpose === "link" ? "Connect Google" : "Google sign-in"}
      style={{ marginBlock: 20 }}
    >
      {signup && !adult ? (
        <p className="small muted">
          Confirm you are 18 or older to continue with Google.
        </p>
      ) : purpose === "link" && !ready ? (
        <p className="small muted">
          Enter your current password to connect Google.
        </p>
      ) : (
        <>
          {loading && <Loading message="Preparing Google sign-in…" />}
          {busy && (
            <Loading
              message={
                purpose === "link"
                  ? "Connecting your Google account…"
                  : "Signing you in securely…"
              }
            />
          )}
          <div
            ref={container}
            hidden={expired || busy}
            style={{ minHeight: loading ? 0 : 44 }}
          />
          {expired && !busy && (
            <Button
              type="button"
              variant="quiet"
              onClick={() => setAttempt((value) => value + 1)}
            >
              Refresh Google sign-in
            </Button>
          )}
        </>
      )}
      {Boolean(error) && <ErrorPanel error={error} />}
      {error instanceof ApiError && error.code === "GOOGLE_SIGNUP_REQUIRED" && (
        <Link
          className="inline-link"
          to={`/signup?next=${encodeURIComponent(safeNext(params.get("next"), "/discover"))}`}
        >
          Create your account
        </Link>
      )}
      {error instanceof ApiError && error.code === "GOOGLE_LINK_REQUIRED" && (
        <Link className="inline-link" to="/login?next=%2Fprofile">
          Sign in with your password, then connect Google in your profile
        </Link>
      )}
      <p className="small muted">
        <Link className="inline-link" to="/privacy">
          Privacy and Google sign-in
        </Link>
      </p>
    </section>
  );
}

export function GoogleAccountLink() {
  const config = useGoogleConfig();
  const { refresh } = useSession();
  const [password, setPassword] = useState("");
  const status = useQuery({
    queryKey: ["google-status"],
    queryFn: () =>
      api<{ linked: boolean; has_password: boolean }>("/auth/google/status"),
    enabled: Boolean(config.data?.enabled),
    retry: false,
  });
  if (!config.data?.enabled) return null;
  return (
    <section style={{ marginBlock: 24 }} aria-label="Google account connection">
      <h2>Google sign-in</h2>
      {status.isPending ? (
        <Loading message="Checking your Google connection…" />
      ) : status.error ? (
        <ErrorPanel error={status.error} retry={() => void status.refetch()} />
      ) : status.data?.linked ? (
        <Notice tone="success">
          Google is connected. You can use it next time you sign in.
        </Notice>
      ) : status.data?.has_password ? (
        <>
          <p className="small">
            Connect the Google account with the same email. Your current
            password confirms this change.
          </p>
          <Field label="Current password to connect Google">
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              maxLength={128}
              onChange={(event) => setPassword(event.target.value)}
            />
          </Field>
          <GoogleSignIn
            purpose="link"
            password={password}
            onSuccess={async () => {
              setPassword("");
              await refresh();
              await status.refetch();
            }}
          />
        </>
      ) : null}
    </section>
  );
}
