import { useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  Check,
  Gift,
  Mail,
  Pencil,
  Users,
} from "lucide-react";
import { api, type Page } from "../../../packages/api-client/src/client";
import {
  Back,
  Badge,
  Button,
  date,
  Dialog,
  ErrorPanel,
  Field,
  Loading,
  money,
  Notice,
  ThemeScope,
} from "../../../packages/ui/src";
import { useAction } from "../../shared/session";
import { useEvent } from "./Events";
import { localTime } from "./Hosting";

type Guest = {
  id: string;
  display_name: string;
  reference: string;
  checked_in_at: string | null;
};
type Invitation = {
  id: string;
  expires_at: string;
  revoked: boolean;
  redeemed: boolean;
};
type GiftSummary = {
  enabled: boolean;
  drawn_at: string | null;
  eligible_count: number;
  withdrawal_count: number;
  server_time: string;
};
export function ManagePage() {
  const { eventId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const eventQuery = useEvent(eventId);
  const tab = location.pathname.split("/").at(-1) || "";
  const guestMode = ["attendees", "check-in"].includes(tab);
  const giftMode = tab === "gifts";
  const inviteMode = tab === "invitations";
  const statsMode = tab === "statistics";
  const [search, setSearch] = useState(""),
    [page, setPage] = useState(1),
    [confirm, setConfirm] = useState<"draw" | "cancel" | null>(null),
    [reason, setReason] = useState(""),
    [expires, setExpires] = useState(""),
    [newInvite, setNewInvite] = useState("");
  const [expiryError, setExpiryError] = useState("");
  const guests = useQuery({
    queryKey: ["guests", eventId, search, page],
    queryFn: () =>
      api<Page<Guest>>(
        `/events/${eventId}/attendees?search=${encodeURIComponent(search)}&page=${page}`,
      ),
    enabled: guestMode,
  });
  const invitations = useQuery({
    queryKey: ["invitations", eventId],
    queryFn: () =>
      api<{ items: Invitation[] }>(`/events/${eventId}/invitations`),
    enabled: inviteMode,
  });
  const gifts = useQuery({
    queryKey: ["gift-summary", eventId],
    queryFn: () => api<GiftSummary>(`/events/${eventId}/gift-status`),
    enabled: giftMode,
  });
  const stats = useQuery({
    queryKey: ["stats", eventId],
    queryFn: () =>
      api<Record<string, number | boolean>>(`/events/${eventId}/statistics`),
    enabled: statsMode,
  });
  const draw = useAction(`/events/${eventId}/gift-draw`, "POST", () => {
    setConfirm(null);
    void gifts.refetch();
  });
  const cancel = useAction(`/events/${eventId}/cancel`, "POST", () => {
    setConfirm(null);
    void eventQuery.refetch();
  });
  const make = useAction<{ token: string }>(
    `/events/${eventId}/invitations`,
    "POST",
    (r) =>
      setNewInvite(
        new URL(`/invitations/redeem#token=${r.token}`, locationOrigin()).href,
      ),
  );
  if (eventQuery.isPending)
    return (
      <main className="container narrow">
        <Loading />
      </main>
    );
  if (eventQuery.error)
    return (
      <main className="container narrow">
        <ErrorPanel error={eventQuery.error} />
      </main>
    );
  const event = eventQuery.data!;
  const serverNow = () =>
    new Date(event.server_time).getTime() +
    Math.max(0, Date.now() - eventQuery.dataUpdatedAt);
  const bookingClosed =
    !!event.booking_deadline &&
    new Date(event.booking_deadline).getTime() <= serverNow();
  if (!event.can_manage)
    return (
      <main className="container narrow">
        <Notice tone="error">This account cannot manage that gathering.</Notice>
      </main>
    );
  const nav = [
    ["edit/theme", "Edit gathering", Pencil],
    ["invitations", "Share & invitations", Mail],
    ["attendees", "Guest list", Users],
    ["gifts", "Gift exchange", Gift],
    ["check-in", "Check in guests", Check],
    ["statistics", "Event statistics", BarChart3],
  ] as const;
  return (
    <ThemeScope theme={event.theme}>
      <main className="container reading" tabIndex={-1}>
        <Back
          to={
            guestMode || giftMode || inviteMode || statsMode
              ? `/host/events/${eventId}`
              : "/host"
          }
          label={
            guestMode || giftMode || inviteMode || statsMode
              ? "Manage gathering"
              : "Hosting"
          }
        />
        <div className="eyebrow">Host tools</div>
        <h1>{event.title || "Your gathering"}</h1>
        <div className="badge-row">
          <Badge>{event.status}</Badge>
          <Badge>{event.visibility}</Badge>
          {event.suspended && <Badge kind="warning">Suspended</Badge>}
        </div>
        <p>
          <CalendarDays size={15} /> {date(event.starts_at, event.timezone)} ·{" "}
          {event.confirmed_count} of {event.capacity} confirmed
        </p>
        {!guestMode && !giftMode && !inviteMode && !statsMode && (
          <>
            <div
              className="dark-panel"
              style={{ background: "var(--event-brand)" }}
            >
              <h2>
                Make the first
                <br />
                <em>hello a good one.</em>
              </h2>
              <p>
                {event.arrival_overview ||
                  "Add your arrival guidance in the venue step."}
              </p>
              <div className="progress-track">
                <span
                  style={{
                    width: `${Math.min(100, (event.confirmed_count / event.capacity) * 100)}%`,
                  }}
                />
              </div>
              <small>
                {event.available_seats} seats available ·{" "}
                {event.confirmed_count} confirmed
              </small>
            </div>
            {nav
              .filter(([key]) => key !== "gifts" || event.gift_enabled)
              .map(([key, label, Icon]) => (
                <Link
                  className="data-row"
                  to={`/host/events/${eventId}/${key}`}
                  key={key}
                >
                  <span className="icon-disc">
                    <Icon size={20} />
                  </span>
                  <strong className="grow">{label}</strong>
                  <ArrowRight size={18} />
                </Link>
              ))}
            {event.status === "PUBLISHED" && (
              <Link
                className="button secondary full"
                style={{ marginTop: 24 }}
                to={`/events/${eventId}`}
              >
                Preview public view
              </Link>
            )}
            {["DRAFT", "PUBLISHED"].includes(event.status) && (
              <Button
                className="full"
                variant="quiet"
                style={{ marginTop: 16 }}
                onClick={() => setConfirm("cancel")}
              >
                Cancel gathering
              </Button>
            )}
          </>
        )}
        {guestMode && (
          <>
            <h2 className="section-heading">
              {tab === "check-in" ? "Welcome your guests." : "Who’s coming?"}
            </h2>
            <Field label="Search by name or entry reference">
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </Field>
            {guests.isPending ? (
              <Loading />
            ) : guests.error ? (
              <ErrorPanel error={guests.error} retry={() => guests.refetch()} />
            ) : (
              <>
                {guests.data?.items.map((g) => (
                  <GuestRow key={g.id} guest={g} />
                ))}
                {!guests.data?.items.length && (
                  <Notice>No confirmed guests match this search.</Notice>
                )}
                <div className="pagination">
                  <Button
                    variant="quiet"
                    disabled={page <= 1}
                    onClick={() => setPage(page - 1)}
                  >
                    Previous
                  </Button>
                  <small>Page {page}</small>
                  <Button
                    variant="quiet"
                    disabled={
                      !guests.data ||
                      page * guests.data.page_size >= guests.data.total
                    }
                    onClick={() => setPage(page + 1)}
                  >
                    Next
                  </Button>
                </div>
              </>
            )}
          </>
        )}
        {inviteMode && (
          <>
            <h2 className="section-heading">Share your circle.</h2>
            <Link className="button secondary" to={`/events/${eventId}/share`}>
              Share listing
            </Link>
            <p className="small" style={{ marginTop: 15 }}>
              For invite-only access, give each person their own single-use
              link. Redemption does not reserve a seat.
            </p>
            <p className="small invitation-deadline">
              <strong>Booking closes:</strong>{" "}
              {date(event.booking_deadline, event.timezone)} ({event.timezone}).
              Invitation expiry must be in the future and no later than this
              time.
            </p>
            {bookingClosed && (
              <Notice tone="warning">
                Booking has closed. Edit the gathering’s booking deadline before
                creating another invitation.
              </Notice>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const chosen = expires ? new Date(expires) : null;
                if (
                  chosen &&
                  (!Number.isFinite(chosen.getTime()) ||
                    chosen.getTime() <= serverNow())
                ) {
                  setExpiryError(
                    "Choose an invitation expiry in the future, or leave it empty for the default.",
                  );
                  return;
                }
                if (
                  chosen &&
                  event.booking_deadline &&
                  chosen.getTime() > new Date(event.booking_deadline).getTime()
                ) {
                  setExpiryError(
                    `Invitation expiry must be no later than booking closes: ${date(event.booking_deadline, event.timezone)} (${event.timezone}).`,
                  );
                  return;
                }
                setExpiryError("");
                make.mutate({
                  expires_at: chosen ? chosen.toISOString() : null,
                });
              }}
            >
              <Field
                label="Invitation expires · your device time"
                hint="Leave empty for the default, capped at the booking deadline."
              >
                <input
                  type="datetime-local"
                  value={expires}
                  max={
                    event.booking_deadline
                      ? localTime(
                          event.booking_deadline,
                          Intl.DateTimeFormat().resolvedOptions().timeZone,
                        )
                      : undefined
                  }
                  onChange={(e) => {
                    setExpires(e.target.value);
                    setExpiryError("");
                    make.reset();
                  }}
                />
              </Field>
              <Button pending={make.isPending} disabled={bookingClosed}>
                Create single-use invitation
              </Button>
              {expiryError && <Notice tone="error">{expiryError}</Notice>}
              {make.error && <ErrorPanel error={make.error} />}
            </form>
            {newInvite && (
              <Notice>
                <strong>Copy this link now. It is shown only here.</strong>
                <input
                  readOnly
                  value={newInvite}
                  onFocus={(e) => e.target.select()}
                  aria-label="New invitation link"
                />
                <Button
                  variant="secondary"
                  onClick={() => {
                    void navigator.clipboard?.writeText(newInvite);
                  }}
                >
                  Copy invitation
                </Button>
                <Button variant="quiet" onClick={() => setNewInvite("")}>
                  Hide link
                </Button>
              </Notice>
            )}
            {invitations.isPending ? (
              <Loading message="Getting your invitations ready…" />
            ) : invitations.error ? (
              <ErrorPanel error={invitations.error} />
            ) : (
              invitations.data?.items.map((i) => (
                <InvitationRow key={i.id} invitation={i} />
              ))
            )}
          </>
        )}
        {giftMode && (
          <>
            <h2 className="section-heading">A private little surprise.</h2>
            {gifts.isPending ? (
              <Loading />
            ) : gifts.error ? (
              <ErrorPanel error={gifts.error} />
            ) : (
              <>
                <Notice>
                  {gifts.data?.drawn_at
                    ? "Draw complete. Assignments cannot be changed."
                    : `${gifts.data?.eligible_count || 0} confirmed opted-in guests.`}
                </Notice>
                <p>
                  Enrollment closes{" "}
                  {date(event.gift_opt_in_deadline, event.timezone)}. You can
                  draw after {date(event.planned_draw_time, event.timezone)}.
                </p>
                <p>
                  Up to {money(event.gift_budget_paise)} per gift. You see
                  participation and status, not the assignment map.
                </p>
                {!gifts.data?.drawn_at && (
                  <Button
                    disabled={!event.gift_enabled || event.suspended}
                    onClick={() => setConfirm("draw")}
                  >
                    Review draw
                  </Button>
                )}
                {!!gifts.data?.withdrawal_count && (
                  <Notice tone="warning">
                    {gifts.data.withdrawal_count} withdrawal(s) need attention.
                    Arrange help manually at the gathering. There are no spare
                    collection codes or automatic reassignment.
                  </Notice>
                )}
              </>
            )}
            {draw.error && <ErrorPanel error={draw.error} />}
          </>
        )}
        {statsMode && (
          <>
            <h2 className="section-heading">How your circle is doing.</h2>
            <Notice>
              All financial values are simulated. Pilot platform and creation
              fees are zero.
            </Notice>
            {stats.isPending ? (
              <Loading />
            ) : stats.error ? (
              <ErrorPanel error={stats.error} />
            ) : (
              <div className="metric-grid">
                {Object.entries(stats.data || {})
                  .filter(([k]) =>
                    [
                      "confirmed_bookings",
                      "attendance",
                      "gift_participants",
                      "gross_ticket_value_paise",
                      "refunds_paise",
                      "organizer_proceeds_paise",
                    ].includes(k),
                  )
                  .map(([k, v]) => (
                    <div className="metric" key={k}>
                      <small>
                        {k.replaceAll("_", " ").replace(" paise", "")}
                      </small>
                      <strong>
                        {k.endsWith("paise") ? money(Number(v)) : String(v)}
                      </strong>
                    </div>
                  ))}
              </div>
            )}
          </>
        )}
        {confirm && (
          <Dialog
            title={
              confirm === "draw" ? "Draw names once?" : "Cancel this gathering?"
            }
            onClose={() => setConfirm(null)}
          >
            {confirm === "draw" ? (
              <>
                <p>
                  The server will use confirmed opted-in participants at the
                  moment the draw commits. You cannot reshuffle published
                  assignments.
                </p>
                {gifts.data?.eligible_count === 2 && (
                  <Notice tone="warning">
                    With two people, both can infer the giver’s identity.
                  </Notice>
                )}
                <Button
                  pending={draw.isPending}
                  onClick={() => draw.mutate(undefined)}
                >
                  Draw names once
                </Button>
              </>
            ) : (
              <>
                <p>
                  Release all holds, cancel confirmed bookings, record full
                  simulated refunds once, and notify affected guests.
                </p>
                <Field label="Reason shown to guests">
                  <textarea
                    required
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </Field>
                <Button
                  variant="danger"
                  disabled={!reason.trim()}
                  pending={cancel.isPending}
                  onClick={() => cancel.mutate({ reason })}
                >
                  Cancel and notify
                </Button>
                {cancel.error && <ErrorPanel error={cancel.error} />}
              </>
            )}
            <Button variant="quiet" onClick={() => setConfirm(null)}>
              Go back
            </Button>
            {draw.error && <ErrorPanel error={draw.error} />}
          </Dialog>
        )}
      </main>
    </ThemeScope>
  );
}
function locationOrigin() {
  return window.location.origin;
}
function GuestRow({ guest }: { guest: Guest }) {
  const [confirm, setConfirm] = useState(false),
    [reason, setReason] = useState("");
  const checkin = useAction(`/bookings/${guest.id}/check-in`, "POST", () =>
    setConfirm(false),
  );
  return (
    <div className="data-row">
      <div className="grow">
        <strong>{guest.display_name}</strong>
        <p>MC {guest.reference}</p>
        {guest.checked_in_at && <Badge>Checked in</Badge>}
      </div>
      {!guest.checked_in_at && (
        <Button variant="secondary" onClick={() => setConfirm(true)}>
          Check in
        </Button>
      )}
      {confirm && (
        <Dialog
          title={`Welcome ${guest.display_name}?`}
          onClose={() => setConfirm(false)}
        >
          <p>Compare MC {guest.reference} with their pass before confirming.</p>
          <Field label="Override reason · only if outside check-in window">
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </Field>
          <Button
            pending={checkin.isPending}
            onClick={() => checkin.mutate({ override_reason: reason || null })}
          >
            Confirm check-in
          </Button>
          {checkin.error && <ErrorPanel error={checkin.error} />}
        </Dialog>
      )}
    </div>
  );
}
function InvitationRow({ invitation: i }: { invitation: Invitation }) {
  const revoke = useAction(`/invitations/${i.id}`, "DELETE");
  return (
    <div className="data-row">
      <div className="grow">
        <strong>
          {i.redeemed
            ? "Redeemed"
            : i.revoked
              ? "Revoked"
              : "Unused invitation"}
        </strong>
        <p>Expires {date(i.expires_at)}</p>
        {revoke.error && <ErrorPanel error={revoke.error} />}
      </div>
      {!i.revoked && !i.redeemed && (
        <Button
          variant="quiet"
          pending={revoke.isPending}
          onClick={() => {
            if (window.confirm("Revoke this unused invitation?"))
              revoke.mutate(undefined);
          }}
        >
          Revoke
        </Button>
      )}
    </div>
  );
}
