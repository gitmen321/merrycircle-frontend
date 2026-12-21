import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Gift, LockKeyhole } from "lucide-react";
import { api, type Recipient } from "../../../packages/api-client/src/client";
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

type GiftStatus = {
  confirmed_seat: boolean;
  enabled: boolean;
  drawn_at: string | null;
  eligible_count: number;
  withdrawal_count: number;
  enrolled: boolean;
  withdrawn: boolean;
  interests: string[];
  hint: string;
  deadline: string | null;
  planned_draw_time: string | null;
  server_time: string;
};
const choices = [
  "Books",
  "Coffee",
  "Plants",
  "Music",
  "Art",
  "Baking",
  "Travel",
  "Games",
  "Stationery",
];
export function GiftsPage() {
  const { eventId } = useParams();
  const revealRequest = useRef<AbortController | null>(null);
  const eventQuery = useEvent(eventId);
  const query = useQuery({
    queryKey: ["gift-status", eventId],
    queryFn: () => api<GiftStatus>(`/events/${eventId}/gift-status`),
  });
  const [interests, setInterests] = useState<string[]>([]),
    [hint, setHint] = useState(""),
    [editing, setEditing] = useState(false),
    [privateResult, setPrivateResult] = useState<Recipient | null>(null),
    [revealPending, setRevealPending] = useState(false),
    [revealError, setRevealError] = useState<unknown>(null),
    [confirm, setConfirm] = useState<"leave" | "withdraw" | null>(null);
  const enroll = useAction(`/events/${eventId}/gift-enrollment`, "PUT", () => {
    setEditing(false);
    void query.refetch();
  });
  const leave = useAction(
    `/events/${eventId}/gift-enrollment`,
    "DELETE",
    () => {
      setConfirm(null);
      setPrivateResult(null);
      void query.refetch();
    },
  );
  const withdraw = useAction(
    `/events/${eventId}/gift-withdrawal`,
    "POST",
    () => {
      setConfirm(null);
      setPrivateResult(null);
      void query.refetch();
    },
  );
  useEffect(() => {
    if (query.data) {
      setInterests(query.data.interests);
      setHint(query.data.hint);
    }
  }, [query.data]);
  useEffect(() => {
    const clear = () => {
      if (document.hidden) {
        revealRequest.current?.abort();
        setPrivateResult(null);
      }
    };
    document.addEventListener("visibilitychange", clear);
    return () => document.removeEventListener("visibilitychange", clear);
  }, []);
  useEffect(() => {
    setPrivateResult(null);
    setRevealError(null);
    return () => revealRequest.current?.abort();
  }, [eventId]);
  async function reveal() {
    revealRequest.current?.abort();
    const controller = new AbortController();
    revealRequest.current = controller;
    setRevealPending(true);
    setRevealError(null);
    try {
      const result = await api<Recipient>(
        `/events/${eventId}/my-recipient`,
        "GET",
        undefined,
        undefined,
        controller.signal,
      );
      if (!controller.signal.aborted && !document.hidden)
        setPrivateResult(result);
    } catch (e) {
      if (!controller.signal.aborted) setRevealError(e);
    } finally {
      if (revealRequest.current === controller) setRevealPending(false);
    }
  }
  if (eventQuery.isPending || query.isPending)
    return (
      <main className="container narrow">
        <Loading />
      </main>
    );
  if (eventQuery.error || query.error)
    return (
      <main className="container narrow">
        <ErrorPanel
          error={eventQuery.error || query.error}
          retry={() => {
            void eventQuery.refetch();
            void query.refetch();
          }}
        />
      </main>
    );
  const event = eventQuery.data!,
    status = query.data!;
  const open =
    !status.drawn_at &&
    !!status.deadline &&
    new Date(status.deadline) > new Date(status.server_time) &&
    event.status === "PUBLISHED" &&
    !event.suspended;
  return (
    <ThemeScope theme={event.theme}>
      <main className="container narrow" tabIndex={-1}>
        <Back to={`/events/${eventId}`} label={event.title} />
        <div className="eyebrow">An optional little surprise</div>
        {!event.gift_enabled ? (
          <Notice>This gathering does not have a gift exchange.</Notice>
        ) : status.drawn_at && status.enrolled && !editing ? (
          <>
            {privateResult ? (
              <div className="recipient-card">
                <LockKeyhole size={20} style={{ margin: "0 auto" }} />
                <p className="eyebrow" style={{ marginTop: 18 }}>
                  Only you can see this
                </p>
                <div className="avatar">
                  {privateResult.display_name.slice(0, 1)}
                </div>
                <h1>{privateResult.display_name}</h1>
                <p>A few things they love</p>
                <div className="cluster" style={{ justifyContent: "center" }}>
                  {privateResult.interests.map((i) => (
                    <Badge key={i}>{i}</Badge>
                  ))}
                </div>
                <p style={{ marginTop: 23 }}>{privateResult.hint}</p>
                <p className="small">
                  Up to {money(privateResult.gift_budget_paise)} · bring a
                  wrapped gift on {date(event.starts_at, event.timezone)}.
                </p>
                {privateResult.recipient_withdrawn && (
                  <Notice tone="warning">
                    Your recipient has withdrawn. Pause any gift purchase. Ask
                    the host about manual intervention; there is no new
                    recipient.
                  </Notice>
                )}
                {privateResult.giver_withdrawn && (
                  <Notice tone="warning">
                    You withdrew from gifting. Your booking is separate.
                  </Notice>
                )}
              </div>
            ) : (
              <div className="gift-stage">
                <div className="eyebrow">{event.title}</div>
                <div className="gift-illustration" aria-hidden="true">
                  <span className="gift-bow" />
                </div>
                <h1>
                  Someone’s waiting
                  <br />
                  <em>for your surprise.</em>
                </h1>
                <p>Up to {money(event.gift_budget_paise)}</p>
                <Button
                  variant="secondary"
                  pending={revealPending}
                  onClick={reveal}
                >
                  Reveal my recipient <Gift size={18} />
                </Button>
                <p className="small" style={{ marginTop: 18 }}>
                  Open when you have a private moment.
                </p>
              </div>
            )}
            {revealError && <ErrorPanel error={revealError} />}
            <Button
              className="full"
              variant="quiet"
              style={{ marginTop: 20 }}
              onClick={() => setConfirm("withdraw")}
            >
              I can’t bring a gift
            </Button>
          </>
        ) : (
          <>
            <h1>
              {status.withdrawn
                ? "Your host has an update."
                : status.enrolled && !editing
                  ? "You’re in the draw."
                  : "What brings you joy?"}
            </h1>
            <p>
              {status.withdrawn
                ? "Your event booking is separate from gifting. The host handles any needed gift intervention manually."
                : status.enrolled && !editing
                  ? "Your giver stays a surprise. We’ll let you know when names are drawn."
                  : "A small gift can make the first hello easier. Share a few things you like; only your assigned giver sees them."}
            </p>
            {status.eligible_count === 2 && (
              <Notice tone="warning">
                With two people, each can infer who their giver is.
              </Notice>
            )}
            <p className="small">
              Gift budget up to {money(event.gift_budget_paise)}, separate from
              your ticket.
            </p>
            {!status.confirmed_seat && !status.enrolled && (
              <Notice>
                Confirm your event booking first, then join the optional gift
                exchange and add your interests. A held ticket is not a
                confirmed seat.
              </Notice>
            )}
            {open && status.confirmed_seat && (!status.enrolled || editing) ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  enroll.mutate({ interests, hint });
                }}
              >
                <div className="cluster" style={{ margin: "24px 0" }}>
                  {choices.map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={`chip ${interests.includes(c) ? "selected" : ""}`}
                      aria-pressed={interests.includes(c)}
                      onClick={() =>
                        setInterests((old) =>
                          old.includes(c)
                            ? old.filter((x) => x !== c)
                            : [...old, c],
                        )
                      }
                    >
                      {c}
                    </button>
                  ))}
                </div>
                <Field
                  label="A little hint · optional"
                  hint="No contact details or private addresses, please."
                >
                  <textarea
                    maxLength={500}
                    value={hint}
                    onChange={(e) => setHint(e.target.value)}
                  />
                </Field>
                <p className="small">
                  By joining you agree to bring a wrapped gift within the host’s
                  budget. The app cannot verify purchase prices.
                </p>
                <Button className="full" pending={enroll.isPending}>
                  {editing ? "Save my interests" : "Join the gift exchange"}
                </Button>
              </form>
            ) : status.enrolled ? (
              <>
                <Notice>
                  Host can draw after{" "}
                  {date(status.planned_draw_time, event.timezone)}. Enrollment
                  closes {date(status.deadline, event.timezone)}.
                </Notice>
                <p>{interests.join(", ")}</p>
                {open && (
                  <>
                    <Button
                      variant="secondary"
                      onClick={() => setEditing(true)}
                    >
                      Edit my interests
                    </Button>
                    <Button variant="quiet" onClick={() => setConfirm("leave")}>
                      Leave exchange
                    </Button>
                  </>
                )}
              </>
            ) : (
              !status.withdrawn &&
              !open && (
                <Notice>
                  Enrollment is closed. You can still attend with a confirmed
                  booking.
                </Notice>
              )
            )}
            {enroll.error && <ErrorPanel error={enroll.error} />}
          </>
        )}
        <p className="footer-note">
          Reveal yourself in person when you give your gift. There is no public
          reveal or direct messaging.
        </p>
        <Link className="inline-link" to="/bookings">
          My entry passes
        </Link>
        {confirm && (
          <Dialog
            title={
              confirm === "leave"
                ? "Leave the exchange?"
                : "Can’t bring a gift?"
            }
            onClose={() => setConfirm(null)}
          >
            <p>
              {confirm === "leave"
                ? "Your event booking remains confirmed."
                : "Your host will be notified. Everyone keeps their original assignment; your seat remains booked unless you cancel it separately."}
            </p>
            <Button
              pending={leave.isPending || withdraw.isPending}
              onClick={() =>
                confirm === "leave"
                  ? leave.mutate(undefined)
                  : withdraw.mutate(undefined)
              }
            >
              {confirm === "leave"
                ? "Leave exchange"
                : "Notify host and withdraw"}
            </Button>
            <Button variant="quiet" onClick={() => setConfirm(null)}>
              Keep my place
            </Button>
            {(leave.error || withdraw.error) && (
              <ErrorPanel error={leave.error || withdraw.error} />
            )}
          </Dialog>
        )}
      </main>
    </ThemeScope>
  );
}
