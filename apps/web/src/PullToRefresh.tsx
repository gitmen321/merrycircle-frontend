import { useEffect, useRef, useState, type ReactNode } from "react";
import { RefreshCw } from "lucide-react";

export function PullToRefresh({
  children,
  refresh,
  busy,
}: {
  children: ReactNode;
  refresh: () => Promise<unknown>;
  busy: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const action = useRef({ refresh, busy });
  action.current = { refresh, busy };
  const [distance, setDistance] = useState(0);
  useEffect(() => {
    const element = ref.current!;
    let start: { x: number; y: number } | null = null;
    let pulled = 0;
    const reset = () => {
      start = null;
      pulled = 0;
      setDistance(0);
    };
    const begin = (e: TouchEvent) => {
      if (
        window.scrollY > 0 ||
        action.current.busy ||
        e.touches.length !== 1 ||
        (e.target as HTMLElement).closest(
          "input, textarea, select, button, dialog",
        )
      )
        return;
      start = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    };
    const move = (e: TouchEvent) => {
      if (!start) return;
      if (e.touches.length !== 1 || window.scrollY > 0) return reset();
      const dy = e.touches[0].clientY - start.y;
      const dx = Math.abs(e.touches[0].clientX - start.x);
      if (dy <= 0 || dx > dy) return reset();
      if (e.cancelable) e.preventDefault();
      pulled = Math.min(88, dy * 0.5);
      setDistance(pulled);
    };
    const end = () => {
      const shouldRefresh = pulled >= 64 && !action.current.busy;
      reset();
      if (shouldRefresh) void action.current.refresh();
    };
    element.addEventListener("touchstart", begin, { passive: true });
    element.addEventListener("touchmove", move, { passive: false });
    element.addEventListener("touchend", end);
    element.addEventListener("touchcancel", reset);
    return () => {
      element.removeEventListener("touchstart", begin);
      element.removeEventListener("touchmove", move);
      element.removeEventListener("touchend", end);
      element.removeEventListener("touchcancel", reset);
    };
  }, []);
  return (
    <div ref={ref} className="pull-surface">
      <div
        className="pull-indicator"
        style={{ height: distance }}
        aria-hidden="true"
      >
        {distance > 12 && (
          <>
            <RefreshCw
              size={18}
              style={{ transform: `rotate(${distance * 3}deg)` }}
            />
            <span>
              {distance >= 64 ? "Release to refresh" : "Pull to refresh"}
            </span>
          </>
        )}
      </div>
      {children}
    </div>
  );
}
