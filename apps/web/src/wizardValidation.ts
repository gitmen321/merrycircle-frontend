import type { EventDraft } from "../../../packages/api-client/src/client";

export const fieldSteps: Record<string, number> = {
  theme: 0,
  title: 1,
  description: 1,
  category: 1,
  organization_id: 1,
  cover_asset_id: 1,
  focal_x: 1,
  focal_y: 1,
  timezone: 2,
  starts_at: 2,
  ends_at: 2,
  booking_deadline: 2,
  cancellation_deadline: 2,
  "venue.venue_type": 3,
  "venue.name": 3,
  city: 3,
  "venue.general_area": 3,
  "venue.address": 3,
  arrival_overview: 3,
  greeter_label: 3,
  "venue.arrival_instructions": 3,
  "venue.accessibility": 3,
  "venue.map_link": 3,
  "venue.permission_confirmed": 3,
  capacity: 4,
  ticket_price_paise: 4,
  visibility: 5,
  gift_budget_paise: 6,
  gift_opt_in_deadline: 6,
  planned_draw_time: 6,
  gift_instructions: 6,
};
export type WizardErrors = Record<string, string>;

/** Publication requirements mirror FastAPI; partial drafts can still be saved. */
export function validateWizard(
  form: EventDraft,
  now: number,
  published = false,
): WizardErrors {
  const errors: WizardErrors = {};
  const required = (key: string, value: unknown, message: string) => {
    if (typeof value !== "string" || !value.trim()) errors[key] = message;
  };
  required("title", form.title, "Give your gathering a title.");
  required(
    "description",
    form.description,
    "Tell guests what the gathering is about.",
  );
  required("city", form.city, "Enter the city where you’ll meet.");
  required("venue.name", form.venue?.name, "Enter the venue name.");
  required(
    "venue.address",
    form.venue?.address,
    "Enter the exact venue address.",
  );
  required(
    "arrival_overview",
    form.arrival_overview,
    "Explain what happens in the first ten minutes.",
  );
  required(
    "greeter_label",
    form.greeter_label,
    "Tell guests who will greet them.",
  );
  if (!form.venue?.permission_confirmed)
    errors["venue.permission_confirmed"] =
      "Confirm that you have permission to host here.";
  const times: Record<string, number> = {};
  for (const key of [
    "starts_at",
    "ends_at",
    "booking_deadline",
    "cancellation_deadline",
    ...(form.gift_enabled ? ["gift_opt_in_deadline", "planned_draw_time"] : []),
  ]) {
    const value = form[key as keyof EventDraft];
    const needed = key !== "cancellation_deadline";
    if (!value && needed)
      errors[key] = (
        {
          starts_at: "Choose a start date and time.",
          ends_at: "Choose an end date and time.",
          booking_deadline: "Choose when bookings close.",
          gift_opt_in_deadline: "Choose when guests must join gifting.",
          planned_draw_time: "Choose when the host can draw names.",
        } as Record<string, string>
      )[key];
    else if (value) {
      const time = Date.parse(String(value));
      if (!Number.isFinite(time)) errors[key] = "Choose a valid date and time.";
      else times[key] = time;
    }
  }
  if (!published) {
    if (times.starts_at <= now)
      errors.starts_at = "Choose a start time in the future.";
    if (times.booking_deadline <= now)
      errors.booking_deadline = "Bookings must close in the future.";
  } else if (times.ends_at <= now)
    errors.ends_at = "The gathering must end in the future.";
  if (times.ends_at <= times.starts_at)
    errors.ends_at = "End must be after the start time.";
  for (const key of ["booking_deadline", "cancellation_deadline"])
    if (times[key] > times.starts_at)
      errors[key] = "This deadline must be at or before the gathering starts.";
  if (
    !Number.isInteger(form.capacity) ||
    Number(form.capacity) < 1 ||
    Number(form.capacity) > 500
  )
    errors.capacity = "Enter a whole number of guests from 1 to 500.";
  if (
    !Number.isInteger(form.ticket_price_paise) ||
    Number(form.ticket_price_paise) < 0 ||
    Number(form.ticket_price_paise) > 100000000
  )
    errors.ticket_price_paise = "Enter a ticket price from ₹0 to ₹10,00,000.";
  if (form.venue?.map_link && !form.venue.map_link.startsWith("https://"))
    errors["venue.map_link"] =
      "Use a link starting with https://, or leave this empty.";
  if (form.gift_enabled) {
    required(
      "gift_instructions",
      form.gift_instructions,
      "Tell guests what to bring for the gift exchange.",
    );
    if (
      !Number.isInteger(form.gift_budget_paise) ||
      Number(form.gift_budget_paise) < 0 ||
      Number(form.gift_budget_paise) > 10000000
    )
      errors.gift_budget_paise = "Enter a gift budget from ₹0 to ₹1,00,000.";
    if (times.gift_opt_in_deadline > times.planned_draw_time)
      errors.planned_draw_time =
        "The draw must be at or after gift enrollment closes.";
    if (times.planned_draw_time >= times.starts_at)
      errors.planned_draw_time =
        "The gift draw must happen before the gathering starts.";
  }
  const limits: Record<string, number> = {
    title: 140,
    description: 5000,
    city: 100,
    arrival_overview: 1000,
    greeter_label: 100,
    gift_instructions: 2000,
    "venue.name": 120,
    "venue.general_area": 150,
    "venue.address": 2000,
    "venue.arrival_instructions": 2000,
    "venue.accessibility": 1000,
    "venue.map_link": 1000,
  };
  for (const [key, limit] of Object.entries(limits)) {
    const value = key.startsWith("venue.")
      ? form.venue?.[key.slice(6) as keyof NonNullable<EventDraft["venue"]>]
      : form[key as keyof EventDraft];
    if (typeof value === "string" && value.length > limit)
      errors[key] = `Keep this to ${limit} characters or fewer.`;
  }
  return errors;
}
