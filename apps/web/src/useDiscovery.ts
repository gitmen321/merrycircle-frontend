import { useEffect, useRef, useState } from "react";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import {
  api,
  type CursorPage,
  type Event,
} from "../../../packages/api-client/src/client";
import { useSession } from "../../shared/session";

export function useDiscovery() {
  const [params, setParams] = useSearchParams();
  const { session, pending } = useSession();
  const client = useQueryClient();
  const [refreshState, setRefreshState] = useState<{
    scope: string;
    busy: boolean;
    error: unknown;
  }>({ scope: "", busy: false, error: null });
  const refreshController = useRef<AbortController | null>(null);
  const request = new URLSearchParams(params);
  const initialCursor = request.get("cursor") || "";
  request.delete("page");
  request.delete("cursor");
  request.set("pagination", "cursor");
  request.sort();
  const scope = request.toString();
  const queryKey = [
    "discovery",
    session.user?.id || "anonymous",
    scope,
    initialCursor,
  ] as const;
  const activeScope = useRef("");
  const identity = JSON.stringify(queryKey);
  activeScope.current = identity;
  useEffect(
    () => () => {
      refreshController.current?.abort();
      refreshController.current = null;
    },
    [identity],
  );
  const refreshing = refreshState.scope === identity && refreshState.busy;
  const refreshError =
    refreshState.scope === identity ? refreshState.error : null;
  function load(cursor: string, signal: AbortSignal) {
    const search = new URLSearchParams(scope);
    if (cursor) search.set("cursor", cursor);
    return api<CursorPage<Event>>(
      `/events?${search}`,
      "GET",
      undefined,
      undefined,
      signal,
    );
  }
  const query = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam, signal }) => load(pageParam, signal),
    initialPageParam: initialCursor,
    getNextPageParam: (last, _pages, _cursor, cursors) =>
      last.has_more && last.next_cursor && !cursors.includes(last.next_cursor)
        ? last.next_cursor
        : undefined,
    enabled: !pending,
    staleTime: 60_000,
    gcTime: 5 * 60_000,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  });
  const seen = new Set<string>();
  const events = (query.data?.pages.flatMap((page) => page.items) || []).filter(
    (event) => {
      if (seen.has(event.id)) return false;
      seen.add(event.id);
      return true;
    },
  );
  async function refresh() {
    if (refreshController.current || query.isPending || query.isFetching)
      return;
    if (initialCursor) {
      const first = new URLSearchParams(params);
      first.delete("cursor");
      first.delete("page");
      setParams(first, { replace: true });
      return;
    }
    const abort = new AbortController();
    refreshController.current = abort;
    setRefreshState({ scope: identity, busy: true, error: null });
    try {
      await client.cancelQueries({ queryKey, exact: true });
      const first = await load("", abort.signal);
      if (activeScope.current === identity) {
        // Preserve the old chain on failure; replace it only after a successful refresh.
        client.setQueryData(queryKey, { pages: [first], pageParams: [""] });
      }
    } catch (error) {
      if (activeScope.current === identity && !abort.signal.aborted)
        setRefreshState({ scope: identity, busy: false, error });
    } finally {
      if (refreshController.current === abort) {
        refreshController.current = null;
        setRefreshState((previous) => ({ ...previous, busy: false }));
      }
    }
  }
  function first() {
    if (!initialCursor) {
      void refresh();
      return;
    }
    const next = new URLSearchParams(params);
    next.delete("cursor");
    next.delete("page");
    setParams(next, { replace: true });
  }
  return {
    ...query,
    events,
    refreshing,
    refreshError,
    refresh,
    first,
    initialCursor,
    scope: identity,
  };
}
