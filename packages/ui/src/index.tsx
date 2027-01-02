import {
  useEffect,
  useRef,
  type ReactNode,
  type CSSProperties,
  type ButtonHTMLAttributes,
} from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Check,
  ChevronLeft,
  Gift,
  MapPin,
  Sparkles,
  X,
} from "lucide-react";
import type { Event, Theme } from "../../api-client/src/client";
import tokens from "./tokens.json";

export const curatedPhoto = (index: number, width = 800) =>
  `https://res.cloudinary.com/dsupae09p/image/upload/f_auto,q_auto,w_${width},c_limit/v1797764868/photo${index}.jpg`;
export const photos = [0, 1, 2, 3].map((index) => curatedPhoto(index));
export const themeNames: Record<Theme, string> = {
  christmas: "Christmas",
  new_year: "New Year",
  coffee: "Coffee",
  custom: "Your own circle",
};
export const money = (paise: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: paise % 100 ? 2 : 0,
  }).format(paise / 100);
export function date(value?: string | null, zone = "Asia/Kolkata") {
  return value
    ? new Intl.DateTimeFormat("en-IN", {
        timeZone: zone,
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      }).format(new Date(value))
    : "Date to be added";
}
export function themeStyle(theme: Theme): CSSProperties {
  const t = tokens[theme] || tokens.custom;
  return {
    "--event-brand": t.brand,
    "--event-action": t.action,
    "--event-canvas": t.canvas,
    "--event-quiet": t.quiet,
    "--event-highlight": t.highlight,
  } as CSSProperties;
}
export function ThemeScope({
  theme,
  children,
  className = "",
}: {
  theme: Theme;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`event-theme ${className}`} style={themeStyle(theme)}>
      {children}
    </div>
  );
}
export function Mark({ className = "" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M14 14C-3 17 5-3 14 14C11-3 31 5 14 14C31 11 23 31 14 14C17 31-3 23 14 14Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}
export function Brand({ light = false }: { light?: boolean }) {
  return (
    <Link
      to="/"
      className={`brand ${light ? "light" : ""}`}
      aria-label="MerryCircle home"
    >
      <Mark />
      <span>MerryCircle</span>
    </Link>
  );
}
export function SkipLink() {
  return (
    <button
      className="skip-link"
      onClick={() => {
        const main = document.querySelector("main");
        if (main) {
          main.tabIndex = -1;
          main.focus();
        }
      }}
    >
      Skip to content
    </button>
  );
}
export function Button({
  children,
  pending,
  variant = "primary",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  pending?: boolean;
  variant?: "primary" | "secondary" | "quiet" | "danger";
}) {
  return (
    <button
      {...props}
      disabled={props.disabled || pending}
      className={`button ${variant} ${props.className || ""}`}
      aria-busy={pending}
    >
      {pending ? (
        <>
          <Mark className="button-loader" />
          <span>One moment…</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}
export function Back({ to, label = "Back" }: { to: string; label?: string }) {
  return (
    <Link to={to} className="back">
      <ChevronLeft size={19} />
      {label}
    </Link>
  );
}
export function Badge({
  children,
  kind = "",
}: {
  children: ReactNode;
  kind?: string;
}) {
  return <span className={`badge ${kind}`}>{children}</span>;
}
export function DemoBadge() {
  return (
    <Badge>
      <Check size={12} />
      Demo verification
    </Badge>
  );
}
export function Notice({
  children,
  tone = "info",
}: {
  children: ReactNode;
  tone?: "info" | "error" | "success" | "warning";
}) {
  return (
    <div
      className={`notice ${tone}`}
      role={tone === "error" ? "alert" : "status"}
    >
      {children}
    </div>
  );
}
export function Empty({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <Sparkles size={28} />
      <h2>{title}</h2>
      <div className="empty-copy">{children}</div>
      {action}
    </div>
  );
}
export function Loading({
  message = "Getting your circle ready…",
  compact = false,
}: {
  message?: string;
  compact?: boolean;
}) {
  return (
    <div
      className={`loading circle-loading${compact ? " compact" : ""}`}
      role="status"
      aria-live="polite"
      aria-label="Loading"
    >
      <div className="loading-emblem">
        <Mark />
      </div>
      <span>{message}</span>
      {!compact && <small>A little hello is on its way.</small>}
    </div>
  );
}
export function ErrorPanel({
  error,
  retry,
}: {
  error: unknown;
  retry?: () => void;
}) {
  const e = error as {
    message?: string;
    supportId?: string;
    debug?: boolean;
    fields?: { field: string; message: string }[];
  };
  return (
    <Notice tone="error">
      <strong>{e?.message || "Something went wrong."}</strong>
      {e.fields?.map((f) => (
        <p key={f.field}>
          {f.field}: {f.message}
        </p>
      ))}
      {e?.debug && e?.supportId && (
        <small>
          Support ID: <code>{e.supportId}</code>{" "}
          <button
            type="button"
            className="text-button"
            onClick={() => navigator.clipboard?.writeText(e.supportId!)}
          >
            Copy
          </button>
        </small>
      )}
      {retry && (
        <Button variant="secondary" onClick={retry}>
          Try again
        </Button>
      )}
    </Notice>
  );
}
export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}
export function Dialog({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    const previous = document.activeElement as HTMLElement;
    d?.showModal();
    return () => {
      d?.close();
      previous?.focus();
    };
  }, []);
  return (
    <dialog ref={ref} className="dialog" onCancel={onClose}>
      <button
        className="icon-button close"
        onClick={onClose}
        aria-label="Close dialog"
      >
        <X />
      </button>
      <h2>{title}</h2>
      {children}
    </dialog>
  );
}
export function EventPhoto({
  event,
  loading = "eager",
  priority = false,
}: {
  event: Pick<
    Event,
    | "cover_asset_id"
    | "focal_x"
    | "focal_y"
    | "title"
    | "cover_url"
    | "cover_srcset"
  >;
  loading?: "lazy" | "eager";
  priority?: boolean;
}) {
  const index = /^photo[0-3]$/.test(event.cover_asset_id)
    ? Number(event.cover_asset_id.slice(-1))
    : -1;
  return (
    <img
      className="event-photo"
      loading={loading}
      fetchPriority={priority ? "high" : "auto"}
      width={1200}
      height={800}
      decoding="async"
      src={event.cover_url || photos[index]}
      srcSet={
        event.cover_srcset ||
        (index >= 0
          ? [480, 800, 1200]
              .map((width) => `${curatedPhoto(index, width)} ${width}w`)
              .join(", ")
          : undefined)
      }
      sizes="(min-width: 900px) 33vw, (min-width: 600px) 50vw, 100vw"
      style={{
        objectPosition: `${event.focal_x * 100}% ${event.focal_y * 100}%`,
      }}
      alt=""
      onError={(e) => {
        e.currentTarget.style.display = "none";
      }}
      onLoad={(e) => {
        e.currentTarget.style.display = "";
      }}
    />
  );
}
export function EventCard({
  event,
  to,
  priority = false,
}: {
  event: Event;
  to?: string;
  priority?: boolean;
}) {
  return (
    <ThemeScope theme={event.theme} className="event-card">
      <Link to={to || `/events/${event.id}`}>
        <div className="card-photo">
          <EventPhoto
            event={event}
            loading={priority ? "eager" : "lazy"}
            priority={priority}
          />
          <span className="date-stamp">
            {event.starts_at
              ? new Intl.DateTimeFormat("en-IN", {
                  day: "numeric",
                  timeZone: event.timezone,
                }).format(new Date(event.starts_at))
              : "—"}
            <small>
              {event.starts_at
                ? new Intl.DateTimeFormat("en-IN", {
                    month: "short",
                    timeZone: event.timezone,
                  }).format(new Date(event.starts_at))
                : ""}
            </small>
          </span>
          {event.gift_enabled && (
            <span className="photo-tag">
              <Gift size={13} /> Optional gift exchange
            </span>
          )}
        </div>
        <div className="card-body">
          <div className="row">
            <h3>{event.title || "Untitled gathering"}</h3>
            <strong>
              {event.ticket_price_paise
                ? money(event.ticket_price_paise)
                : "Free"}
            </strong>
          </div>
          <p>
            <MapPin size={13} />
            {event.city || "City to be added"} · {event.available_seats} seats
            left <ArrowRight size={17} />
          </p>
          <small className="card-meta">
            {date(event.starts_at, event.timezone)} ·{" "}
            {event.category.replaceAll("_", " ")}
          </small>
          <div className="card-host">
            <small>Hosted by {event.host_name}</small>
            {event.demo_verified && (
              <span className="badge">Demo verification</span>
            )}
          </div>
          {event.status !== "PUBLISHED" && <Badge>{event.status}</Badge>}
        </div>
      </Link>
    </ThemeScope>
  );
}
export function StepProgress({ step }: { step: number }) {
  return (
    <div className="step-progress" aria-label={`Step ${step + 1} of 8`}>
      {Array.from({ length: 8 }, (_, i) => (
        <span key={i} className={i <= step ? "filled" : ""} />
      ))}
    </div>
  );
}
