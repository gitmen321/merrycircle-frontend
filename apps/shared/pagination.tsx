import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useLocation, useSearchParams } from "react-router-dom";
import { api, type CursorPage } from "../../packages/api-client/src/client";
import { Button } from "../../packages/ui/src";

export function useCursorPage<T>(
  path: string,
  key: readonly unknown[],
  enabled = true,
) {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const request = new URLSearchParams(params);
  request.delete("page");
  request.set("pagination", "cursor");
  const cursor = request.get("cursor") || "";
  const scopeParams = new URLSearchParams(request);
  scopeParams.delete("cursor");
  const scope = `${path}?${scopeParams}`;
  const saved = location.state?.cursorNavigation;
  const history: string[] =
    cursor && saved?.scope === scope ? saved.history : [];
  const query = useQuery({
    queryKey: [...key, request.toString()],
    queryFn: ({ signal }) =>
      api<CursorPage<T>>(
        `${path}?${request}`,
        "GET",
        undefined,
        undefined,
        signal,
      ),
    enabled,
    placeholderData: keepPreviousData,
  });
  function navigate(value: string, stack: string[]) {
    const next = new URLSearchParams(params);
    next.delete("page");
    value ? next.set("cursor", value) : next.delete("cursor");
    setParams(next, {
      state: { ...location.state, cursorNavigation: { scope, history: stack } },
    });
  }
  return {
    ...query,
    navigation: {
      visible: Boolean(cursor || query.data?.has_more),
      busy: query.isFetching || query.isPlaceholderData,
      hasPrevious: Boolean(cursor),
      hasNext: Boolean(query.data?.has_more && query.data?.next_cursor),
      count: query.data?.items.length || 0,
      first: () => navigate("", []),
      previous: () => navigate(history.at(-1) || "", history.slice(0, -1)),
      next: () => {
        if (query.data?.next_cursor && !query.isFetching)
          navigate(query.data.next_cursor, [...history, cursor]);
      },
    },
  };
}

export function CursorControls({
  navigation: n,
}: {
  navigation: ReturnType<typeof useCursorPage>["navigation"];
}) {
  if (!n.visible) return null;
  return (
    <nav className="pagination" aria-label="Results pages">
      <Button
        variant="quiet"
        disabled={n.busy || !n.hasPrevious}
        onClick={n.previous}
      >
        Previous
      </Button>
      <small role="status">{n.count} shown</small>
      <Button variant="quiet" disabled={n.busy || !n.hasNext} onClick={n.next}>
        Next
      </Button>
      {n.hasPrevious && (
        <Button variant="quiet" disabled={n.busy} onClick={n.first}>
          First results
        </Button>
      )}
    </nav>
  );
}
