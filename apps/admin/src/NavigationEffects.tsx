import { useEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

/** Filter changes stay in the current view: never steal focus from a field. */
export function AdminNavigationEffects() {
  const location = useLocation();
  const navigation = useNavigationType();
  const previous = useRef(location);
  const positions = useRef(new Map<string, number>());
  useEffect(() => {
    const before = previous.current;
    previous.current = location;
    if (before.pathname === location.pathname) return;
    positions.current.set(before.key, window.scrollY);
    const frame = requestAnimationFrame(() => {
      window.scrollTo(
        0,
        navigation === "POP" ? (positions.current.get(location.key) ?? 0) : 0,
      );
      const main = document.querySelector("main");
      if (main) {
        main.tabIndex = -1;
        main.focus({ preventScroll: true });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [location, navigation]);
  return null;
}
