import {
  cloneElement,
  createContext,
  useContext,
  useId,
  type ReactElement,
} from "react";
import type { WizardErrors } from "./wizardValidation";

export const WizardErrorContext = createContext<WizardErrors>({});
export function WizardField({
  name,
  label,
  hint,
  children,
}: {
  name: string;
  label: string;
  hint?: string;
  children: ReactElement<{
    id?: string;
    "aria-invalid"?: boolean;
    "aria-required"?: boolean;
    "aria-describedby"?: string;
  }>;
}) {
  const errors = useContext(WizardErrorContext);
  const id = useId();
  const error = errors[name];
  const required = [
    "title",
    "description",
    "city",
    "venue.name",
    "venue.address",
    "arrival_overview",
    "greeter_label",
    "starts_at",
    "ends_at",
    "booking_deadline",
    "capacity",
    "ticket_price_paise",
    "gift_opt_in_deadline",
    "planned_draw_time",
    "gift_instructions",
    "gift_budget_paise",
  ].includes(name);
  return (
    <div
      className={`field wizard-field${error ? " invalid" : ""}`}
      data-wizard-field={name}
    >
      <label htmlFor={id}>{label}</label>
      {cloneElement(children, {
        id,
        "aria-invalid": !!error,
        "aria-required": required,
        "aria-describedby":
          [hint ? `${id}-hint` : "", error ? `${id}-error` : ""]
            .filter(Boolean)
            .join(" ") || undefined,
      })}
      {hint && <small id={`${id}-hint`}>{hint}</small>}
      {error && (
        <span className="field-error" id={`${id}-error`} role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
