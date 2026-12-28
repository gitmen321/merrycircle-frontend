import type { Page, Route } from "@playwright/test";
import { readFileSync } from "node:fs";

export function gathering() {
  const now = Date.now();
  const at = (days: number) => new Date(now + days * 86400000).toISOString();
  return {
    id: "synthetic-event",
    owner_id: "synthetic-user",
    organization_id: null,
    title: "A coffee and a little conversation",
    description:
      "Join a welcoming table. Meet your host, find a seat, and say hello.",
    category: "coffee",
    theme: "coffee",
    cover_asset_id: "photo2",
    cover_url:
      "https://res.cloudinary.com/dsupae09p/image/upload/v1797764868/photo2.jpg" as
        string | null,
    cover_srcset: null as string | null,
    cover_is_illustration: true,
    focal_x: 0.5,
    focal_y: 0.5,
    city: "Kochi",
    timezone: "Asia/Kolkata",
    starts_at: at(3),
    ends_at: at(3.1),
    booking_deadline: at(2),
    cancellation_deadline: at(2),
    status: "PUBLISHED",
    suspended: false,
    visibility: "PUBLIC",
    capacity: 20,
    available_seats: 18,
    confirmed_count: 2,
    ticket_price_paise: 10000,
    platform_fee_bps: 0,
    gift_enabled: false,
    gift_budget_paise: 0,
    gift_opt_in_deadline: null,
    planned_draw_time: null,
    gift_instructions: "",
    drawn_at: null,
    arrival_overview:
      "Your host greets you at the door and introduces the table.",
    greeter_label: "Your host",
    host_name: "Synthetic Host",
    host_description: "A welcoming host",
    demo_verified: true,
    can_manage: true,
    version: 1,
    venue: {
      name: "Community cafe",
      venue_type: "BUSINESS_VENUE",
      general_area: "City centre",
      address: "Synthetic address",
      description: "Step-free entrance",
      arrival_instructions: "Ask for the host",
      accessibility: "Step-free",
      map_link: null,
      address_hidden: false,
      permission_confirmed: true,
    },
    server_time: at(0),
  };
}
export async function mockMobile(
  page: Page,
  options: {
    signedIn?: boolean;
    slow?: number;
    fail?: boolean;
    closed?: boolean;
  } = {},
) {
  const event = gathering();
  await page.route("https://res.cloudinary.com/**", (route) =>
    route.fulfill({
      contentType: "image/jpeg",
      body: readFileSync("packages/ui/assets/images/photo0.jpg"),
    }),
  );
  if (options.closed)
    event.booking_deadline = new Date(Date.now() - 86400000).toISOString();
  const state = {
    signedIn: options.signedIn ?? true,
    searches: 0,
    invitations: [] as Array<{ body: unknown; key: string | undefined }>,
    fail: options.fail ?? false,
  };
  const json = (route: Route, body: unknown, status = 200) =>
    route.fulfill({
      status,
      contentType: "application/json",
      body: JSON.stringify(body),
      headers: { "Cache-Control": "private, no-store" },
    });
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace("/api/v1", "");
    const session = () => ({
      user: state.signedIn
        ? {
            id: "synthetic-user",
            display_name: "Synthetic Guest",
            email: "guest@example.test",
            is_admin: false,
            suspended: false,
          }
        : null,
      csrf_token: "synthetic-csrf",
      pending_invitation: false,
    });
    if (path === "/auth/session") return json(route, session());
    if (path === "/auth/google/config")
      return json(route, { enabled: false, client_id: null });
    if (path === "/auth/login") {
      state.signedIn = true;
      return json(route, session());
    }
    if (path === "/auth/logout") {
      state.signedIn = false;
      return route.fulfill({ status: 204 });
    }
    if (path === "/events") {
      state.searches++;
      if (options.slow) await new Promise((r) => setTimeout(r, options.slow));
      return state.fail
        ? json(
            route,
            {
              error: {
                code: "UNAVAILABLE",
                message: "Please try again shortly.",
              },
            },
            503,
          )
        : json(route, {
            items: [event],
            has_more: false,
            next_cursor: null,
            page_size: 20,
          });
    }
    if (path === `/events/${event.id}`) {
      if (request.method() === "PATCH") {
        Object.assign(event, request.postDataJSON());
        event.version++;
        if (!event.cover_asset_id.startsWith("photo")) {
          event.cover_url =
            "https://res.cloudinary.com/dsupae09p/image/upload/v1/synthetic-upload.jpg";
          event.cover_is_illustration = false;
        }
      }
      return json(route, event);
    }
    if (path === "/host/events")
      return json(route, {
        items: [event],
        has_more: false,
        next_cursor: null,
        page_size: 20,
      });
    if (path === "/me/organizer-profile")
      return json(route, {
        id: "synthetic-host",
        user_id: "synthetic-user",
        city: "Kochi",
        description: "A host",
        contact_email: "guest@example.test",
        review_status: "VERIFIED",
      });
    if (path === `/events/${event.id}/invitations`) {
      if (request.method() === "GET") return json(route, { items: [] });
      state.invitations.push({
        body: request.postDataJSON(),
        key: request.headers()["idempotency-key"],
      });
      return json(
        route,
        {
          token: "synthetic-private-invite",
          id: "synthetic-invite",
          expires_at: event.booking_deadline,
        },
        201,
      );
    }
    if (["/me/bookings", "/notifications"].includes(path))
      return json(route, {
        items: [],
        has_more: false,
        next_cursor: null,
        page_size: 20,
      });
    if (path === "/organizations")
      return json(route, { items: [], total: 0, page: 1, page_size: 20 });
    return json(
      route,
      {
        error: {
          code: "NOT_FOUND",
          message: "Synthetic fixture not available.",
        },
      },
      404,
    );
  });
  return { state, event };
}
