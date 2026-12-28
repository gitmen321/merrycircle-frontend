import { ArrowRight, ShieldCheck, UsersRound } from "lucide-react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { ErrorPanel, Loading, Mark, Notice } from "../../packages/ui/src";
import { GoogleSignIn } from "./GoogleSignIn";
import { safeNext, useSession } from "./session";

export function UserAuthRedirect() {
  const [params] = useSearchParams();
  const next = params.get("next");
  return (
    <Navigate
      replace
      to={next ? `/login?next=${encodeURIComponent(safeNext(next))}` : "/login"}
    />
  );
}

export function UserAuthPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { session, pending, error, refresh } = useSession();
  return (
    <main className="user-auth" tabIndex={-1}>
      <div className="user-auth-layout">
        <aside className="user-auth-story" aria-label="Welcome to MerryCircle">
          <Mark className="user-auth-mark" />
          <p className="eyebrow">A little company. A new beginning.</p>
          <h2>
            Come solo.
            <br />
            <em>Find your circle.</em>
          </h2>
          <p>A shared table, an easy hello, and people you haven’t met yet.</p>
          <div className="user-auth-story-note">
            <UsersRound size={22} aria-hidden="true" />
            <span>One account to join a gathering or host your own.</span>
          </div>
        </aside>
        <section className="user-auth-card" aria-labelledby="user-auth-title">
          <div className="user-auth-intro">
            <Mark className="user-auth-mark" />
            <p className="eyebrow">Your circle starts here</p>
            <h1 id="user-auth-title">A warm welcome.</h1>
            <p className="muted">
              Sign in or join with your Google account. We’ll take care of the
              first step.
            </p>
          </div>
          {pending ? (
            <Loading message="Preparing your sign-in…" />
          ) : error ? (
            <ErrorPanel error={error} retry={() => void refresh()} />
          ) : session.user ? (
            <div className="user-auth-signed-in">
              <Notice>You’re signed in as {session.user.display_name}.</Notice>
              <Link
                className="button primary full"
                to={safeNext(params.get("next"))}
              >
                Continue <ArrowRight size={18} aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <GoogleSignIn
              googleOnly
              onSuccess={async () => {
                await queryClient.invalidateQueries({
                  predicate: (query) => query.queryKey[0] !== "session",
                });
                await refresh();
                navigate(safeNext(params.get("next")), { replace: true });
              }}
            />
          )}
          <p className="user-auth-assurance small muted">
            <ShieldCheck size={18} aria-hidden="true" />
            <span>
              Google handles your sign-in securely. MerryCircle never receives
              your Google password.
            </span>
          </p>
          <Link className="user-auth-browse inline-link" to="/discover">
            Just looking? Explore gatherings{" "}
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </section>
      </div>
    </main>
  );
}
