import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { EmptyState } from "@/components/common/empty-state.tsx";
import { ErrorState } from "@/components/common/error-state.tsx";
import { PageHeader } from "@/components/common/page-header.tsx";
import { PageBackdrop } from "@/components/layout/page-backdrop.tsx";
import { RegistrationStatusBadge } from "@/components/common/registration-status-badge.tsx";
import { AddToCalendar } from "@/components/events/add-to-calendar.tsx";
import { CalendarIcon, MapPinIcon, RefreshIcon, TicketIcon } from "@/components/icons.tsx";
import StarBorder from "@/components/reactbits/StarBorder/StarBorder.tsx";
import TearTicket from "@/components/reactbits/TearTicket/TearTicket.tsx";
import { canCancelTicket, canOpenQr } from "@/components/tickets/ticket-card.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Button } from "@/components/ui/button.tsx";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { useToast } from "@/components/ui/toast.tsx";
import { school } from "@/config/school.ts";
import { api } from "@/lib/api.ts";
import { useDocumentTitle } from "@/lib/use-document-title.ts";
import { useAuth } from "@/lib/auth-context.tsx";
import { messageForError } from "@/lib/error-messages.ts";
import { subscribeCheckIn } from "@/lib/realtime.ts";
import { formatDateTime, formatDayMonth, formatEventTime, formatTime } from "@/lib/format.ts";
import { useControlTheme } from "@/lib/use-control-theme.ts";
import type { MyRegistration, MyRegistrationsResponse } from "@/types/api.ts";

type LoadState =
  | { status: "loading" }
  | { status: "ready" }
  | { status: "error"; message: string };

type TicketGroup = { key: string; title: string; tickets: MyRegistration[] };

function sortByStart(a: MyRegistration, b: MyRegistration) {
  return new Date(a.event.startTime).getTime() - new Date(b.event.startTime).getTime();
}

/**
 * Three buckets the user can reason about: seats for events that have not ended,
 * waitlist entries, and everything already over (cancelled, attended, ended).
 */
function groupTickets(tickets: MyRegistration[]): TicketGroup[] {
  const now = Date.now();
  const upcoming: MyRegistration[] = [];
  const waiting: MyRegistration[] = [];
  const history: MyRegistration[] = [];

  for (const ticket of tickets) {
    if (ticket.status === "WAITLISTED") {
      waiting.push(ticket);
      continue;
    }
    if (
      ticket.status === "CANCELLED" ||
      ticket.checkedInAt !== null ||
      ticket.event.status === "ENDED" ||
      (ticket.event.endTime !== null && new Date(ticket.event.endTime).getTime() <= now)
    ) {
      history.push(ticket);
      continue;
    }
    upcoming.push(ticket);
  }

  upcoming.sort(sortByStart);
  waiting.sort(
    (a, b) =>
      (a.waitlistPosition ?? Number.MAX_SAFE_INTEGER) -
        (b.waitlistPosition ?? Number.MAX_SAFE_INTEGER) || sortByStart(a, b),
  );
  history.sort((a, b) => sortByStart(b, a));

  return [
    { key: "upcoming", title: "Sắp diễn ra", tickets: upcoming },
    { key: "waiting", title: "Danh sách chờ", tickets: waiting },
    { key: "history", title: "Đã huỷ / đã dùng", tickets: history },
  ].filter((group) => group.tickets.length > 0);
}

function SectionHeading({ title, count }: { title: string; count: number }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-border pb-2">
      <h2 className="text-caption font-semibold uppercase tracking-[0.18em] text-muted-foreground">
        {title}
      </h2>
      <span className="text-meta tabular-nums text-muted-foreground">{count}</span>
    </div>
  );
}

/** Date on the left, event in the middle, status on the right — a ledger row. */
function EventDate({ iso }: { iso: string }) {
  return (
    <span className="flex w-12 shrink-0 flex-col items-center">
      <span className="text-sm font-semibold tabular-nums text-foreground">{formatDayMonth(iso)}</span>
      <span className="text-caption tabular-nums text-muted-foreground">{formatTime(iso)}</span>
    </span>
  );
}

type TicketRowProps = {
  ticket: MyRegistration;
  onOpenQr: (ticket: MyRegistration) => void;
  onCancel: (ticket: MyRegistration) => void;
};

type TicketSize = { width: number; height: number; stubSize: number };

/**
 * TearTicket paints at fixed pixels, so the ticket switches size at the `sm`
 * breakpoint: 343px is the content width of a 375px phone.
 */
function useTicketSize(): TicketSize {
  const [wide, setWide] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(min-width: 640px)").matches,
  );

  useEffect(() => {
    const query = window.matchMedia("(min-width: 640px)");
    const update = () => setWide(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  return wide
    ? { width: 560, height: 320, stubSize: 176 }
    : { width: 343, height: 392, stubSize: 108 };
}

/**
 * Upcoming ticket: event, QR action and the calendar/cancel row in the body,
 * event meta on the stub. Tearing the stub is decoration — the QR button in the
 * body is the real entry point.
 */
function TicketStub({ ticket, onOpenQr, onCancel }: TicketRowProps) {
  const openable = canOpenQr(ticket);
  const cancellable = canCancelTicket(ticket);
  const theme = useControlTheme();
  const size = useTicketSize();
  const { event } = ticket;

  return (
    <TearTicket
      {...size}
      radius={12}
      rotate={0}
      tiltMax={4}
      background={theme.surface}
      stubBackground={theme.track}
      color={theme.ink}
      borderColor={theme.border}
      defaultTorn={false}
      ariaLabel={`Xé cuống vé ${event.name}`}
      stub={
        <div className="flex h-full flex-col items-center justify-center gap-1 px-3 text-center">
          <span className="text-caption font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Vé vào cửa
          </span>
          <span className="text-xl font-semibold tabular-nums tracking-tight text-foreground">
            {formatDayMonth(event.startTime)}
          </span>
          <span className="text-meta tabular-nums text-muted-foreground">
            {formatTime(event.startTime)}
          </span>
          <span className="mt-1 line-clamp-2 text-caption text-muted-foreground">
            {event.organizer.name}
          </span>
        </div>
      }
    >
      <div className="flex h-full flex-col p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          {event.status === "ONGOING" ? <Badge variant="success">Đang diễn ra</Badge> : null}
          {event.status === "CANCELLED" ? (
            <Badge variant="destructive">Sự kiện đã huỷ</Badge>
          ) : null}
        </div>

        <h3 className="mt-1 line-clamp-2 text-brand font-semibold leading-snug tracking-tight text-foreground">
          <Link
            to={`/events/${event.id}`}
            className="rounded-chip underline-offset-4 hover:text-primary hover:underline"
          >
            {event.name}
          </Link>
        </h3>

        <p className="mt-2 flex items-start gap-1.5 text-meta text-muted-foreground">
          <CalendarIcon className="mt-0.5 size-4 shrink-0" />
          <span>{formatEventTime(event.startTime, event.endTime)}</span>
        </p>
        <p className="mt-1 flex items-start gap-1.5 text-meta text-muted-foreground">
          <MapPinIcon className="mt-0.5 size-4 shrink-0" />
          <span className="min-w-0 truncate">{event.location}</span>
        </p>

        {openable ? (
          <div className="mt-3">
            <Button className="w-full sm:w-auto" onClick={() => onOpenQr(ticket)}>
              <TicketIcon />
              Xem mã QR
            </Button>
            <p className="mt-1 text-caption text-muted-foreground">Điểm danh tại cửa</p>
          </div>
        ) : (
          <p className="mt-3 text-meta text-muted-foreground">
            Vé chưa có mã QR. Làm mới sau khi bạn được nâng từ danh sách chờ.
          </p>
        )}

        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          {ticket.status === "REGISTERED" ? (
            <AddToCalendar
              event={event}
              registered
              compact
            />
          ) : (
            <span />
          )}
          {cancellable ? (
            <Button
              variant="ghost"
              size="sm"
              className="text-destructive hover:bg-destructive-soft hover:text-destructive"
              onClick={() => onCancel(ticket)}
            >
              Huỷ vé
            </Button>
          ) : null}
        </div>
      </div>
    </TearTicket>
  );
}

function WaitlistRow({ ticket, onCancel }: Pick<TicketRowProps, "ticket" | "onCancel">) {
  return (
    <li className="grid grid-cols-[auto_1fr_auto] items-center gap-3 py-4 sm:gap-5">
      <EventDate iso={ticket.event.startTime} />
      <span className="min-w-0">
        <span className="block truncate text-body font-medium text-foreground">
          {ticket.event.name}
        </span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-meta text-muted-foreground">
          <span className="truncate">{ticket.event.location}</span>
          <RegistrationStatusBadge
            status={ticket.status}
            waitlistPosition={ticket.waitlistPosition}
            checkedInAt={ticket.checkedInAt}
          />
        </span>
      </span>
      {canCancelTicket(ticket) ? (
        <Button
          variant="ghost"
          size="sm"
          className="shrink-0 text-muted-foreground hover:bg-destructive-soft hover:text-destructive"
          onClick={() => onCancel(ticket)}
        >
          Huỷ
        </Button>
      ) : null}
    </li>
  );
}

function historyBadge(ticket: MyRegistration) {
  if (ticket.status === "CANCELLED") {
    return <Badge variant="neutral">Đã huỷ</Badge>;
  }
  if (ticket.checkedInAt) {
    return <Badge variant="primary">Đã dùng vé</Badge>;
  }
  return <Badge variant="outline">Đã kết thúc</Badge>;
}

function HistoryRow({ ticket }: { ticket: MyRegistration }) {
  return (
    <li className="grid grid-cols-[auto_1fr_auto] items-center gap-3 py-4 sm:gap-5">
      <EventDate iso={ticket.event.startTime} />
      <span className="min-w-0">
        <span className="block truncate text-body font-medium text-muted-foreground">
          {ticket.event.name}
        </span>
        <span className="mt-0.5 block truncate text-meta text-muted-foreground">
          {ticket.checkedInAt
            ? `Điểm danh lúc ${formatDateTime(ticket.checkedInAt)}`
            : ticket.event.location}
        </span>
      </span>
      <span className="flex shrink-0 items-center">{historyBadge(ticket)}</span>
    </li>
  );
}

function TicketListSkeleton() {
  return (
    <div className="space-y-3" aria-hidden="true">
      {Array.from({ length: 3 }).map((_, index) => (
        <div key={index} className="flex rounded-card bg-card">
          <div className="flex-1 space-y-3 p-5">
            <Skeleton className="h-4 w-24 rounded-chip" />
            <Skeleton className="h-5 w-4/5" />
            <Skeleton className="h-4 w-2/3" />
          </div>
          <div className="hidden w-40 border-l border-dashed border-border p-5 sm:block">
            <Skeleton className="h-11 w-full rounded-control" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function TicketsPage() {
  useDocumentTitle("Vé của tôi");
  const { user } = useAuth();
  const { toast } = useToast();

  const [tickets, setTickets] = useState<MyRegistration[]>([]);
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [reloadToken, setReloadToken] = useState(0);
  const [selected, setSelected] = useState<MyRegistration | null>(null);
  const [cancelTarget, setCancelTarget] = useState<MyRegistration | null>(null);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: "loading" });

    api<MyRegistrationsResponse>("/me/registrations", { signal: controller.signal })
      .then((response) => {
        setTickets(response.data);
        setState({ status: "ready" });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setState({ status: "error", message: messageForError(error) });
      });

    return () => controller.abort();
  }, [reloadToken]);

  useEffect(() => {
    if (!user) {
      return;
    }
    return subscribeCheckIn((payload) => {
      if (payload.userId !== user.id) {
        return;
      }
      setTickets((current) =>
        current.map((item) =>
          item.id === payload.registrationId
            ? { ...item, checkedInAt: payload.checkedInAt }
            : item,
        ),
      );
      setSelected((current) =>
        current && current.id === payload.registrationId
          ? { ...current, checkedInAt: payload.checkedInAt }
          : current,
      );
      toast({
        title: "Điểm danh thành công",
        description:
          payload.pointsAwarded > 0
            ? `${payload.eventName} · +${payload.pointsAwarded} điểm rèn luyện`
            : payload.eventName,
        variant: "success",
      });
    });
  }, [user, toast]);

  async function confirmCancel() {
    if (!cancelTarget) {
      return;
    }

    setCancelling(true);
    try {
      await api<void>(`/registrations/${cancelTarget.id}`, { method: "DELETE" });
      toast({ title: "Đã huỷ vé", variant: "success" });
      setCancelTarget(null);
      setSelected(null);
      setReloadToken((token) => token + 1);
    } catch (error) {
      toast({ title: messageForError(error), variant: "destructive" });
    } finally {
      setCancelling(false);
    }
  }

  const groups = groupTickets(tickets);

  return (
    <div className="w-full space-y-8">
      <div className="flex items-start justify-between gap-4">
      <PageBackdrop />
        <PageHeader
          eyebrow="Sinh viên"
          title="Vé của tôi"
          description="Vé vào cửa, danh sách chờ và những suất đã qua."
        />
        <Button
          variant="ghost"
          className="shrink-0 px-3"
          onClick={() => setReloadToken((token) => token + 1)}
          aria-label="Làm mới danh sách vé"
        >
          <RefreshIcon />
          <span className="hidden sm:inline">Làm mới</span>
        </Button>
      </div>

      {state.status === "loading" ? <TicketListSkeleton /> : null}

      {state.status === "error" ? (
        <ErrorState
          message={state.message}
          onRetry={() => setReloadToken((token) => token + 1)}
        />
      ) : null}

      {state.status === "ready" && tickets.length === 0 ? (
        <EmptyState
          icon={<TicketIcon className="size-5" />}
          title="Bạn chưa đăng ký sự kiện nào"
          description="Chọn một sự kiện đang mở, giữ chỗ và nhận vé QR. Điểm rèn luyện được cộng sau khi điểm danh."
          action={
            <StarBorder
              as={Link}
              to="/events"
              color="#155eef"
              trailColor="#7c3aed"
              backgroundColor="#155eef"
              textColor="#ffffff"
              borderColor="rgba(255,255,255,0.28)"
              radius={8}
              thickness={1}
              duration={7}
              hover="brighten"
              className="px-3 text-sm"
            >
              Xem danh sách sự kiện
            </StarBorder>
          }
        />
      ) : null}

      {state.status === "ready" && groups.length > 0 ? (
        <div className="space-y-8">
          {groups.map((group) => (
            <section key={group.key} className="space-y-3">
              <SectionHeading title={group.title} count={group.tickets.length} />

              {group.key === "upcoming" ? (
                <ul className="space-y-3">
                  {group.tickets.map((ticket) => (
                    <li key={ticket.id}>
                      <TicketStub
                        ticket={ticket}
                        onOpenQr={setSelected}
                        onCancel={setCancelTarget}
                      />
                    </li>
                  ))}
                </ul>
              ) : (
                <ul className="divide-y divide-border border-b border-border">
                  {group.tickets.map((ticket) =>
                    group.key === "waiting" ? (
                      <WaitlistRow
                        key={ticket.id}
                        ticket={ticket}
                        onCancel={setCancelTarget}
                      />
                    ) : (
                      <HistoryRow key={ticket.id} ticket={ticket} />
                    ),
                  )}
                </ul>
              )}
            </section>
          ))}
        </div>
      ) : null}

      <Dialog open={selected !== null} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="max-w-sm">
          {selected ? (
            <>
              <DialogHeader>
                <DialogTitle className="pr-8">{selected.event.name}</DialogTitle>
                <DialogDescription>
                  {formatEventTime(selected.event.startTime, selected.event.endTime)} ·{" "}
                  {selected.event.location}
                </DialogDescription>
              </DialogHeader>

              <div className="mt-4 rounded-control border border-border bg-qr-paper p-3">
                {selected.qrToken ? (
                  <QRCodeSVG
                    value={selected.qrToken}
                    size={480}
                    level="M"
                    marginSize={2}
                    // CSS variables keep the QR on the same palette as the app.
                    fgColor="var(--color-qr-ink)"
                    bgColor="var(--color-qr-paper)"
                    className="h-auto w-full"
                    title={`Mã QR vé ${selected.event.name}`}
                  />
                ) : (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    Vé này chưa có mã QR. Tải lại sau khi bạn được nâng từ danh sách chờ.
                  </p>
                )}
              </div>

              <div className="mt-3 space-y-2 text-center">
                <p className="text-sm font-medium text-foreground">{user?.name}</p>
                {user?.studentProfile ? (
                  <p className="text-xs text-muted-foreground">
                    {school.labels.studentId} {user.studentProfile.studentId}
                  </p>
                ) : null}
                {selected.qrToken ? (
                  <div className="flex items-center justify-between gap-2 rounded-control border border-border bg-muted/50 px-3 py-2 text-left">
                    <code className="min-w-0 flex-1 select-all truncate font-mono text-xs text-foreground">
                      {selected.qrToken}
                    </code>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        void navigator.clipboard.writeText(selected.qrToken ?? "");
                        toast({ title: "Đã sao chép mã vé", variant: "success" });
                      }}
                    >
                      Sao chép
                    </Button>
                  </div>
                ) : null}
                <p className="text-xs text-muted-foreground">
                  Đưa mã này (hoặc sao chép mã) cho ban tổ chức tại cửa.
                </p>
              </div>

              <DialogFooter>
                <Button variant="secondary" onClick={() => setSelected(null)}>
                  Đóng
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={cancelTarget !== null} onOpenChange={(open) => !open && setCancelTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Huỷ vé?</DialogTitle>
            <DialogDescription>
              {cancelTarget?.event.name}
              {cancelTarget?.status === "REGISTERED"
                ? " — nếu bạn đang giữ chỗ, người đầu tiên trong danh sách chờ sẽ được nâng lên."
                : " — vé khỏi danh sách chờ và không thể hoàn tác."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setCancelTarget(null)} disabled={cancelling}>
              Giữ vé
            </Button>
            <Button variant="destructive" onClick={confirmCancel} disabled={cancelling}>
              {cancelling ? "Đang huỷ…" : "Huỷ vé"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
