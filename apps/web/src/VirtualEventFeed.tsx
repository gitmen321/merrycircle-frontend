import { useCallback, useLayoutEffect, useRef, useState } from "react";
import {
  defaultRangeExtractor,
  useWindowVirtualizer,
  type VirtualItem,
} from "@tanstack/react-virtual";
import type { Event } from "../../../packages/api-client/src/client";
import { EventCard } from "../../../packages/ui/src";

// Measurements only; never persist event content to browser storage.
const measurements = new Map<
  string,
  { columns: number; rows: VirtualItem[] }
>();
export default function VirtualEventFeed({
  events,
  scope,
}: {
  events: Event[];
  scope: string;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState(() => ({
    columns: measurements.get(scope)?.columns || 1,
    top: 0,
  }));
  const [focused, setFocused] = useState<number | null>(null);
  useLayoutEffect(() => {
    const element = container.current!;
    const measure = () => {
      const columns =
        window.innerWidth >= 900
          ? 3
          : Math.max(1, Math.floor((element.clientWidth + 23) / 313));
      const top = Math.round(
        element.getBoundingClientRect().top + window.scrollY,
      );
      setLayout((previous) =>
        previous.columns === columns && previous.top === top
          ? previous
          : { columns, top },
      );
    };
    measure();
    let frame = 0;
    let width = element.clientWidth;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    const observer = new ResizeObserver(() => {
      if (width !== element.clientWidth) {
        width = element.clientWidth;
        schedule();
      }
    });
    observer.observe(element);
    window.addEventListener("resize", schedule);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", schedule);
    };
  }, []);
  const rangeExtractor = useCallback(
    (range: Parameters<typeof defaultRangeExtractor>[0]) => {
      const rows = defaultRangeExtractor(range);
      if (focused !== null) rows.push(Math.floor(focused / layout.columns));
      return [...new Set(rows)]
        .filter((index) => index < Math.ceil(events.length / layout.columns))
        .sort((a, b) => a - b);
    },
    [focused, layout.columns, events.length],
  );
  const saved = measurements.get(scope);
  const virtualizer = useWindowVirtualizer({
    count: Math.ceil(events.length / layout.columns),
    estimateSize: () => 480,
    overscan: 2,
    useAnimationFrameWithResizeObserver: true,
    gap: 23,
    scrollMargin: layout.top,
    initialOffset: () => window.scrollY,
    initialMeasurementsCache:
      saved?.columns === layout.columns ? saved.rows : undefined,
    getItemKey: (index) => events[index * layout.columns].id,
    rangeExtractor,
  });
  const previousColumns = useRef(layout.columns);
  useLayoutEffect(() => {
    if (previousColumns.current !== layout.columns) virtualizer.measure();
    previousColumns.current = layout.columns;
  }, [layout.columns, virtualizer]);
  useLayoutEffect(() => {
    if (!container.current) return;
    const top = Math.round(
      container.current.getBoundingClientRect().top + window.scrollY,
    );
    if (layout.top !== top) setLayout((previous) => ({ ...previous, top }));
  });
  useLayoutEffect(
    () => () => {
      measurements.delete(scope);
      measurements.set(scope, {
        columns: layout.columns,
        rows: virtualizer.takeSnapshot(),
      });
      if (measurements.size > 5)
        measurements.delete(measurements.keys().next().value!);
    },
    [scope, layout.columns, virtualizer],
  );
  return (
    <div
      ref={container}
      className="virtual-event-feed"
      role="list"
      aria-label="Gatherings"
      style={{ height: virtualizer.getTotalSize() }}
      onFocusCapture={(event) => {
        const item = (event.target as HTMLElement).closest<HTMLElement>(
          "[data-event-index]",
        );
        if (item) setFocused(Number(item.dataset.eventIndex));
      }}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          setFocused(null);
      }}
    >
      {virtualizer.getVirtualItems().map((row) => (
        <div
          key={row.key}
          data-index={row.index}
          ref={virtualizer.measureElement}
          className="virtual-event-row"
          role="presentation"
          style={{
            gridTemplateColumns: `repeat(${layout.columns}, minmax(0, 1fr))`,
            transform: `translateY(${row.start - layout.top}px)`,
          }}
        >
          {events
            .slice(row.index * layout.columns, (row.index + 1) * layout.columns)
            .map((event, column) => {
              const index = row.index * layout.columns + column;
              return (
                <div
                  role="listitem"
                  aria-posinset={index + 1}
                  aria-setsize={-1}
                  data-event-index={index}
                  key={event.id}
                >
                  <EventCard event={event} priority={index === 0} />
                </div>
              );
            })}
        </div>
      ))}
    </div>
  );
}
