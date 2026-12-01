import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState } from "@/components/common/empty-state.tsx";
import { ErrorState } from "@/components/common/error-state.tsx";
import { PageHeader } from "@/components/common/page-header.tsx";
import { EventReportDialog } from "@/components/events/event-report-dialog.tsx";
import { EventManagersDialog } from "@/components/events/event-managers-dialog.tsx";
import { AnnouncementDialog } from "@/components/events/announcement-dialog.tsx";
import { RescheduleDialog } from "@/components/events/reschedule-dialog.tsx";
import { CalendarIcon, MapPinIcon, MoreVerticalIcon, ScanIcon } from "@/components/icons.tsx";
import StarBorder from "@/components/reactbits/StarBorder/StarBorder.tsx";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { EventStatusMark } from "@/components/ui/status-mark.tsx";
import { useToast } from "@/components/ui/toast.tsx";
import { ApiError, api, getStoredToken, storeToken, AUTH_EXPIRED_EVENT } from "@/lib/api.ts";
import { useDocumentTitle } from "@/lib/use-document-title.ts";
import { messageForError } from "@/lib/error-messages.ts";
import { formatDayMonth, formatTime } from "@/lib/format.ts";
import { subscribeCheckIn } from "@/lib/realtime.ts";
import { useDarkMode } from "@/lib/use-dark-mode.ts";
import { cn } from "@/lib/utils.ts";
import type {
  EventStatus,
  ManagedEvent,
  MyEventsResponse,
  MyOrganizer,
  MyOrganizersResponse,
} from "@/types/api.ts";

type LoadState =
  | { status: "loading" }
  | { status: "ready"; events: ManagedEvent[]; organizers: MyOrganizer[] }
  | { status: "error"; message: string };

type ConfirmAction = { kind: "publish" | "cancel"; event: ManagedEvent };

type StageKey = "all" | "draft" | "published" | "cancelled";

const GROUPS: { key: Exclude<StageKey, "all">; title: string; statuses: EventStatus[] }[] = [
  { key: "draft", title: "Nháp", statuses: ["DRAFT"] },
  { key: "published", title: "Đã công bố", statuses: ["PUBLISHED", "ONGOING", "ENDED"] },
  { key: "cancelled", title: "Đã huỷ", statuses: ["CANCELLED"] },
];

const FILTERS: { key: StageKey; label: string }[] = [
  { key: "all", label: "Tất cả" },
  { key: "draft", label: "Nháp" },
  { key: "published", label: "Đã công bố" },
  { key: "cancelled", label: "Đã huỷ" },
];

/** Same base the JSON client uses; the CSV download needs the raw response. */
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL?.trim() || "/api/v1").replace(
  /\/$/,
  "",
);

function ListSkeleton() {
  return (
    <div className="divide-y divide-border border-y border-border" aria-hidden="true">
      {Array.from({ length: 4 }).map((_, index) => (
        <div key={index} className="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-4 py-5">
          <Skeleton className="h-12 w-12" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-20 rounded-full" />
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}

function EventRow({
  event,
  exporting,
  onPublish,
  onCancel,
  onReschedule,
  onReport,
  onManagers,
  onAnnounce,
  onExportCsv,
}: {
  event: ManagedEvent;
  exporting: boolean;
  onPublish: () => void;
  onCancel: () => void;
  onReschedule: () => void;
  onReport: () => void;
  onManagers: () => void;
  onAnnounce: () => void;
  onExportCsv: () => void;
}) {
  const canReschedule =
    (event.status === "PUBLISHED" || event.status === "ONGOING") &&
    new Date(event.startTime).getTime() > Date.now();

  const stats = [
    { label: "Đăng ký", value: event.registeredCount ?? 0 },
    { label: "Chờ", value: event.waitlistCount ?? 0 },
    { label: "Điểm danh", value: event.checkedInCount },
  ];

  return (
    <article className="group grid grid-cols-[3.5rem_minmax(0,1fr)] gap-x-4 gap-y-3 py-5 sm:grid-cols-[4rem_minmax(0,1fr)_auto] sm:items-start sm:gap-x-6">
      <div className="flex flex-col">
        <span className="text-lg font-semibold leading-tight tabular-nums text-foreground">
          {formatDayMonth(event.startTime)}
        </span>
        <span className="mt-0.5 text-meta tabular-nums text-muted-foreground">
          {formatTime(event.startTime)}
        </span>
      </div>

      <div className="min-w-0 space-y-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <EventStatusMark status={event.status} />
          <Badge variant="outline" className="max-w-48 truncate">
            {event.organizer.name}
          </Badge>
        </div>

        <h3 className="line-clamp-2 text-body font-semibold leading-snug tracking-tight text-foreground">
          <Link to={`/events/${event.id}`} className="hover:text-primary">
            {event.name}
          </Link>
        </h3>

        <p className="flex items-center gap-1.5 text-meta text-muted-foreground">
          <MapPinIcon className="size-3.5 shrink-0" />
          <span className="truncate">{event.location}</span>
        </p>

        <dl className="flex flex-wrap gap-x-5 gap-y-1 pt-1">
          {stats.map((stat) => (
            <div key={stat.label} className="flex items-baseline gap-1.5">
              <dt className="text-caption uppercase tracking-wide text-muted-foreground">
                {stat.label}
              </dt>
              <dd className="text-sm font-semibold tabular-nums text-foreground">{stat.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="col-span-2 flex flex-wrap items-center gap-2 sm:col-auto sm:justify-end">
        <Button asChild variant="secondary" size="sm">
          <Link to={`/events/${event.id}`}>Xem</Link>
        </Button>

        {event.status === "DRAFT" ? (
          <>
            <Button asChild variant="secondary" size="sm">
              <Link to={`/manage/events/${event.id}/edit`}>Sửa</Link>
            </Button>
            <Button size="sm" onClick={onPublish}>
              Công bố
            </Button>
          </>
        ) : null}

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="secondary"
              size="icon"
              aria-label={`Thao tác khác cho ${event.name}`}
              className="size-8"
            >
              <MoreVerticalIcon className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {event.status === "PUBLISHED" || event.status === "ONGOING" ? (
              <DropdownMenuItem asChild>
                <Link to={`/manage/events/${event.id}/edit`}>Sửa sự kiện</Link>
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem onSelect={onReport}>Báo cáo</DropdownMenuItem>
            <DropdownMenuItem onSelect={onAnnounce}>Gửi thông báo</DropdownMenuItem>
            <DropdownMenuItem onSelect={onManagers}>Người quản lý</DropdownMenuItem>
            <DropdownMenuItem onSelect={onExportCsv} disabled={exporting}>
              {exporting ? "Đang tải CSV…" : "Xuất CSV"}
            </DropdownMenuItem>
            {canReschedule ? (
              <DropdownMenuItem onSelect={onReschedule}>Dời lịch</DropdownMenuItem>
            ) : null}
            {event.status === "PUBLISHED" || event.status === "ONGOING" ? (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem destructive onSelect={onCancel}>
                  Huỷ sự kiện
                </DropdownMenuItem>
              </>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </article>
  );
}

export default function ManageEventsPage() {
  useDocumentTitle("Quản lý sự kiện");
  const dark = useDarkMode();
  const { toast } = useToast();
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [reloadToken, setReloadToken] = useState(0);
  const [confirm, setConfirm] = useState<ConfirmAction | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<ManagedEvent | null>(null);
  const [reportTarget, setReportTarget] = useState<ManagedEvent | null>(null);
  const [managersTarget, setManagersTarget] = useState<ManagedEvent | null>(null);
  const [announcementTarget, setAnnouncementTarget] = useState<ManagedEvent | null>(null);
  const [exportingId, setExportingId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState<StageKey>("all");

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: "loading" });

    Promise.all([
      api<MyEventsResponse>("/me/events?limit=100", { signal: controller.signal }),
      api<MyOrganizersResponse>("/me/organizers", { signal: controller.signal }),
    ])
      .then(([events, organizers]) => {
        setState({ status: "ready", events: events.data, organizers: organizers.data });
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
    return subscribeCheckIn((payload) => {
      let matched = false;
      setState((current) => {
        if (current.status !== "ready") {
          return current;
        }
        const exists = current.events.some((ev) => ev.id === payload.eventId);
        if (!exists) {
          return current;
        }
        matched = true;
        return {
          ...current,
          events: current.events.map((ev) =>
            ev.id === payload.eventId
              ? { ...ev, checkedInCount: ev.checkedInCount + 1 }
              : ev,
          ),
        };
      });
      if (matched) {
        toast({
          title: `${payload.attendeeName} vừa check-in`,
          description: payload.eventName,
          variant: "success",
        });
      }
    });
  }, [toast]);

  async function handleConfirm() {
    if (!confirm || busy) {
      return;
    }

    setBusy(true);
    try {
      await api<{ data: unknown }>(`/events/${confirm.event.id}/${confirm.kind}`, {
        method: "POST",
      });
      toast({
        title: confirm.kind === "publish" ? "Đã công bố sự kiện" : "Đã huỷ sự kiện",
        variant: "success",
      });
      setConfirm(null);
      setReloadToken((token) => token + 1);
    } catch (error) {
      toast({ title: messageForError(error), variant: "destructive" });
    } finally {
      setBusy(false);
    }
  }

  async function handleExportCsv(event: ManagedEvent) {
    if (exportingId !== null) {
      return;
    }

    setExportingId(event.id);
    try {
      const token = getStoredToken();
      const response = await fetch(
        `${API_BASE_URL}/events/${event.id}/registrations.csv`,
        { headers: token ? { Authorization: `Bearer ${token}` } : {} },
      );

      if (!response.ok) {
        if (response.status === 401 && token) {
          storeToken(null);
          window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
        }
        const payload = (await response.json().catch(() => null)) as {
          error?: { code?: string; message?: string };
        } | null;
        throw new ApiError(
          response.status,
          payload?.error?.code ?? "UNKNOWN_ERROR",
          payload?.error?.message ?? "Request failed",
        );
      }

      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = `event-${event.id}-registrations.csv`;
      link.click();
      URL.revokeObjectURL(url);
      toast({ title: "Đã tải danh sách đăng ký", variant: "success" });
    } catch (error) {
      toast({ title: messageForError(error), variant: "destructive" });
    } finally {
      setExportingId(null);
    }
  }

  const events = state.status === "ready" ? state.events : [];
  const organizers = state.status === "ready" ? state.organizers : [];
  const countFor = (statuses?: EventStatus[]) =>
    statuses ? events.filter((event) => statuses.includes(event.status)).length : events.length;
  const visibleGroups = GROUPS.filter((group) => stage === "all" || group.key === stage);
  const visibleCount = visibleGroups.reduce(
    (total, group) => total + countFor(group.statuses),
    0,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <PageHeader
          eyebrow="Ban tổ chức"
          title="Quản lý sự kiện"
          description="Sự kiện của các đơn vị bạn phụ trách, xếp theo giai đoạn."
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="secondary">
            <Link to="/scan">
              <ScanIcon />
              Quét QR
            </Link>
          </Button>
          {organizers.length > 0 ? (
            <StarBorder
              as={Link}
              to="/manage/events/new"
              color={dark ? "#6f9bff" : "#155eef"}
              trailColor={dark ? "#a78bfa" : "#7c3aed"}
              backgroundColor="#155eef"
              textColor="#ffffff"
              borderColor={dark ? "rgba(255,255,255,0.18)" : "rgba(255,255,255,0.28)"}
              radius={8}
              thickness={1}
              duration={7}
              hover="brighten"
              className="px-3 text-sm"
            >
              Tạo sự kiện
            </StarBorder>
          ) : null}
        </div>
      </div>

      {state.status === "ready" ? (
        <div
          role="group"
          aria-label="Lọc theo giai đoạn"
          className="-mx-4 flex gap-1 overflow-x-auto border-b border-border px-4 sm:mx-0 sm:px-0"
        >
          {FILTERS.map((filter) => {
            const statuses = GROUPS.find((group) => group.key === filter.key)?.statuses;
            const active = stage === filter.key;
            return (
              <button
                key={filter.key}
                type="button"
                aria-pressed={active}
                onClick={() => setStage(filter.key)}
                className={cn(
                  "inline-flex shrink-0 items-baseline gap-1.5 border-b-2 px-3 pb-2.5 pt-2 text-sm font-medium transition-colors",
                  active
                    ? "border-primary text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {filter.label}
                <span className="text-meta tabular-nums text-muted-foreground">
                  {countFor(statuses)}
                </span>
              </button>
            );
          })}
        </div>
      ) : null}

      {state.status === "loading" ? <ListSkeleton /> : null}

      {state.status === "error" ? (
        <ErrorState
          message={state.message}
          onRetry={() => setReloadToken((token) => token + 1)}
        />
      ) : null}

      {state.status === "ready" && organizers.length === 0 ? (
        <div className="rounded-card border border-warning/40 bg-warning-soft p-4 text-sm text-warning">
          Bạn chưa được gán quản lý đơn vị nào. Liên hệ quản trị viên để được thêm vào
          CLB hoặc khoa trước khi tạo sự kiện.
        </div>
      ) : null}

      {state.status === "ready" && events.length === 0 ? (
        <EmptyState
          icon={<CalendarIcon className="size-5" />}
          title="Chưa có sự kiện nào"
          description="Sự kiện bạn tạo cho CLB hoặc khoa sẽ xuất hiện ở đây, kể cả bản nháp."
          action={
            organizers.length > 0 ? (
              <Button asChild>
                <Link to="/manage/events/new">Tạo sự kiện đầu tiên</Link>
              </Button>
            ) : null
          }
        />
      ) : null}

      {state.status === "ready" && events.length > 0 && visibleCount === 0 ? (
        <div className="border-y border-border py-8 text-center">
          <p className="text-sm text-muted-foreground">Chưa có sự kiện ở giai đoạn này.</p>
          <Button variant="secondary" size="sm" className="mt-3" onClick={() => setStage("all")}>
            Xem tất cả sự kiện
          </Button>
        </div>
      ) : null}

      {state.status === "ready" && visibleCount > 0 ? (
        <div className="space-y-8">
          {visibleGroups.map((group) => {
            const items = events.filter((event) => group.statuses.includes(event.status));
            if (items.length === 0) {
              return null;
            }

            return (
              <section key={group.key} aria-labelledby={`stage-${group.key}`}>
                <div className="flex items-baseline justify-between gap-3 border-b border-border pb-2">
                  <h2
                    id={`stage-${group.key}`}
                    className="text-caption font-semibold uppercase tracking-[0.18em] text-muted-foreground"
                  >
                    {group.title}
                  </h2>
                  <span className="text-meta tabular-nums text-muted-foreground">
                    {items.length} sự kiện
                  </span>
                </div>
                <ul className="divide-y divide-border">
                  {items.map((event) => (
                    <li key={event.id}>
                      <EventRow
                        event={event}
                        exporting={exportingId === event.id}
                        onPublish={() => setConfirm({ kind: "publish", event })}
                        onCancel={() => setConfirm({ kind: "cancel", event })}
                        onReschedule={() => setRescheduleTarget(event)}
                        onReport={() => setReportTarget(event)}
                        onManagers={() => setManagersTarget(event)}
                        onAnnounce={() => setAnnouncementTarget(event)}
                        onExportCsv={() => handleExportCsv(event)}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      ) : null}

      <RescheduleDialog
        event={rescheduleTarget}
        onOpenChange={(open) => !open && setRescheduleTarget(null)}
        onDone={() => {
          setRescheduleTarget(null);
          setReloadToken((token) => token + 1);
        }}
      />

      <EventReportDialog
        event={reportTarget}
        onOpenChange={(open) => !open && setReportTarget(null)}
      />

      <EventManagersDialog
        event={managersTarget}
        onOpenChange={(open) => !open && setManagersTarget(null)}
      />

      <AnnouncementDialog
        event={announcementTarget}
        onOpenChange={(open) => !open && setAnnouncementTarget(null)}
        onSent={() => {
          setAnnouncementTarget(null);
          setReloadToken((token) => token + 1);
        }}
      />

      <Dialog open={confirm !== null} onOpenChange={(open) => !open && setConfirm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {confirm?.kind === "publish" ? "Công bố sự kiện?" : "Huỷ sự kiện?"}
            </DialogTitle>
            <DialogDescription>
              {confirm?.event.name}
              {confirm?.kind === "publish"
                ? " — sau khi công bố, sự kiện hiển thị công khai và không sửa được nữa."
                : " — sự kiện sẽ ngừng nhận đăng ký và không thể hoàn tác."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setConfirm(null)} disabled={busy}>
              {confirm?.kind === "publish" ? "Để sau" : "Giữ nguyên"}
            </Button>
            <Button
              variant={confirm?.kind === "cancel" ? "destructive" : "default"}
              onClick={handleConfirm}
              disabled={busy}
            >
              {busy
                ? "Đang xử lý…"
                : confirm?.kind === "publish"
                  ? "Công bố"
                  : "Huỷ sự kiện"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
