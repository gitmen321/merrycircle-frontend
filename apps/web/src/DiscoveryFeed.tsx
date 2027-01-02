import { lazy, Suspense, useEffect, useRef } from "react";
import type { Event } from "../../../packages/api-client/src/client";
import { EventCard, Loading } from "../../../packages/ui/src";
const loadVirtualFeed = () => import("./VirtualEventFeed");
const VirtualEventFeed = lazy(loadVirtualFeed);

export function DiscoverySkeleton() {
  return (
    <>
      <Loading message="Finding a seat for you..." />
      <div className="event-grid discovery-skeleton" aria-hidden="true">
        {[0, 1, 2].map((key) => (
          <div key={key} className="discovery-skeleton-card">
            <div className="skeleton discovery-skeleton-image" />
            <div className="skeleton wide" />
            <div className="skeleton" />
          </div>
        ))}
      </div>
    </>
  );
}
export function DiscoveryFeed({
  events,
  scope,
  hasMore,
  busy,
  failed,
  loadMore,
}: {
  events: Event[];
  scope: string;
  hasMore: boolean;
  busy: boolean;
  failed: boolean;
  loadMore: () => void;
}) {
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (events.length >= 20 && hasMore) void loadVirtualFeed().catch(() => {});
  }, [events.length, hasMore]);
  const load = useRef(loadMore);
  load.current = loadMore;
  useEffect(() => {
    if (
      !hasMore ||
      busy ||
      failed ||
      !sentinel.current ||
      !window.IntersectionObserver
    )
      return;
    let active = true;
    let frame = 0;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
          // An entry queued before appending/virtualizing can describe the old layout.
          const bounds = sentinel.current?.getBoundingClientRect();
          if (
            active &&
            bounds &&
            bounds.top <= window.innerHeight + 240 &&
            bounds.bottom >= 0
          ) {
            observer.disconnect();
            load.current();
          }
        });
      },
      { rootMargin: "0px 0px 240px 0px" },
    );
    observer.observe(sentinel.current);
    return () => {
      active = false;
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [hasMore, busy, failed, events.length]);
  const regular = (
    <div className="event-grid" role="list" aria-label="Gatherings">
      {events.map((event, index) => (
        <div role="listitem" key={event.id}>
          <EventCard event={event} priority={index === 0} />
        </div>
      ))}
    </div>
  );
  return (
    <>
      {events.length >= 40 ? (
        <Suspense fallback={regular}>
          <VirtualEventFeed key={scope} events={events} scope={scope} />
        </Suspense>
      ) : (
        regular
      )}
      <div ref={sentinel} className="feed-sentinel" aria-hidden="true" />
    </>
  );
}
