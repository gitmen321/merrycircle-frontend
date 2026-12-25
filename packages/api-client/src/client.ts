import type { components } from "./schema";
export type Event = components["schemas"]["EventView"];
export type Booking = components["schemas"]["BookingView"];
export type Session = components["schemas"]["SessionView"];
export type Organizer = components["schemas"]["OrganizerView"];
export type Recipient = components["schemas"]["RecipientView"];
export type EventDraft = components["schemas"]["EventDraft"];
export type Theme = "christmas" | "new_year" | "coffee" | "custom";
export type Page<T> = {
  items: T[];
  total: number;
  page: number;
  page_size: number;
};
export type CursorPage<T> = {
  items: T[];
  has_more: boolean;
  next_cursor: string | null;
  page_size: number;
  total?: number | null;
};
export class ApiError extends Error {
  constructor(
    public code: string,
    message: string,
    public supportId: string,
    public status: number,
    public fields: { field: string; message: string }[] = [],
    public debug = false,
  ) {
    super(message);
  }
}
const admin = location.pathname.startsWith("/admin");
let csrf = "";
export async function api<T>(
  path: string,
  method = "GET",
  data?: unknown,
  key?: string,
  signal?: AbortSignal,
): Promise<T> {
  const headers: Record<string, string> = {
    "X-MerryCircle-App": admin ? "admin" : "web",
  };
  if (method !== "GET") {
    headers["X-CSRF-Token"] = csrf;
    if (data !== undefined) headers["Content-Type"] = "application/json";
  }
  if (key) headers["Idempotency-Key"] = key;
  let response: Response;
  const deadline = AbortSignal.timeout(30_000);
  const requestSignal = signal ? AbortSignal.any([signal, deadline]) : deadline;
  try {
    response = await fetch(`/api/v1${path}`, {
      method,
      headers,
      credentials: "same-origin",
      body: data === undefined ? undefined : JSON.stringify(data),
      cache: "no-store",
      signal: requestSignal,
    });
  } catch {
    if (deadline.aborted) {
      throw new ApiError(
        "REQUEST_TIMEOUT",
        "The service took too long. Check your booking before retrying; your retry will use the same action key.",
        "",
        0,
      );
    }
    throw new ApiError(
      "OFFLINE",
      "Connection lost. Reconnect and check the current state before trying again.",
      "",
      0,
    );
  }
  const body =
    response.status === 204
      ? undefined
      : await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = body?.error;
    throw new ApiError(
      error?.code || "SERVICE_UNAVAILABLE",
      error?.message || "The service is unavailable. Please try again.",
      error?.request_id || response.headers.get("X-Request-ID") || "",
      response.status,
      error?.details?.fields || [],
      error?.debug === true,
    );
  }
  if (body?.csrf_token) csrf = body.csrf_token;
  return body as T;
}
export const getSession = () => api<Session>("/auth/session");
