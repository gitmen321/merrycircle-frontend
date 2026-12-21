import { describe, expect, it } from "vitest";
import {
  validateWizard,
  fieldSteps,
} from "../../apps/web/src/wizardValidation";
import type { EventDraft } from "../../packages/api-client/src/client";

const now = Date.parse("2030-12-01T00:00:00Z");
function complete(): EventDraft {
  return {
    category: "coffee",
    theme: "coffee",
    cover_asset_id: "photo0",
    focal_x: 0.5,
    focal_y: 0.5,
    timezone: "Asia/Kolkata",
    visibility: "PUBLIC",
    gift_budget_paise: 50000,
    gift_instructions: "",
    title: "Coffee with new friends",
    description: "Share a table and say hello.",
    city: "Kochi",
    arrival_overview: "The host greets you and introduces the table.",
    greeter_label: "The host",
    capacity: 20,
    ticket_price_paise: 0,
    gift_enabled: false,
    starts_at: "2030-12-25T10:00:00Z",
    ends_at: "2030-12-25T12:00:00Z",
    booking_deadline: "2030-12-24T10:00:00Z",
    venue: {
      venue_type: "BUSINESS_VENUE",
      general_area: "",
      description: "",
      arrival_instructions: "",
      accessibility: "",
      name: "Cafe",
      address: "A real venue address",
      permission_confirmed: true,
    },
  };
}
describe("host wizard validation", () => {
  it("accepts a complete free gathering with optional fields left empty", () => {
    expect(validateWizard(complete(), now)).toEqual({});
  });
  it("maps missing first hello details to the venue step", () => {
    const errors = validateWizard(
      { ...complete(), arrival_overview: "  ", greeter_label: "" },
      now,
    );
    expect(Object.keys(errors)).toEqual(["arrival_overview", "greeter_label"]);
    expect(fieldSteps.arrival_overview).toBe(3);
  });
  it("checks schedule order, future dates and both deadline boundaries", () => {
    const errors = validateWizard(
      {
        ...complete(),
        starts_at: "2020-01-01T10:00:00Z",
        ends_at: "2020-01-01T09:00:00Z",
        cancellation_deadline: "2030-12-26T00:00:00Z",
      },
      now,
    );
    expect(errors.starts_at).toContain("future");
    expect(errors.ends_at).toContain("after");
    expect(errors.booking_deadline).toBeTruthy();
    expect(errors.cancellation_deadline).toBeTruthy();
  });
  it("checks gifting only when enabled and permits enrollment equal to draw", () => {
    const form = {
      ...complete(),
      gift_enabled: true,
      gift_budget_paise: 50000,
      gift_instructions: "Bring a wrapped gift.",
      gift_opt_in_deadline: "2030-12-24T12:00:00Z",
      planned_draw_time: "2030-12-24T12:00:00Z",
    };
    expect(validateWizard(form, now)).toEqual({});
    expect(
      validateWizard({ ...form, planned_draw_time: form.starts_at }, now)
        .planned_draw_time,
    ).toContain("before");
    expect(
      validateWizard({ ...complete(), gift_enabled: true }, now)
        .gift_instructions,
    ).toBeTruthy();
  });
  it("rejects invalid prices, capacity and map links without requiring an optional map", () => {
    const form = complete();
    const errors = validateWizard(
      {
        ...form,
        capacity: 0,
        ticket_price_paise: -1,
        venue: { ...form.venue!, map_link: "http://example.test" },
      },
      now,
    );
    expect(errors.capacity).toBeTruthy();
    expect(errors.ticket_price_paise).toBeTruthy();
    expect(errors["venue.map_link"]).toContain("https://");
  });
  it("allows editing an ongoing published event without requiring a future start", () => {
    const form = {
      ...complete(),
      starts_at: "2030-11-30T10:00:00Z",
      ends_at: "2030-12-02T00:00:00Z",
      booking_deadline: "2030-11-29T00:00:00Z",
    };
    expect(validateWizard(form, now, true)).toEqual({});
  });
});
