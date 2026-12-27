import type { Page, Route } from "@playwright/test";

const created = "2026-12-19T08:30:00Z";
export const adminUser = {
  id: "admin-fixture",
  display_name: "Synthetic administrator",
  email: "admin@example.test",
  is_admin: true,
  suspended: false,
};
export function records() {
  return {
    organizers: Array.from({ length: 23 }, (_, i) => ({
      id: `host-${i}`,
      created_at: created,
      user_id: `account-${i}`,
      city: i % 2 ? "Kochi" : "Chennai",
      review_status: "VERIFIED",
      display_name:
        i === 22 ? "Ananya Beyond First Page" : `Synthetic host ${i + 1}`,
      suspended: false,
    })),
    reviews: [
      {
        id: "review-pending",
        created_at: created,
        organizer_id: "host-reference",
        state: "PENDING",
        reason: null,
        reviewed_at: null,
        display_name: "Ananya Test Host",
        city: "Kochi",
        description: "A synthetic review profile for frontend checks.",
      },
      {
        id: "review-approved",
        created_at: created,
        organizer_id: "other-reference",
        state: "VERIFIED",
        reason: "Synthetic approval",
        reviewed_at: created,
        display_name: "Dev Test Host",
        city: "Chennai",
        description: "Another synthetic profile.",
      },
    ],
    users: [
      {
        id: "user-fixture",
        created_at: created,
        display_name: "Synthetic participant",
        suspended: false,
        user: {
          display_name: "Synthetic participant",
          email: "participant@example.test",
          is_admin: false,
          suspended: false,
        },
      },
    ],
    organizations: [
      {
        id: "org-fixture",
        created_at: created,
        name: "Synthetic Community",
        city: "Kochi",
      },
    ],
    events: [
      {
        id: "event-fixture",
        created_at: created,
        title: "Synthetic Coffee Circle",
        city: "Kochi",
        status: "PUBLISHED",
        suspended: false,
        theme: "coffee",
        owner_id: "host-reference",
      },
    ],
    bookings: [
      {
        id: "booking-fixture",
        created_at: created,
        event_id: "event-fixture",
        user_id: "user-fixture",
        state: "CONFIRMED",
        display_reference: "MC TEST123",
        total_paise: 25000,
        payment_status: "SUCCEEDED",
        refunded_paise: 0,
      },
    ],
    reports: [
      {
        id: "report-fixture",
        created_at: created,
        event_id: "event-fixture",
        category: "VENUE",
        description: "Synthetic report for interface testing.",
        state: "OPEN",
        resolution: null,
      },
    ],
    audit: [
      {
        id: "audit-fixture",
        created_at: created,
        actor_id: "admin-fixture",
        action: "REVIEW_VERIFIED",
        target_id: "host-reference",
        reason: "Synthetic review decision",
      },
    ],
    jobs: [
      {
        id: "job-fixture",
        created_at: created,
        kind: "NOTIFICATION",
        state: "FAILED",
        attempts: 5,
        available_at: created,
        last_error: "SyntheticFailure",
      },
    ],
  } as Record<string, Array<Record<string, unknown>>>;
}

export async function mockAdmin(
  page: Page,
  options: {
    signedIn?: boolean;
    ordinary?: boolean;
    slow?: number;
    failDirectory?: string;
    pageSize?: number;
  } = {},
) {
  const rows = records();
  const state = {
    signedIn: options.signedIn ?? true,
    failed: Boolean(options.failDirectory),
    loginFailures: 0,
    loginInputs: [] as Array<Record<string, unknown>>,
    mutations: [] as Array<{ path: string; body: Record<string, unknown> }>,
    requests: [] as string[],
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
    const url = new URL(request.url());
    const path = url.pathname.replace("/api/v1", "");
    state.requests.push(url.pathname + url.search);
    const session = () => ({
      user: state.signedIn
        ? { ...adminUser, is_admin: !options.ordinary }
        : null,
      csrf_token: "synthetic-csrf",
      pending_invitation: false,
    });
    if (path === "/admin/auth/session") return json(route, session());
    if (path === "/auth/recovery/complete") {
      const input = request.postDataJSON();
      if (input.token !== "synthetic-code")
        return json(
          route,
          {
            error: {
              code: "RECOVERY_INVALID",
              message: "This recovery code is invalid or expired.",
              debug: false,
            },
          },
          422,
        );
      state.signedIn = false;
      return json(route, { status: "PASSWORD_RESET" });
    }
    if (path === "/admin/auth/login") {
      const input = request.postDataJSON();
      state.loginInputs.push(input);
      if (
        input.password !== "synthetic-password" ||
        (input.otp_code !== "123456" &&
          input.recovery_code !== "synthetic-admin-recovery-code") ||
        options.ordinary
      ) {
        state.loginFailures++;
        return json(
          route,
          {
            error: {
              code: "SIGN_IN_FAILED",
              message: "Check your email and password.",
              debug: false,
            },
          },
          401,
        );
      }
      state.signedIn = true;
      return json(route, session());
    }
    if (path === "/admin/auth/logout") {
      state.signedIn = false;
      return route.fulfill({ status: 204 });
    }
    if (!state.signedIn || options.ordinary)
      return json(
        route,
        {
          error: {
            code: "ADMIN_REQUIRED",
            message: "Administrator access is required.",
          },
        },
        403,
      );
    if (path === "/admin/statistics")
      return json(route, {
        registered_users: 23,
        organizer_profiles: 5,
        organizations: 1,
        organization_members: 3,
        created_events: 6,
        published_events: 4,
        confirmed_bookings: 12,
        attendance: 7,
        pending_reviews: 1,
        open_reports: 1,
        gross_ticket_value_paise: 25000,
        refunds_paise: 1000,
        platform_fees_paise: 0,
        organizer_proceeds_paise: 24000,
        event_creation_fees_paise: 0,
        platform_revenue_paise: 0,
        simulated: true,
      });
    const [, directory, id, action] = path.split("/").slice(1);
    // path has /admin/<directory>/<id>/<action>.
    if (!rows[directory])
      return json(route, { error: { message: "Unavailable" } }, 404);
    if (options.slow && !id)
      await new Promise((resolve) => setTimeout(resolve, options.slow));
    if (state.failed && directory === options.failDirectory)
      return json(
        route,
        {
          error: {
            code: "DATABASE_UNAVAILABLE",
            message: "Please retry shortly.",
          },
        },
        503,
      );
    if (request.method() === "POST") {
      const body = request.postDataJSON();
      state.mutations.push({ path, body });
      const row = rows[directory].find((r) => r.id === id)!;
      if (directory === "reviews") {
        row.state = body.decision;
        row.reason = body.reason;
        row.reviewed_at = created;
      } else if (directory === "reports") {
        row.state = "RESOLVED";
        row.resolution = body.reason;
      } else row.suspended = action === "suspend";
      return json(route, { id, status: "UPDATED" });
    }
    if (id)
      return json(
        route,
        rows[directory].find((r) => r.id === id),
      );
    let matches = [...rows[directory]];
    const search = url.searchParams.get("search")?.toLowerCase();
    if (search)
      matches = matches.filter((r) =>
        String(
          r.display_name || r.name || r.title || r.display_reference || r.id,
        )
          .toLowerCase()
          .includes(search),
      );
    const city = url.searchParams.get("city");
    if (city)
      matches = matches.filter(
        (r) => String(r.city).toLowerCase() === city.toLowerCase(),
      );
    const status = url.searchParams.get("status");
    if (status)
      matches = matches.filter((r) =>
        [
          r.state,
          r.status,
          r.review_status,
          r.suspended ? "SUSPENDED" : "ACTIVE",
        ].includes(status),
      );
    if (url.searchParams.get("sort") === "oldest") matches.reverse();
    const current = Number(url.searchParams.get("page") || 1);
    const size = Math.min(
      options.pageSize || 100,
      Number(url.searchParams.get("page_size") || 20),
    );
    if (url.searchParams.get("pagination") === "cursor") {
      const offset = Number(
        (url.searchParams.get("cursor") || "fixture:0").split(":")[1],
      );
      return json(route, {
        items: matches.slice(offset, offset + size),
        has_more: offset + size < matches.length,
        next_cursor:
          offset + size < matches.length ? `fixture:${offset + size}` : null,
        page_size: size,
        total: null,
      });
    }
    return json(route, {
      items: matches.slice((current - 1) * size, current * size),
      page: current,
      page_size: size,
      total: matches.length,
    });
  });
  return { state, rows };
}
