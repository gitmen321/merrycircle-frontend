import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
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
import { useSession } from "./session";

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
          new Error(
            "Google could not load. Check your connection and try again.",
          ),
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
  googleOnly = false,
}: {
  purpose?: "login" | "link";
  signup?: boolean;
  adult?: boolean;
  displayName?: string;
  password?: string;
  onSuccess: (value: Session) => Promise<void>;
  googleOnly?: boolean;
}) {
  const config = useGoogleConfig();
  const container = useRef<HTMLDivElement>(null);
  const signupHeading = useRef<HTMLHeadingElement>(null);
  // A short-lived continuation keeps the Google proof in memory only. It is
  // cleared on expiry, retry, failure, successful login and unmount.
  const completeSignup = useRef<(() => Promise<void>) | null>(null);
  const [needsSignup, setNeedsSignup] = useState(false);
  const [signupAdult, setSignupAdult] = useState(false);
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
    if (needsSignup) signupHeading.current?.focus();
  }, [needsSignup]);
  useEffect(() => {
    if (!config.data?.enabled || !config.data.client_id || !ready) return;
    let cancelled = false;
    let timer: number | undefined;
    let resizeObserver: ResizeObserver | undefined;
    setLoading(true);
    setExpired(false);
    setError(null);
    setNeedsSignup(false);
    setSignupAdult(false);
    completeSignup.current = null;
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
          completeSignup.current = null;
          if (!processing.current) {
            setNeedsSignup(false);
            setExpired(true);
          }
        }, challenge.expires_in_seconds * 1000);
        const submitCredential = async (
          credential: string,
          attested: boolean,
        ) => {
          if (cancelled || processing.current) return;
          processing.current = true;
          setBusy(true);
          setError(null);
          try {
            const body =
              purpose === "link"
                ? { credential, password: latest.current.password }
                : {
                    credential,
                    adult_attested: attested,
                    display_name: latest.current.displayName || undefined,
                  };
            const result = await api<Session>(
              `/auth/google/${purpose}`,
              "POST",
              body,
            );
            completeSignup.current = null;
            if (!cancelled) await latest.current.onSuccess(result);
          } catch (failure) {
            if (!cancelled) {
              if (
                purpose === "login" &&
                !attested &&
                failure instanceof ApiError &&
                failure.code === "GOOGLE_SIGNUP_REQUIRED"
              ) {
                completeSignup.current = () =>
                  submitCredential(credential, true);
                setNeedsSignup(true);
              } else {
                completeSignup.current = null;
                setNeedsSignup(false);
                setError(failure);
                setExpired(true);
              }
            }
          } finally {
            processing.current = false;
            if (!cancelled) setBusy(false);
          }
        };
        identity.initialize({
          client_id: config.data!.client_id!,
          nonce: challenge.nonce,
          auto_select: false,
          callback: ({ credential }) => {
            // Never place this proof in a query cache, URL, browser storage,
            // error message or persisted mutation variables.
            void submitCredential(credential, latest.current.adult);
          },
        });
        let lastWidth = 0;
        const renderButton = () => {
          if (cancelled || target.hidden) return;
          const width = Math.min(
            360,
            Math.max(200, Math.floor(target.clientWidth)),
          );
          if (width === lastWidth) return;
          lastWidth = width;
          target.replaceChildren();
          identity.renderButton(target, {
            type: "standard",
            theme: "outline",
            size: "large",
            text: "continue_with",
            width,
          });
        };
        renderButton();
        resizeObserver = new ResizeObserver(renderButton);
        resizeObserver.observe(target);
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
      completeSignup.current = null;
      resizeObserver?.disconnect();
      clearTimeout(timer);
      target.replaceChildren();
    };
  }, [config.data?.enabled, config.data?.client_id, ready, purpose, attempt]);

  if (googleOnly && config.isPending)
    return <Loading message="Preparing Google sign-in…" />;
  if (googleOnly && config.error)
    return (
      <ErrorPanel error={config.error} retry={() => void config.refetch()} />
    );
  if (!config.data?.enabled)
    return googleOnly ? (
      <div className="google-sign-in">
        <Notice>
          Google sign-in is temporarily unavailable. Please try again shortly.
        </Notice>
        <Button
          type="button"
          variant="quiet"
          onClick={() => void config.refetch()}
        >
          Try again
        </Button>
      </div>
    ) : null;
  const linkRequired =
    error instanceof ApiError && error.code === "GOOGLE_LINK_REQUIRED";
  const visibleError =
    googleOnly &&
    error instanceof ApiError &&
    ["GOOGLE_UNAVAILABLE", "GOOGLE_BUSY"].includes(error.code)
      ? new Error(
          "Google sign-in is temporarily unavailable. Please try again shortly.",
        )
      : error;
  return (
    <section
      aria-label={purpose === "link" ? "Connect Google" : "Google sign-in"}
      className="google-sign-in"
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
            className="google-button-container"
            hidden={expired || busy || needsSignup}
            style={{ minHeight: loading ? 0 : 44 }}
          />
          {needsSignup && (
            <div className="google-onboarding">
              <h2 ref={signupHeading} tabIndex={-1}>
                One last step
              </h2>
              <p>
                Google confirmed your account. Confirm you are 18 or older to
                join MerryCircle. No password is needed.
              </p>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={signupAdult}
                  disabled={busy}
                  onChange={(event) => setSignupAdult(event.target.checked)}
                />
                I confirm I am 18 or older.
              </label>
              <div className="google-onboarding-actions">
                <Button
                  type="button"
                  disabled={!signupAdult || busy}
                  onClick={() => {
                    if (signupAdult) void completeSignup.current?.();
                  }}
                >
                  {busy
                    ? "Creating your account…"
                    : "Create account and continue"}
                </Button>
                <Button
                  type="button"
                  variant="quiet"
                  disabled={busy}
                  onClick={() => setAttempt((value) => value + 1)}
                >
                  Use a different Google account
                </Button>
              </div>
            </div>
          )}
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
      {Boolean(error) && !(googleOnly && linkRequired) && (
        <ErrorPanel error={visibleError} />
      )}
      {googleOnly && linkRequired ? (
        <Notice>
          This account was created with a password and isn’t connected to Google
          yet. If you’re still signed in on another device, connect Google from
          Profile. Otherwise,{" "}
          <a className="inline-link" href="mailto:raazraz621@gmail.com">
            contact us for help
          </a>
          .
        </Notice>
      ) : (
        linkRequired && (
          <Link className="inline-link" to="/login?next=%2Fprofile">
            Sign in with your password, then connect Google in your profile
          </Link>
        )
      )}
      <p className="small muted google-privacy">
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
