import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { EmptyState } from "@/components/common/empty-state.tsx";
import { ErrorState } from "@/components/common/error-state.tsx";
import { SlowServerNotice } from "@/components/common/slow-server-notice.tsx";
import { AddToCalendar } from "@/components/events/add-to-calendar.tsx";
import { EventCover } from "@/components/events/event-cover.tsx";
import { school } from "@/config/school.ts";
import {
  RegistrationPanel,
  type RegistrationAction,
  type ViewerTicket,
} from "@/components/events/registration-panel.tsx";
import {
  AlertIcon,
  ArrowLeftIcon,
  AwardIcon,
  CalendarIcon,
  MapPinIcon,
  TicketIcon,
  UserIcon,
} from "@/components/icons.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";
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
import { ApiError, api } from "@/lib/api.ts";
import { useDocumentTitle } from "@/lib/use-document-title.ts";
import { useAuth } from "@/lib/auth-context.tsx";
import { messageForError } from "@/lib/error-messages.ts";
import { changeSummary } from "@/lib/notifications.ts";
import { cn } from "@/lib/utils.ts";
import {
  formatDate,
  formatDateTime,
  formatEventTime,
  formatPoints,
  formatSeats,
} from "@/lib/format.ts";
import type {
  ApiEvent,
  EventChange,
  EventDetailResponse,
  MyRegistrationsResponse,
  RegistrationTicketResponse,
  User,
} from "@/types/api.ts";

type LoadState =
  | { status: "loading" }
  | { status: "ready" }
  | { status: "not-found" }
  | { status: "error"; message: string };

async function loadTicket(eventId: number, signal?: AbortSignal): Promise<ViewerTicket | null> {
  const response = await api<MyRegistrationsResponse>("/me/registrations", { signal });
  const registration = response.data.find((item) => item.event.id === eventId);

  if (!registration) {
    return null;
  }

  return {
    id: registration.id,
    status: registration.status,
    qrToken: registration.qrToken,
    waitlistPosition: registration.waitlistPosition,
    checkedInAt: registration.checkedInAt,
  };
}

function deriveAction(
  event: ApiEvent,
  ticket: ViewerTicket | null,
  authenticated: boolean,
  user: User | null,
): RegistrationAction {
  if (event.status === "CANCELLED") {
    return { kind: "closed", reason: "Sự kiện đã bị huỷ." };
  }

  const active = ticket && ticket.status !== "CANCELLED" ? ticket : null;
  if (active?.status === "REGISTERED") {
    return { kind: "registered", ticket: active };
  }
  if (active?.status === "WAITLISTED") {
    return { kind: "waitlisted", ticket: active };
  }

  if (event.status === "DRAFT") {
    return { kind: "closed", reason: "Sự kiện chưa được công bố." };
  }
  if (event.status === "ENDED") {
    return { kind: "closed", reason: "Sự kiện đã kết thúc." };
  }
  if (event.status === "ONGOING") {
    return { kind: "closed", reason: "Sự kiện đang diễn ra, không nhận đăng ký mới." };
  }
  if (new Date(event.registrationDeadline).getTime() <= Date.now()) {
    return { kind: "closed", reason: "Đã hết hạn đăng ký." };
  }
  if (!authenticated || !user) {
    return { kind: "login" };
  }
  if (user.role !== "STUDENT" || !user.studentProfile) {
    return { kind: "not-student" };
  }
  if (event.isFull) {
    return { kind: "waitlist" };
  }
  return { kind: "register" };
}

function DetailSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <Skeleton className="aspect-[16/9] w-full rounded-card sm:aspect-[21/9]" />
      <Skeleton className="h-8 w-3/4" />
      <Skeleton className="h-4 w-1/3" />
      <Skeleton className="h-28 w-full rounded-card" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-5/6" />
    </div>
  );
}

export default function EventDetailPage() {
  const { id } = useParams();
  const eventId = Number(id);
  const { status: authStatus, user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const { toast } = useToast();

  const authenticated = authStatus === "authenticated";
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [event, setEvent] = useState<ApiEvent | null>(null);
  const [changes, setChanges] = useState<EventChange[]>([]);
  const [ticket, setTicket] = useState<ViewerTicket | null>(null);
  const [busy, setBusy] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);
  const [posterState, setPosterState] = useState<"loading" | "ready" | "error">("loading");
  useDocumentTitle(event?.name ?? "Chi tiết sự kiện");

  useEffect(() => {
    if (!Number.isInteger(eventId) || eventId <= 0) {
      setState({ status: "not-found" });
      return;
    }

    const controller = new AbortController();
    setState({ status: "loading" });

    void (async () => {
      try {
        const detail = await api<EventDetailResponse>(`/events/${eventId}`, {
          signal: controller.signal,
        });

        let nextTicket: ViewerTicket | null = null;
        if (authenticated) {
          // The detail endpoint does not embed the viewer's ticket, so the
          // client joins it from the caller's registrations.
          try {
            nextTicket = await loadTicket(eventId, controller.signal);
          } catch {
            nextTicket = null;
          }
        }

        setEvent(detail.data);
        setChanges(detail.data.changes ?? []);
        setTicket(nextTicket);
        setState({ status: "ready" });
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        if (error instanceof ApiError && error.status === 404) {
          setState({ status: "not-found" });
          return;
        }
        setState({ status: "error", message: messageForError(error) });
      }
    })();

    return () => controller.abort();
  }, [eventId, authenticated, reloadToken]);

  async function refreshEvent() {
    try {
      const detail = await api<EventDetailResponse>(`/events/${eventId}`);
      setEvent(detail.data);
      setChanges(detail.data.changes ?? []);
    } catch {
      // Counts are cosmetic; the ticket state above is already updated.
    }
  }

  async function handleRegister() {
    if (busy) {
      return;
    }

    setBusy(true);
    try {
      const response = await api<RegistrationTicketResponse>(
        `/events/${eventId}/registrations`,
        { method: "POST" },
      );
      setTicket({ ...response.data, checkedInAt: null });

      if (response.data.status === "WAITLISTED") {
        toast({
          title: `Bạn đang ở vị trí chờ ${response.data.waitlistPosition ?? 1}`,
          description: "Bạn sẽ được nâng lên khi có người huỷ vé.",
        });
      } else {
        toast({
          title: "Đăng ký thành công",
          description: "Vé QR của bạn có trong mục Vé của tôi.",
          variant: "success",
        });
      }

      await refreshEvent();
    } catch (error) {
      toast({ title: messageForError(error), variant: "destructive" });

      // A 409 means the server knows a ticket already exists; resync instead of
      // guessing what the screen should show.
      if (error instanceof ApiError && error.status === 409) {
        try {
          setTicket(await loadTicket(eventId));
        } catch {
          // Keep the current ticket; the toast already explained the conflict.
        }
        await refreshEvent();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleCancel() {
    if (!ticket || busy) {
      return;
    }

    setBusy(true);
    try {
      await api<void>(`/registrations/${ticket.id}`, { method: "DELETE" });
      setTicket({ ...ticket, status: "CANCELLED", qrToken: null, waitlistPosition: null });
      setCancelOpen(false);
      toast({ title: "Đã huỷ đăng ký", variant: "success" });
      await refreshEvent();
    } catch (error) {
      toast({ title: messageForError(error), variant: "destructive" });
    } finally {
      setBusy(false);
    }
  }

  if (state.status === "loading") {
    return (
      <div className="mx-auto w-full max-w-5xl space-y-4 pb-40 lg:pb-0">
        <SlowServerNotice />
        <DetailSkeleton />
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div className="mx-auto w-full max-w-2xl py-8">
        <ErrorState message={state.message} onRetry={() => setReloadToken((n) => n + 1)} />
      </div>
    );
  }

  if (state.status === "not-found" || !event) {
    return (
      <div className="mx-auto w-full max-w-2xl py-8">
        <EmptyState
          icon={<CalendarIcon className="size-5" />}
          title="Không tìm thấy sự kiện"
          description="Sự kiện không tồn tại, chưa được công bố hoặc đã bị huỷ."
          action={
            <Button asChild variant="secondary">
              <Link to="/events">Về danh sách sự kiện</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const action = deriveAction(event, ticket, authenticated, user);
  const latestChange = changes[0] ?? null;
  const listed = event.listingType === "LISTED";
  const partnerIsOrganizer = listed && event.organizer.name === school.labels.externalPartnerUnit;
  const organizerLabel =
    partnerIsOrganizer && event.partnerName ? event.partnerName : event.organizer.name;
  const partnerLine =
    listed && event.partnerName && !partnerIsOrganizer
      ? `Phối hợp: ${event.partnerName}`
      : null;
  const sourceHost = (() => {
    if (!event.sourceUrl) {
      return null;
    }
    try {
      return new URL(event.sourceUrl).hostname;
    } catch {
      return null;
    }
  })();

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 pb-40 md:pb-32 lg:pb-0">
      <SlowServerNotice />

      <Link
        to="/events"
        className="inline-flex min-h-11 items-center gap-1.5 rounded-control text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon className="size-4" />
        Sự kiện
      </Link>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-5">
          <div className="relative overflow-hidden rounded-card border border-border">
            {!listed ? (
              <div className="aspect-[16/9] sm:aspect-[21/9]">
                <EventCover
                  coverUrl={event.coverUrl}
                  name={event.name}
                  organizerName={event.organizer.name}
                />
              </div>
            ) : (
              <>
                {/* The tint block holds the space while the poster loads and
                    stays as the fallback when it fails, so a broken image never
                    flashes its icon. */}
                {posterState !== "ready" ? (
                  <div className="aspect-[16/9] sm:aspect-[21/9]">
                    <EventCover
                      coverUrl={null}
                      name={event.name}
                      organizerName={event.organizer.name}
                    />
                  </div>
                ) : null}

                {event.coverUrl && posterState !== "error" ? (
                  <img
                    src={event.coverUrl}
                    alt={`Ảnh bìa ${event.name}`}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className={cn(
                      "bg-muted object-contain",
                      // The image keeps loading while invisible so a valid poster
                      // appears without a flash and a broken one never shows.
                      posterState === "ready"
                        ? "block max-h-[480px] w-full"
                        : "absolute inset-0 h-full w-full opacity-0",
                    )}
                    onLoad={() => setPosterState("ready")}
                    onError={() => setPosterState("error")}
                  />
                ) : null}
              </>
            )}
            <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
              {listed && event.phase === "ENDED" ? (
                <Badge variant="neutral">Đã diễn ra</Badge>
              ) : null}
              {event.status === "ONGOING" && (!listed || event.phase !== "ENDED") ? (
                <Badge variant="success">Đang diễn ra</Badge>
              ) : null}
              {event.status === "DRAFT" ? <Badge variant="warning">Bản nháp</Badge> : null}
              {event.status === "CANCELLED" ? (
                <Badge variant="destructive">Đã huỷ</Badge>
              ) : null}
            </div>
          </div>

          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {event.name}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Tổ chức bởi{" "}
              <span className="font-medium text-foreground">{organizerLabel}</span>
            </p>
            {partnerLine ? (
              <p className="mt-1 text-sm text-muted-foreground">{partnerLine}</p>
            ) : null}

            {event.tags.length > 0 ? (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {event.tags.map((tag) => (
                  <Link
                    key={tag.id}
                    to={`/events?tag=${encodeURIComponent(tag.slug)}`}
                    className="inline-flex min-h-9 items-center rounded-chip border border-border bg-card px-3 text-meta font-medium text-foreground transition-colors hover:bg-muted"
                  >
                    {tag.name}
                  </Link>
                ))}
                <Link
                  to="/topics"
                  className="inline-flex min-h-9 items-center rounded-chip px-2 text-meta text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                >
                  Theo dõi chủ đề để nhận thông báo
                </Link>
              </div>
            ) : (
              <p className="mt-3 text-meta text-muted-foreground">
                <Link to="/topics" className="underline-offset-4 hover:text-foreground hover:underline">
                  Theo dõi chủ đề, câu lạc bộ hoặc khoa
                </Link>{" "}
                để nhận thông báo khi có sự kiện mới.
              </p>
            )}
          </div>

          {latestChange ? (
            <div
              role="status"
              className={cn(
                "flex items-start gap-3 rounded-card border p-4 text-sm",
                latestChange.type === "CANCELLED"
                  ? "border-destructive/40 bg-destructive-soft text-destructive"
                  : "border-warning/40 bg-warning-soft text-warning",
              )}
            >
              <AlertIcon className="mt-0.5 size-4 shrink-0" />
              <div>
                <p className="font-medium">{changeSummary(latestChange)}</p>
                <p className="text-meta opacity-80">
                  Cập nhật {formatDateTime(latestChange.createdAt)}
                </p>
              </div>
            </div>
          ) : null}

          <dl className="grid gap-4 rounded-card border border-border bg-card p-5 sm:grid-cols-2">
            <div className="flex gap-3">
              <CalendarIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div>
                <dt className="text-xs text-muted-foreground">Thời gian</dt>
                <dd className="mt-0.5 text-sm text-foreground">
                  {listed
                    ? formatDateTime(event.startTime)
                    : formatEventTime(event.startTime, event.endTime)}
                </dd>
                {listed && event.phase === "ENDED" ? (
                  <dd className="mt-0.5 text-sm text-muted-foreground">Sự kiện đã diễn ra</dd>
                ) : null}
              </div>
            </div>

            <div className="flex gap-3">
              <MapPinIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div>
                <dt className="text-xs text-muted-foreground">Địa điểm</dt>
                <dd className="mt-0.5 text-sm text-foreground">{event.location}</dd>
              </div>
            </div>

            {event.speaker ? (
              <div className="flex gap-3">
                <UserIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <div>
                  <dt className="text-xs text-muted-foreground">Diễn giả</dt>
                  <dd className="mt-0.5 text-sm text-foreground">{event.speaker}</dd>
                </div>
              </div>
            ) : null}

            {!listed ? (
              <div className="flex gap-3">
                <TicketIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <div>
                  <dt className="text-xs text-muted-foreground">Hạn đăng ký</dt>
                  <dd className="mt-0.5 text-sm text-foreground">
                    {formatDateTime(event.registrationDeadline)}
                  </dd>
                </div>
              </div>
            ) : null}

            {!listed ? (
              <div className="flex gap-3">
                <AwardIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <div>
                  <dt className="text-xs text-muted-foreground">{school.labels.trainingPoints}</dt>
                  <dd className="mt-0.5 text-sm text-foreground">
                    {event.trainingPoints && event.trainingPoints > 0
                      ? formatPoints(event.trainingPoints)
                      : "Không có"}
                  </dd>
                </div>
              </div>
            ) : null}

            {!listed ? (
              <div className="flex gap-3">
                <UserIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <div>
                  <dt className="text-xs text-muted-foreground">Chỗ ngồi</dt>
                  <dd className="mt-0.5 text-sm text-foreground">
                    {event.seatsLeft === null || event.isFull === null
                      ? "Không giới hạn chỗ"
                      : formatSeats(event.seatsLeft, event.isFull)}{" "}
                    · {event.registeredCount ?? 0}/{event.capacity ?? "∞"} đã đăng ký
                    {(event.waitlistCount ?? 0) > 0 ? ` · ${event.waitlistCount} người chờ` : ""}
                  </dd>
                </div>
              </div>
            ) : null}

            {listed && event.sourceUrl ? (
              <div className="flex gap-3 sm:col-span-2">
                <CalendarIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0">
                  <dt className="text-xs text-muted-foreground">Nguồn</dt>
                  <dd className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                    <a
                      href={event.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center font-medium text-primary underline-offset-4 hover:underline"
                    >
                      {sourceHost ?? "Bài thông báo gốc"}
                    </a>
                    {event.sourceCheckedAt ? (
                      <span className="text-meta text-muted-foreground">
                        Cập nhật lần cuối: {formatDate(event.sourceCheckedAt)}
                      </span>
                    ) : null}
                  </dd>
                </div>
              </div>
            ) : null}
          </dl>

          <AddToCalendar
            event={event}
            registered={!listed && ticket?.status === "REGISTERED"}
            waitlisted={!listed && ticket?.status === "WAITLISTED"}
          />

          {listed ? (
            <div className="lg:hidden">
              <ListedPanel event={event} />
            </div>
          ) : null}

          <section className="rounded-card border border-border bg-card p-5">
            <h2 className="text-sm font-semibold text-foreground">Giới thiệu</h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
              {event.description ?? "Ban tổ chức chưa thêm mô tả cho sự kiện này."}
            </p>
          </section>


        </div>

        <aside className="hidden lg:block">
          <div className="sticky top-24">
            {listed ? (
              <ListedPanel event={event} />
            ) : (
              <RegistrationPanel
                event={event}
                action={action}
                busy={busy}
                onRegister={handleRegister}
                onCancel={() => setCancelOpen(true)}
                onLogin={() =>
                  navigate("/login", { state: { from: location.pathname } })
                }
              />
            )}
          </div>
        </aside>
      </div>

      {listed ? null : (
        <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 border-t border-border bg-background/95 px-4 py-3 backdrop-blur md:bottom-0 lg:hidden">
          <RegistrationPanel
            compact
            event={event}
            action={action}
            busy={busy}
            onRegister={handleRegister}
            onCancel={() => setCancelOpen(true)}
            onLogin={() => navigate("/login", { state: { from: location.pathname } })}
          />
        </div>
      )}

      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Huỷ đăng ký?</DialogTitle>
            <DialogDescription>
              {event.name}
              {ticket?.status === "REGISTERED"
                ? " — nếu bạn đang giữ chỗ, người đầu tiên trong danh sách chờ sẽ được nâng lên."
                : " — bạn sẽ rời khỏi danh sách chờ."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setCancelOpen(false)} disabled={busy}>
              Giữ đăng ký
            </Button>
            <Button variant="destructive" onClick={handleCancel} disabled={busy}>
              {busy ? "Đang huỷ…" : "Huỷ đăng ký"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/**
 * Actions for a LISTED event: registration happens on the official page, never
 * inside UITivity, so there is no ticket, waitlist, seat count or points here.
 */
function ListedPanel({ event }: { event: ApiEvent }) {
  const canRegister = event.phase !== "ENDED" && Boolean(event.registrationUrl);

  return (
    <Card>
      <CardContent className="space-y-3 p-5">
        <p className="text-sm text-muted-foreground">
          Việc đăng ký do đơn vị tổ chức quản lý.
        </p>

        {canRegister ? (
          <Button asChild className="w-full">
            <a
              href={event.registrationUrl ?? undefined}
              target="_blank"
              rel="noopener noreferrer"
            >
              Đăng ký tại trang chính thức
            </a>
          </Button>
        ) : null}

        {event.sourceUrl ? (
          <Button asChild variant="secondary" className="w-full">
            <a href={event.sourceUrl} target="_blank" rel="noopener noreferrer">
              Xem bài thông báo gốc
            </a>
          </Button>
        ) : null}

        {event.phase === "ENDED" ? (
          <p className="text-meta text-muted-foreground">Sự kiện đã diễn ra.</p>
        ) : null}
      </CardContent>
    </Card>
  );
}
