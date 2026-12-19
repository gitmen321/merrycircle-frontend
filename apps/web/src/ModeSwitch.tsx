import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

export function useAppMode() {
  const { pathname } = useLocation();
  const [saved, setSaved] = useState(() => {
    try {
      return sessionStorage.getItem("mc-mode") === "host";
    } catch {
      return false;
    }
  });
  const hostRoute =
    pathname.startsWith("/host") || pathname.startsWith("/organizations");
  const guestRoute =
    pathname === "/discover" ||
    pathname.startsWith("/bookings") ||
    pathname.endsWith("/reserve");
  const host = hostRoute || (!guestRoute && saved);
  useEffect(() => {
    if (!hostRoute && !guestRoute) return;
    setSaved(hostRoute);
    try {
      sessionStorage.setItem("mc-mode", hostRoute ? "host" : "guest");
    } catch {
      /* UI preference only. */
    }
  }, [hostRoute, guestRoute]);
  return host;
}

export function ModeSwitch({ host }: { host: boolean }) {
  const navigate = useNavigate();
  return (
    <div className="mode-switch" role="group" aria-label="App mode">
      <button
        type="button"
        aria-pressed={!host}
        onClick={() => navigate("/discover")}
      >
        Guest
      </button>
      <button
        type="button"
        aria-pressed={host}
        onClick={() => navigate("/host")}
      >
        Host
      </button>
    </div>
  );
}
