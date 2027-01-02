import {
  createContext,
  useContext,
  useEffect,
  useRef,
  type ReactNode,
} from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Navigate, useLocation } from "react-router-dom";
import {
  api,
  ApiError,
  getSession,
  type Session,
} from "../../packages/api-client/src/client";
import { ErrorPanel, Loading } from "../../packages/ui/src";

const SessionContext = createContext<{
  session: Session;
  refresh: () => Promise<unknown>;
  pending: boolean;
  error: unknown;
}>({
  session: { user: null, csrf_token: "", pending_invitation: false },
  refresh: async () => {},
  pending: true,
  error: null,
});
export function SessionProvider({ children }: { children: ReactNode }) {
  const query = useQuery({
    queryKey: ["session"],
    queryFn: getSession,
    staleTime: 60_000,
    retry: false,
  });
  return (
    <SessionContext.Provider
      value={{
        session: query.data || {
          user: null,
          csrf_token: "",
          pending_invitation: false,
        },
        refresh: query.refetch,
        pending: query.isPending,
        error: query.error,
      }}
    >
      {children}
    </SessionContext.Provider>
  );
}
export const useSession = () => useContext(SessionContext);
export function Protected({
  children,
  admin = false,
}: {
  children: ReactNode;
  admin?: boolean;
}) {
  const { session, pending, error, refresh } = useSession();
  const location = useLocation();
  if (pending)
    return (
      <div className="container narrow">
        <Loading message="Checking your sign-in…" />
      </div>
    );
  if (error)
    return (
      <div className="container narrow">
        <ErrorPanel
          error={error}
          retry={() => {
            void refresh();
          }}
        />
      </div>
    );
  if (!session.user)
    return (
      <Navigate
        replace
        to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`}
      />
    );
  if (admin && !session.user.is_admin)
    return (
      <ErrorPanel error={new Error("Administrator access is required.")} />
    );
  if (!admin && session.user.is_admin)
    return (
      <ErrorPanel
        error={new Error("Please sign in with your guest or host account.")}
      />
    );
  return <>{children}</>;
}
export function useAction<T = unknown>(
  path: string,
  method = "POST",
  onSuccess?: (value: T) => void | Promise<void>,
) {
  const queryClient = useQueryClient();
  const keys = useRef(new Map<string, string>());
  return useMutation<T, ApiError, unknown>({
    mutationFn: async (data) => {
      const fingerprint = JSON.stringify([path, method, data]);
      let key = keys.current.get(fingerprint);
      if (!key) {
        key = crypto.randomUUID();
        keys.current.set(fingerprint, key);
      }
      return api<T>(path, method, data, key);
    },
    onSuccess: async (result, data) => {
      keys.current.delete(JSON.stringify([path, method, data]));
      void queryClient.invalidateQueries({
        predicate: (q) => q.queryKey[0] !== "session",
      });
      await onSuccess?.(result);
    },
    retry: false,
  });
}
export function NavigationEffects() {
  const location = useLocation();
  const positions = useRef(new Map<string, number>());
  const navigationKey = `${location.pathname}:${
    location.pathname === "/discover"
      ? location.search
      : new URLSearchParams(location.search).get("cursor") || ""
  }`;
  const previousKey = useRef(navigationKey);
  useEffect(() => {
    const key = location.key;
    const navigated = previousKey.current !== navigationKey;
    previousKey.current = navigationKey;
    const y = positions.current.get(location.key) ?? 0;
    const frame = requestAnimationFrame(() => {
      if (navigated) window.scrollTo(0, y);
      if (navigated) {
        const main = document.querySelector("main");
        if (main) {
          main.tabIndex = -1;
          main.focus({ preventScroll: true });
        }
      }
    });
    return () => {
      cancelAnimationFrame(frame);
      positions.current.set(key, window.scrollY);
    };
  }, [location.key, navigationKey]);
  return null;
}
export const safeNext = (value: string | null, fallback = "/discover") =>
  value &&
  value.startsWith("/") &&
  !value.startsWith("//") &&
  !value.includes("\\")
    ? value
    : fallback;
