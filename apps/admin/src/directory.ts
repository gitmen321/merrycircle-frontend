import { money } from "../../../packages/ui/src";
import { api, type CursorPage } from "../../../packages/api-client/src/client";

export type AdminRecord = {
  id: string;
  created_at: string;
  [key: string]: unknown;
};

/** Name and reference search are server-filtered and paginated. */
export async function loadDirectory(
  directory: string,
  params: URLSearchParams,
  signal: AbortSignal,
): Promise<CursorPage<AdminRecord>> {
  return api<CursorPage<AdminRecord>>(
    `/admin/${directory}?${params}`,
    "GET",
    undefined,
    undefined,
    signal,
  );
}
export const directoryTitles: Record<string, string> = {
  organizers: "Organizers",
  organizations: "Organizations",
  events: "Events",
  users: "Users",
  bookings: "Bookings",
  reviews: "Host reviews",
  reports: "Event reports",
  audit: "Audit history",
  jobs: "Operations",
};
export const directoryColumns: Record<string, string[]> = {
  organizers: ["display_name", "city", "review_status", "suspended"],
  organizations: ["name", "city", "created_at"],
  events: ["title", "city", "status", "theme"],
  users: ["display_name", "suspended", "created_at"],
  bookings: ["display_reference", "state", "total_paise", "created_at"],
  reviews: ["display_name", "state", "created_at", "reviewed_at", "reason"],
  reports: ["category", "state", "description", "created_at"],
  audit: ["action", "reason", "created_at"],
  jobs: ["kind", "state", "attempts", "available_at", "last_error"],
};
const labels: Record<string, string> = {
  display_name: "Name",
  review_status: "Review status",
  suspended: "Access",
  state: "Status",
  created_at: "Created",
  reviewed_at: "Reviewed",
  total_paise: "Total",
  display_reference: "Booking reference",
  available_at: "Next attempt",
  last_error: "Last failure",
  id: "Reference",
  organizer_id: "Organizer reference",
  user_id: "Account reference",
  event_id: "Event reference",
  target_id: "Record reference",
  is_admin: "Administrator",
  kind: "Type",
};
export function fieldLabel(key: string) {
  return (
    labels[key] ||
    key.replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase())
  );
}
export const display = (value: unknown): string => {
  if (value === "VERIFIED") return "Demo verification approved";
  if (value === "REVIEW_VERIFIED") return "Demo review approved";
  if (value == null || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return String(value);
};
export function recordValue(key: string, value: unknown) {
  if (key === "display_name" && !value) return "Name unavailable";
  if (key === "suspended" && typeof value === "boolean")
    return value ? "Suspended" : "Active";
  if (value != null && key.endsWith("_paise")) return money(Number(value));
  if (value && key.endsWith("_at")) {
    const date = new Date(String(value));
    if (!Number.isNaN(date.getTime()))
      return (
        new Intl.DateTimeFormat("en-IN", {
          dateStyle: "medium",
          timeStyle: "short",
          timeZone: "UTC",
        }).format(date) + " UTC"
      );
  }
  return display(value);
}
