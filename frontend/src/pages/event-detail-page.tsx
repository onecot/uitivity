import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { EmptyState } from "@/components/common/empty-state.tsx";
import { ErrorState } from "@/components/common/error-state.tsx";
import { SlowServerNotice } from "@/components/common/slow-server-notice.tsx";
import { AddToCalendar, canAddToCalendar } from "@/components/events/add-to-calendar.tsx";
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
  LinkIcon,
  MapPinIcon,
  TicketIcon,
  UserIcon,
} from "@/components/icons.tsx";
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
import { ApiError, api } from "@/lib/api.ts";
import { useDocumentTitle } from "@/lib/use-document-title.ts";
import { useAuth } from "@/lib/auth-context.tsx";
import { subscribeCheckIn } from "@/lib/realtime.ts";
import { coverTint } from "@/lib/cover-tint.ts";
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
  EventAnnouncement,
  EventAnnouncementsResponse,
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
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]" aria-hidden="true">
      <div className="space-y-4">
        <Skeleton className="aspect-[16/9] w-full rounded-card sm:aspect-[21/9]" />
        <Skeleton className="h-8 w-3/4" />
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="h-40 w-full rounded-card" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
      </div>
      <Skeleton className="hidden h-72 w-full rounded-card lg:block" />
    </div>
  );
}

type Fact = { icon: ReactNode; label: string; value: ReactNode; wide?: boolean };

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
  const [announcements, setAnnouncements] = useState<EventAnnouncement[]>([]);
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
          } catch (ticketError) {
            if (ticketError instanceof DOMException && ticketError.name === "AbortError") {
              throw ticketError;
            }
            nextTicket = null;
            toast({
              title: "Không kiểm tra được trạng thái vé",
              description: "Vui lòng tải lại trang trước khi thao tác đăng ký.",
              variant: "destructive",
            });
          }
        }

        setEvent(detail.data);
        setChanges(detail.data.changes ?? []);
        setTicket(nextTicket);

        // Announcements are optional detail: a failure must not hide the event.
        try {
          const listed = await api<EventAnnouncementsResponse>(
            `/events/${eventId}/announcements`,
            { signal: controller.signal },
          );
          setAnnouncements(listed.data);
        } catch {
          setAnnouncements([]);
        }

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

  useEffect(() => {
    if (!authenticated || !user) {
      return;
    }
    return subscribeCheckIn((payload) => {
      if (payload.eventId !== eventId || payload.userId !== user.id) {
        return;
      }
      setTicket((current) =>
        current ? { ...current, checkedInAt: payload.checkedInAt } : current,
      );
      toast({
        title: "Điểm danh thành công",
        description:
          payload.pointsAwarded > 0
            ? `Đã ghi nhận +${payload.pointsAwarded} điểm rèn luyện.`
            : "Vé của bạn đã được điểm danh.",
        variant: "success",
      });
    });
  }, [authenticated, user, eventId, toast]);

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
      <div className="space-y-6 pb-40 md:pb-32 lg:pb-0">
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
  const partnerIsOrganizer = event.organizer.name === school.labels.externalPartnerUnit;
  const organizerLabel =
    partnerIsOrganizer && event.partnerName ? event.partnerName : event.organizer.name;
  const partnerLine =
    event.partnerName && !partnerIsOrganizer ? `Phối hợp: ${event.partnerName}` : null;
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
  const canAdd = canAddToCalendar(event.status);

  const facts: Fact[] = [
    {
      icon: <CalendarIcon className="size-4" />,
      label: "Thời gian",
      value: (
        <>
          {formatEventTime(event.startTime, event.endTime)}
          <span className="mt-0.5 block text-meta text-muted-foreground">
            Giờ Việt Nam (GMT+7)
          </span>
        </>
      ),
    },
    {
      icon: <MapPinIcon className="size-4" />,
      label: "Địa điểm",
      value: event.location,
    },
    ...(event.speaker
      ? [
          {
            icon: <UserIcon className="size-4" />,
            label: "Diễn giả",
            value: event.speaker,
          },
        ]
      : []),
    {
      icon: <TicketIcon className="size-4" />,
      label: "Hạn đăng ký",
      value: formatDateTime(event.registrationDeadline),
    },
    {
      icon: <AwardIcon className="size-4" />,
      label: school.labels.trainingPoints,
      value:
        (event.trainingPoints ?? 0) > 0 ? formatPoints(event.trainingPoints ?? 0) : "Không có",
    },
    ...(event.phase === "ENDED"
      ? []
      : [
          {
            icon: <UserIcon className="size-4" />,
            label: "Chỗ ngồi",
            value: (
              <>
                {event.seatsLeft === null
                  ? "Không giới hạn chỗ"
                  : formatSeats(event.seatsLeft, event.isFull)}
                <span className="mt-1 block text-meta tabular-nums text-muted-foreground">
                  {event.registeredCount ?? 0}/{event.capacity ?? "∞"} đã đăng ký
                  {(event.waitlistCount ?? 0) > 0
                    ? ` · ${event.waitlistCount} người chờ`
                    : ""}
                </span>
              </>
            ),
          },
        ]),
    ...(event.sourceUrl
      ? [
          {
            icon: <LinkIcon className="size-4" />,
            label: "Thông tin chi tiết",
            wide: true,
            value: (
              <>
                <a
                  href={event.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center font-medium text-primary underline-offset-4 hover:underline"
                >
                  Xem trên {sourceHost ?? "trang thông báo"}
                </a>
                {event.sourceCheckedAt ? (
                  <span className="mt-1 block text-meta text-muted-foreground">
                    Cập nhật lần cuối: {formatDate(event.sourceCheckedAt)}
                  </span>
                ) : null}
              </>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6 pb-40 md:pb-32 lg:pb-0">
      <SlowServerNotice />

      <Link
        to="/events"
        className="inline-flex min-h-11 items-center gap-1.5 rounded-control text-meta font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon className="size-4" />
        Sự kiện
      </Link>

      {/* Change banner stays above the two columns so it is never missed. */}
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

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <article className="min-w-0 space-y-6">
          <div className="relative overflow-hidden rounded-card">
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
            <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
              {event.status === "ONGOING" ? (
                <Badge variant="success">Đang diễn ra</Badge>
              ) : null}
              {event.status === "DRAFT" ? <Badge variant="warning">Bản nháp</Badge> : null}
              {event.status === "CANCELLED" ? (
                <Badge variant="destructive">Đã huỷ</Badge>
              ) : null}
            </div>
          </div>

          <header className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-caption font-semibold uppercase tracking-[0.18em] text-primary">
                {organizerLabel}
              </p>
              {event.visibility === "CLUB_MEMBERS" ? (
                <Badge variant="primary">Nội bộ CLB</Badge>
              ) : null}
            </div>
            <h1 className="mt-2 text-2xl font-semibold leading-tight tracking-tight text-foreground sm:text-4xl">
              {event.name}
            </h1>
            {partnerLine ? (
              <p className="mt-2 text-meta text-muted-foreground">{partnerLine}</p>
            ) : null}

            {event.tags.length > 0 ? (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                {event.tags.map((tag) => (
                  <Link
                    key={tag.id}
                    to={`/events?tag=${encodeURIComponent(tag.slug)}`}
                    className="inline-flex min-h-9 items-center rounded-full border border-border px-3 text-meta font-medium text-foreground hover:border-primary/40 hover:text-primary"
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
              <p className="mt-4 text-meta text-muted-foreground">
                <Link to="/topics" className="underline-offset-4 hover:text-foreground hover:underline">
                  Theo dõi chủ đề, câu lạc bộ hoặc khoa
                </Link>{" "}
                để nhận thông báo khi có sự kiện mới.
              </p>
            )}
          </header>

          <dl className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
            {facts.map((fact) => (
              <div
                key={fact.label}
                className={cn("min-w-0 border-t border-border pt-3", fact.wide && "sm:col-span-2")}
              >
                <dt className="flex items-start gap-2 text-caption font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  <span className="mt-0.5 shrink-0" aria-hidden="true">
                    {fact.icon}
                  </span>
                  {fact.label}
                </dt>
                <dd className="mt-1.5 min-w-0 pl-6 text-body text-foreground">{fact.value}</dd>
              </div>
            ))}
          </dl>

          <section aria-labelledby="event-about" className="border-t border-border pt-6">
            <h2
              id="event-about"
              className="text-caption font-semibold uppercase tracking-[0.18em] text-muted-foreground"
            >
              Nội dung sự kiện
            </h2>
            <p className="mt-3 whitespace-pre-line text-body leading-relaxed text-foreground">
              {event.description ?? "Ban tổ chức chưa thêm mô tả cho sự kiện này."}
            </p>
          </section>

          {announcements.length > 0 ? (
            <section aria-labelledby="event-announcements" className="border-t border-border pt-6">
              <h2
                id="event-announcements"
                className="text-caption font-semibold uppercase tracking-[0.18em] text-muted-foreground"
              >
                Thông báo từ ban tổ chức
              </h2>
              <ul className="mt-3 divide-y divide-border">
                {announcements.map((announcement) => (
                  <li key={announcement.id} className="py-3 first:pt-0 last:pb-0">
                    <p className="whitespace-pre-line text-body leading-relaxed text-foreground">
                      {announcement.message}
                    </p>
                    <p className="mt-1.5 text-meta text-muted-foreground">
                      {formatDateTime(announcement.createdAt)} · {announcement.author.name}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {canAdd ? (
            <div className="lg:hidden">
              <AddToCalendar
                event={event}
                registered={ticket?.status === "REGISTERED"}
                waitlisted={ticket?.status === "WAITLISTED"}
              />
            </div>
          ) : null}
        </article>

        <aside className="hidden lg:block">
          <div className="sticky top-24 space-y-8">
            <RegistrationPanel
              event={event}
              action={action}
              busy={busy}
              onRegister={handleRegister}
              onCancel={() => setCancelOpen(true)}
              onLogin={() => navigate("/login", { state: { from: location.pathname } })}
            />

            {canAdd ? (
              <AddToCalendar
                event={event}
                registered={ticket?.status === "REGISTERED"}
                waitlisted={ticket?.status === "WAITLISTED"}
              />
            ) : null}

            <OrganiserCard
              event={event}
              organizerLabel={organizerLabel}
              partnerLine={partnerLine}
            />
          </div>
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 border-t border-border bg-background/95 px-4 py-3 backdrop-blur md:bottom-0 lg:hidden [@media(max-height:500px)]:static [@media(max-height:500px)]:mt-6 [@media(max-height:500px)]:border-t-0 [@media(max-height:500px)]:px-0 [@media(max-height:500px)]:py-0">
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

/** Organiser identity card, with a link to the club page when there is one. */
function OrganiserCard({
  event,
  organizerLabel,
  partnerLine,
}: {
  event: ApiEvent;
  organizerLabel: string;
  partnerLine: string | null;
}) {
  const [logoFailed, setLogoFailed] = useState(false);
  const tint = coverTint(event.organizer.name);
  const isExternalPartner = event.organizer.name === school.labels.externalPartnerUnit;
  const showLogo = !isExternalPartner && Boolean(event.organizer.logoUrl) && !logoFailed;

  return (
    <section aria-labelledby="organizer-heading" className="space-y-3 border-t border-border pt-5">
      <h2
        id="organizer-heading"
        className="text-caption font-semibold uppercase tracking-[0.18em] text-muted-foreground"
      >
        Ban tổ chức
      </h2>

      <div className="mt-3 flex items-center gap-3">
        {showLogo ? (
          <img
            src={event.organizer.logoUrl ?? undefined}
            alt={`Logo ${organizerLabel}`}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setLogoFailed(true)}
            className="size-10 shrink-0 rounded-control border border-border bg-white object-contain p-1"
          />
        ) : (
          <span
            aria-hidden="true"
            className={cn(
              "flex size-10 shrink-0 items-center justify-center rounded-control text-base font-semibold",
              tint.bg,
              tint.text,
            )}
          >
            {organizerLabel.trim().charAt(0).toUpperCase()}
          </span>
        )}
        <div className="min-w-0">
          <p className="truncate text-body font-medium text-foreground">{organizerLabel}</p>
          {isExternalPartner ? (
            <p className="text-meta text-muted-foreground">Đối tác</p>
          ) : null}
        </div>
      </div>

      {partnerLine ? (
        <p className="mt-3 text-meta text-muted-foreground">{partnerLine}</p>
      ) : null}

      {event.organizer.type === "CLUB" ? (
        <Link
          to={`/clubs/${event.organizer.id}`}
          className="mt-2 inline-flex min-h-11 items-center rounded-control text-meta font-medium text-primary hover:underline"
        >
          Trang câu lạc bộ →
        </Link>
      ) : null}
    </section>
  );
}
