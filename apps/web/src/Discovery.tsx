import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { MapPin, RefreshCw, SlidersHorizontal } from "lucide-react";
import type { Theme } from "../../../packages/api-client/src/client";
import {
  Button,
  Dialog,
  Empty,
  ErrorPanel,
  Field,
  Loading,
} from "../../../packages/ui/src";
import { PullToRefresh } from "./PullToRefresh";
import { useDiscovery } from "./useDiscovery";
import { DiscoveryFeed, DiscoverySkeleton } from "./DiscoveryFeed";

export function Discovery() {
  const [params, setParams] = useSearchParams();
  const [filter, setFilter] = useState(false);
  const query = useDiscovery();
  const refresh = query.refresh;
  const city = params.get("city") || "";
  const [draftCity, setDraftCity] = useState(city),
    [draftPrice, setDraftPrice] = useState(params.get("price") || ""),
    [draftCategory, setDraftCategory] = useState(params.get("category") || ""),
    [draftGift, setDraftGift] = useState(params.get("gift") === "true"),
    [from, setFrom] = useState("");
  const theme = params.get("theme") || "";
  const filterKey = params.toString();
  useEffect(() => {
    const applied = new URLSearchParams(filterKey);
    setDraftCity(applied.get("city") || "");
    setDraftPrice(applied.get("price") || "");
    setDraftCategory(applied.get("category") || "");
    setDraftGift(applied.get("gift") === "true");
    const date = new Date(applied.get("date_from") || "");
    setFrom(
      Number.isNaN(date.getTime())
        ? ""
        : new Date(date.getTime() - date.getTimezoneOffset() * 60000)
            .toISOString()
            .slice(0, 10),
    );
  }, [filterKey]);
  function chooseTheme(t: Theme) {
    const next = new URLSearchParams(params);
    next.get("theme") === t ? next.delete("theme") : next.set("theme", t);
    next.delete("page");
    next.delete("cursor");
    setParams(next);
  }
  return (
    <PullToRefresh
      refresh={refresh}
      busy={query.isPending || query.isFetching || query.refreshing}
    >
      <main className="container discovery-page" tabIndex={-1}>
        <div className="welcome-greeting">
          <MapPin size={16} />
          {city || "Choose your city. Find your people."}
        </div>
        <div className="row">
          <div>
            <div className="eyebrow">A place to begin</div>
            <h1>
              There’s a seat
              <br />
              <em>with your name on it.</em>
            </h1>
          </div>
          <button
            className="icon-button"
            aria-label="Filter gatherings"
            onClick={() => setFilter(true)}
          >
            <SlidersHorizontal size={21} />
          </button>
        </div>
        <div className="filter-bar">
          {(["christmas", "new_year", "coffee"] as Theme[]).map((t) => (
            <button
              key={t}
              className={`chip ${theme === t ? "selected" : ""}`}
              onClick={() => chooseTheme(t)}
            >
              {t === "new_year"
                ? "New Year"
                : t === "christmas"
                  ? "Christmas"
                  : "Coffee"}
            </button>
          ))}
          <button className="chip" onClick={() => setFilter(true)}>
            All filters
          </button>
        </div>
        <div className="row section-heading">
          <h2>{city ? `Around ${city}` : "Find your next gathering"}</h2>
          <button
            type="button"
            className="icon-button refresh-button"
            aria-label="Refresh gatherings"
            aria-busy={query.isPending || query.isFetching || query.refreshing}
            disabled={query.isPending || query.isFetching || query.refreshing}
            onClick={() => void refresh()}
          >
            <RefreshCw size={20} />
          </button>
        </div>
        {query.data && (
          <p className="small muted results-count">
            {query.events.length}{" "}
            {query.events.length === 1 ? "gathering shown" : "gatherings shown"}{" "}
            · Pull down to refresh, or use the refresh button.
          </p>
        )}
        {(query.refreshing ||
          (query.isFetching &&
            !query.isPending &&
            !query.isFetchingNextPage)) && (
          <Loading message="Refreshing your circle…" compact />
        )}
        {query.isPending ? (
          <DiscoverySkeleton />
        ) : query.error && !query.data ? (
          <ErrorPanel error={query.error} retry={() => query.refetch()} />
        ) : query.events.length ? (
          <>
            <DiscoveryFeed
              events={query.events}
              scope={query.scope}
              hasMore={Boolean(query.hasNextPage)}
              busy={query.isPending || query.isFetching || query.refreshing}
              failed={query.isError}
              loadMore={() => {
                if (!query.isFetching && !query.refreshing)
                  void query.fetchNextPage();
              }}
            />
          </>
        ) : (
          <Empty title="Nothing nearby yet.">
            Try another city or date. A new circle might be just around the
            corner.
            <p>
              <Button variant="secondary" onClick={() => setFilter(true)}>
                Change filters
              </Button>
            </p>
          </Empty>
        )}
        {query.refreshError != null && (
          <ErrorPanel error={query.refreshError} retry={() => void refresh()} />
        )}
        {query.error && query.data && (
          <ErrorPanel
            error={query.error}
            retry={() => {
              if (query.isFetchNextPageError) void query.fetchNextPage();
              else void query.refetch();
            }}
          />
        )}
        {query.isFetchingNextPage && (
          <Loading message="Finding more gatherings..." compact />
        )}
        <div className="feed-controls">
          <p
            className="small muted"
            role="status"
            aria-live="polite"
            aria-atomic="true"
          >
            {query.events.length > 0
              ? `${query.events.length} gatherings loaded.${query.hasNextPage ? "" : " You're all caught up."}`
              : ""}
          </p>
          {query.hasNextPage && (
            <Button
              variant="secondary"
              disabled={query.isPending || query.isFetching || query.refreshing}
              onClick={() => void query.fetchNextPage()}
            >
              Load more gatherings
            </Button>
          )}
          {(query.initialCursor || query.isFetchNextPageError) && (
            <Button variant="quiet" onClick={query.first}>
              First results
            </Button>
          )}
        </div>
        <p className="footer-note">
          Curated covers are fictional illustrations; hosts may upload their own
          photos. Prices and checkout are simulated during this pilot.
        </p>
        {filter && (
          <Dialog title="Find a gathering" onClose={() => setFilter(false)}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const n = new URLSearchParams(params);
                for (const [k, v] of Object.entries({
                  city: draftCity,
                  price: draftPrice,
                  category: draftCategory,
                  gift: draftGift ? "true" : "",
                  date_from: from
                    ? new Date(`${from}T00:00:00`).toISOString()
                    : "",
                })) {
                  v ? n.set(k, v) : n.delete(k);
                }
                n.delete("page");
                n.delete("cursor");
                setParams(n);
                setFilter(false);
              }}
            >
              <Field label="City">
                <input
                  value={draftCity}
                  placeholder="Type a city"
                  onChange={(e) => setDraftCity(e.target.value)}
                />
              </Field>
              <Field label="From date">
                <input
                  type="date"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                />
              </Field>
              <Field label="Category">
                <select
                  value={draftCategory}
                  onChange={(e) => setDraftCategory(e.target.value)}
                >
                  <option value="">All gatherings</option>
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
                    <option key={c} value={c}>
                      {c.replace("_", " ")}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Price">
                <select
                  value={draftPrice}
                  onChange={(e) => setDraftPrice(e.target.value)}
                >
                  <option value="">Free or demo paid</option>
                  <option value="free">Free</option>
                  <option value="paid">Demo paid</option>
                </select>
              </Field>
              <label>
                <input
                  type="checkbox"
                  checked={draftGift}
                  onChange={(e) => setDraftGift(e.target.checked)}
                />
                Gift exchange available
              </label>
              <Button className="full" style={{ marginTop: 25 }}>
                Show gatherings
              </Button>
            </form>
          </Dialog>
        )}
      </main>
    </PullToRefresh>
  );
}
