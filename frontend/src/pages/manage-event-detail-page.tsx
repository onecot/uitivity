import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { EmptyState } from "@/components/common/empty-state.tsx";
import { ErrorState } from "@/components/common/error-state.tsx";
import { AnnouncementDialog } from "@/components/events/announcement-dialog.tsx";
import { EventManagersDialog } from "@/components/events/event-managers-dialog.tsx";
import { EventQrScanner } from "@/components/events/event-qr-scanner.tsx";
import { RescheduleDialog } from "@/components/events/reschedule-dialog.tsx";
import {
  ArrowLeftIcon,
  BellIcon,
  CalendarIcon,
  CheckIcon,
  DownloadIcon,
  LinkIcon,
  MapPinIcon,
  PencilIcon,
  TrashIcon,
  UsersIcon,
  XIcon,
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
import { Input } from "@/components/ui/input.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { EventStatusMark } from "@/components/ui/status-mark.tsx";
import { TextTabs } from "@/components/ui/text-tabs.tsx";
import { useToast } from "@/components/ui/toast.tsx";
import { AUTH_EXPIRED_EVENT, ApiError, api, getStoredToken, storeToken } from "@/lib/api.ts";
import { useAuth } from "@/lib/auth-context.tsx";
import { messageForError } from "@/lib/error-messages.ts";
import { formatDateTime, formatEventTime } from "@/lib/format.ts";
import { subscribeCheckIn } from "@/lib/realtime.ts";
import { useDocumentTitle } from "@/lib/use-document-title.ts";
import type {
  ApiEvent,
  EventAttendee,
  EventAttendeesResponse,
  EventDetailResponse,
  EventReport,
  EventReportResponse,
} from "@/types/api.ts";

type TabKey = "attendees" | "scan";
type StatusFilter = "all" | "REGISTERED" | "CHECKED_IN" | "WAITLISTED" | "CANCELLED";

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | {
      status: "ready";
      event: ApiEvent;
      attendees: EventAttendee[];
      report: EventReport;
    };

function attendeeBadge(row: EventAttendee) {
  if (row.status === "CANCELLED") {
    return <Badge variant="neutral">Đã huỷ</Badge>;
  }
  if (row.status === "WAITLISTED") {
    return (
      <Badge variant="warning">
        Chờ #{row.waitlistPosition ?? "?"}
      </Badge>
    );
  }
  if (row.checkedInAt) {
    return <Badge variant="success">Đã điểm danh</Badge>;
  }
  return <Badge variant="primary">Đã đăng ký</Badge>;
}

export default function ManageEventDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const eventId = Number(id);
  const { user } = useAuth();
  const { toast } = useToast();

  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [reloadToken, setReloadToken] = useState(0);
  const [tab, setTab] = useState<TabKey>("attendees");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [query, setQuery] = useState("");

  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [managersOpen, setManagersOpen] = useState(false);
  const [announceOpen, setAnnounceOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<EventAttendee | null>(null);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);

  useDocumentTitle(state.status === "ready" ? `Quản lý · ${state.event.name}` : "Quản lý sự kiện");

  useEffect(() => {
    if (!Number.isInteger(eventId) || eventId <= 0) {
      setState({ status: "error", message: "Sự kiện không hợp lệ." });
      return;
    }

    const controller = new AbortController();
    setState((current) => (current.status === "ready" ? current : { status: "loading" }));

    Promise.all([
      api<EventDetailResponse>(`/events/${eventId}`, { signal: controller.signal }),
      api<EventAttendeesResponse>(`/events/${eventId}/registrations`, {
        signal: controller.signal,
      }),
      api<EventReportResponse>(`/events/${eventId}/report`, { signal: controller.signal }),
    ])
      .then(([detail, attendees, report]) => {
        setState({
          status: "ready",
          event: detail.data,
          attendees: attendees.data,
          report: report.data,
        });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setState({ status: "error", message: messageForError(error) });
      });

    return () => controller.abort();
  }, [eventId, reloadToken]);

  useEffect(() => {
    if (!Number.isInteger(eventId) || eventId <= 0) {
      return;
    }
    return subscribeCheckIn((payload) => {
      if (payload.eventId !== eventId) {
        return;
      }
      setState((current) => {
        if (current.status !== "ready") {
          return current;
        }
        const nextCheckedIn = current.report.checkedIn + 1;
        const nextRate =
          current.report.registered > 0
            ? Math.round((nextCheckedIn / current.report.registered) * 100)
            : 0;
        return {
          status: "ready",
          event: current.event,
          attendees: current.attendees.map((row) =>
            row.id === payload.registrationId
              ? { ...row, checkedInAt: payload.checkedInAt }
              : row,
          ),
          report: {
            ...current.report,
            checkedIn: nextCheckedIn,
            attendanceRate: nextRate,
            pointsAwarded: current.report.pointsAwarded + payload.pointsAwarded,
          },
        };
      });
    });
  }, [eventId]);

  async function handlePublishOrCancel(action: "publish" | "cancel") {
    if (busy) return;
    setBusy(true);
    try {
      await api(`/events/${eventId}/${action}`, { method: "POST" });
      toast({
        title: action === "publish" ? "Đã công bố sự kiện" : "Đã huỷ sự kiện",
        variant: "success",
      });
      setPublishOpen(false);
      setCancelOpen(false);
      setReloadToken((n) => n + 1);
    } catch (error) {
      toast({ title: messageForError(error), variant: "destructive" });
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteEvent() {
    if (state.status !== "ready") return;
    setBusy(true);
    try {
      await api(`/events/${state.event.id}`, { method: "DELETE" });
      toast({ title: "Đã xoá sự kiện vĩnh viễn", variant: "success" });
      navigate("/manage/events");
    } catch (error) {
      toast({ title: messageForError(error), variant: "destructive" });
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveAttendee() {
    if (!removeTarget || busy) return;
    setBusy(true);
    try {
      await api(`/events/${eventId}/registrations/${removeTarget.id}`, { method: "DELETE" });
      toast({ title: `Đã xoá ${removeTarget.user.name} khỏi danh sách`, variant: "success" });
      setRemoveTarget(null);
      setReloadToken((n) => n + 1);
    } catch (error) {
      toast({ title: messageForError(error), variant: "destructive" });
    } finally {
      setBusy(false);
    }
  }

  async function handleExportCsv() {
    if (exporting || state.status !== "ready") return;
    const token = getStoredToken();
    if (!token) return;

    setExporting(true);
    try {
      const base = (import.meta.env.VITE_API_BASE_URL?.trim() || "/api/v1").replace(/\/$/, "");
      const response = await fetch(`${base}/events/${eventId}/registrations.csv`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.status === 401) {
        storeToken(null);
        window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT));
        throw new ApiError(401, "UNAUTHENTICATED", "Unauthenticated");
      }
      if (!response.ok) {
        throw new ApiError(response.status, "UNKNOWN_ERROR", "Export failed");
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `event-${eventId}-registrations.csv`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      toast({ title: "Đã tải danh sách CSV", variant: "success" });
    } catch (error) {
      toast({ title: messageForError(error), variant: "destructive" });
    } finally {
      setExporting(false);
    }
  }

  const backLink = (
    <Link
      to="/manage/events"
      className="inline-flex min-h-11 items-center gap-1.5 rounded-control text-meta font-medium text-muted-foreground hover:text-foreground"
    >
      <ArrowLeftIcon className="size-4" />
      Quản lý sự kiện
    </Link>
  );

  if (state.status === "loading") {
    return (
      <div className="space-y-6">
        {backLink}
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div className="space-y-4">
        {backLink}
        <ErrorState message={state.message} onRetry={() => setReloadToken((n) => n + 1)} />
      </div>
    );
  }

  const { event, attendees, report } = state;
  const canEdit = event.status !== "CANCELLED" && event.status !== "ENDED";
  const canReschedule =
    (event.status === "PUBLISHED" || event.status === "ONGOING") &&
    new Date(event.startTime).getTime() > Date.now();
  const canCancel = event.status === "PUBLISHED" || event.status === "ONGOING";
  const canDelete =
    user?.role === "ADMIN" || event.status === "DRAFT" || event.status === "CANCELLED";

  const needle = query.trim().toLowerCase();
  const filteredAttendees = attendees.filter((row) => {
    if (statusFilter === "CHECKED_IN" && !row.checkedInAt) return false;
    if (statusFilter === "REGISTERED" && (row.status !== "REGISTERED" || row.checkedInAt !== null)) {
      return false;
    }
    if (statusFilter === "WAITLISTED" && row.status !== "WAITLISTED") return false;
    if (statusFilter === "CANCELLED" && row.status !== "CANCELLED") return false;

    if (!needle) return true;
    return (
      row.user.name.toLowerCase().includes(needle) ||
      row.user.email.toLowerCase().includes(needle) ||
      (row.user.studentId?.toLowerCase().includes(needle) ?? false)
    );
  });

  return (
    <div className="space-y-6">
      {backLink}

      <header className="space-y-4 border-b border-border pb-4">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <EventStatusMark status={event.status} />
            {event.visibility === "CLUB_MEMBERS" ? (
              <Badge variant="primary">Nội bộ CLB</Badge>
            ) : null}
            <Badge variant="outline">{event.organizer.name}</Badge>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            {event.name}
          </h1>
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-meta text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <CalendarIcon className="size-3.5" />
              {formatEventTime(event.startTime, event.endTime)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPinIcon className="size-3.5" />
              {event.location}
            </span>
          </div>
        </div>

        <div aria-label="Công cụ quản lý sự kiện" className="flex flex-wrap items-center gap-2">
          <Button asChild variant="secondary" size="sm">
            <Link to={`/events/${event.id}`}>
              <LinkIcon className="size-3.5" />
              Trang công khai
            </Link>
          </Button>
          {canEdit ? (
            <Button
              asChild
              variant="secondary"
              size="sm"
              className="border-primary/30 bg-primary-soft text-primary hover:bg-primary/15"
            >
              <Link to={`/manage/events/${event.id}/edit`}>
                <PencilIcon className="size-3.5" />
                Chỉnh sửa
              </Link>
            </Button>
          ) : null}
          {event.status === "DRAFT" ? (
            <Button size="sm" onClick={() => setPublishOpen(true)}>
              <CheckIcon className="size-3.5" />
              Công bố
            </Button>
          ) : null}
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setAnnounceOpen(true)}
            className="border-primary/30 bg-primary-soft text-primary hover:bg-primary/15"
          >
            <BellIcon className="size-3.5" />
            Gửi thông báo
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setManagersOpen(true)}
            className="border-warning/30 bg-warning-soft text-warning hover:bg-warning/15"
          >
            <UsersIcon className="size-3.5" />
            Người quản lý
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => void handleExportCsv()}
            disabled={exporting}
            className="border-success/30 bg-success-soft text-success hover:bg-success/15"
          >
            <DownloadIcon className="size-3.5" />
            {exporting ? "Đang tải CSV…" : "Xuất CSV"}
          </Button>
          {canReschedule ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setRescheduleOpen(true)}
              className="border-warning/30 bg-warning-soft text-warning hover:bg-warning/15"
            >
              <CalendarIcon className="size-3.5" />
              Dời lịch
            </Button>
          ) : null}
          {canCancel ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setCancelOpen(true)}
              className="border-destructive/30 bg-destructive-soft text-destructive hover:bg-destructive/15"
            >
              <XIcon className="size-3.5" />
              Huỷ sự kiện
            </Button>
          ) : null}
          {canDelete ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setDeleteOpen(true)}
              className="border-destructive/30 bg-destructive-soft text-destructive hover:bg-destructive/15"
            >
              <TrashIcon className="size-3.5" />
              Xoá sự kiện
            </Button>
          ) : null}
        </div>
      </header>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-card border border-border bg-card p-3.5">
          <dt className="text-caption uppercase tracking-[0.18em] text-muted-foreground">
            Đã đăng ký
          </dt>
          <dd className="mt-1 text-xl font-bold tabular-nums text-foreground">
            {report.registered}
            {report.capacity ? ` / ${report.capacity}` : ""}
          </dd>
        </div>
        <div className="rounded-card border border-border bg-card p-3.5">
          <dt className="text-caption uppercase tracking-[0.18em] text-muted-foreground">
            Đã điểm danh
          </dt>
          <dd className="mt-1 text-xl font-bold tabular-nums text-success">
            {report.checkedIn} ({report.attendanceRate}%)
          </dd>
        </div>
        <div className="rounded-card border border-border bg-card p-3.5">
          <dt className="text-caption uppercase tracking-[0.18em] text-muted-foreground">
            Danh sách chờ
          </dt>
          <dd className="mt-1 text-xl font-bold tabular-nums text-foreground">
            {report.waitlisted}
          </dd>
        </div>
        <div className="rounded-card border border-border bg-card p-3.5">
          <dt className="text-caption uppercase tracking-[0.18em] text-muted-foreground">
            Điểm đã cộng
          </dt>
          <dd className="mt-1 text-xl font-bold tabular-nums text-foreground">
            {report.pointsAwarded}
          </dd>
        </div>
      </dl>

      <div className="border-b border-border">
        <TextTabs<TabKey>
          ariaLabel="Chức năng quản lý sự kiện"
          value={tab}
          onChange={setTab}
          items={[
            { value: "attendees", label: `Người tham gia (${attendees.length})` },
            { value: "scan", label: "Điểm danh QR" },
          ]}
        />
      </div>

      {tab === "scan" ? (
        <EventQrScanner
          eventId={event.id}
          onCheckedIn={() => setReloadToken((n) => n + 1)}
        />
      ) : (
        <section className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm theo tên, MSSV hoặc email…"
              aria-label="Tìm người tham gia"
              className="sm:max-w-xs"
            />
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ["all", "Tất cả"],
                  ["REGISTERED", "Chưa điểm danh"],
                  ["CHECKED_IN", "Đã điểm danh"],
                  ["WAITLISTED", "Danh sách chờ"],
                  ["CANCELLED", "Đã huỷ"],
                ] as const
              ).map(([key, label]) => (
                <Button
                  key={key}
                  type="button"
                  size="sm"
                  variant={statusFilter === key ? "default" : "secondary"}
                  onClick={() => setStatusFilter(key)}
                >
                  {label}
                </Button>
              ))}
            </div>
          </div>

          {filteredAttendees.length === 0 ? (
            <EmptyState
              icon={<UsersIcon className="size-5" />}
              title="Không có người tham gia"
              description={
                attendees.length === 0
                  ? "Chưa có sinh viên nào đăng ký sự kiện này."
                  : "Thử đổi từ khoá hoặc bộ lọc trạng thái."
              }
              action={
                attendees.length > 0 && (query.trim() !== "" || statusFilter !== "all") ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setQuery("");
                      setStatusFilter("all");
                    }}
                  >
                    Xóa bộ lọc
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <ul className="divide-y divide-border border-y border-border">
              {filteredAttendees.map((row) => (
                <li
                  key={row.id}
                  className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-body font-medium text-foreground">
                        {row.user.name}
                      </p>
                      {attendeeBadge(row)}
                    </div>
                    <p className="truncate text-meta tabular-nums text-muted-foreground">
                      {row.user.studentId ? `${row.user.studentId} · ` : ""}
                      {row.user.className ? `${row.user.className} · ` : ""}
                      {row.user.email}
                    </p>
                    {row.checkedInAt ? (
                      <p className="text-caption tabular-nums text-success">
                        Điểm danh lúc {formatDateTime(row.checkedInAt)}
                      </p>
                    ) : null}
                  </div>

                  {row.status !== "CANCELLED" && !row.checkedInAt ? (
                    <Button
                      variant="destructive-ghost"
                      size="sm"
                      onClick={() => setRemoveTarget(row)}
                    >
                      Xoá khỏi danh sách
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <RescheduleDialog
        event={rescheduleOpen ? event : null}
        onOpenChange={setRescheduleOpen}
        onDone={() => setReloadToken((n) => n + 1)}
      />
      <EventManagersDialog
        event={managersOpen ? event : null}
        onOpenChange={setManagersOpen}
      />
      <AnnouncementDialog
        event={announceOpen ? event : null}
        onOpenChange={setAnnounceOpen}
        onSent={() => setReloadToken((n) => n + 1)}
      />

      <Dialog open={publishOpen} onOpenChange={setPublishOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Công bố sự kiện?</DialogTitle>
            <DialogDescription>
              Sinh viên sẽ thấy và có thể đăng ký “{event.name}” ngay sau khi công bố.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setPublishOpen(false)} disabled={busy}>
              Chưa
            </Button>
            <Button onClick={() => void handlePublishOrCancel("publish")} disabled={busy}>
              {busy ? "Đang công bố…" : "Công bố"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Huỷ sự kiện?</DialogTitle>
            <DialogDescription>
              Sự kiện “{event.name}” sẽ đóng đăng ký và chuyển sang trạng thái đã huỷ.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setCancelOpen(false)} disabled={busy}>
              Giữ lại
            </Button>
            <Button
              variant="destructive"
              onClick={() => void handlePublishOrCancel("cancel")}
              disabled={busy}
            >
              {busy ? "Đang huỷ…" : "Huỷ sự kiện"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Xoá vĩnh viễn sự kiện?</DialogTitle>
            <DialogDescription>
              Thao tác này không thể hoàn tác. “{event.name}” cùng toàn bộ{" "}
              {report.registered + report.waitlisted} lượt đăng ký/chờ và lịch sử điểm rèn luyện
              liên quan sẽ bị xoá vĩnh viễn.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setDeleteOpen(false)} disabled={busy}>
              Giữ lại
            </Button>
            <Button
              variant="destructive"
              onClick={() => void handleDeleteEvent()}
              disabled={busy}
            >
              {busy ? "Đang xoá…" : "Xoá vĩnh viễn"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={removeTarget !== null} onOpenChange={(open) => !open && setRemoveTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Xoá người tham gia?</DialogTitle>
            <DialogDescription>
              Huỷ vé của {removeTarget?.user.name} khỏi “{event.name}”. Nếu có người đang chờ, hệ
              thống sẽ tự động đôn người đầu danh sách chờ lên thay thế.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setRemoveTarget(null)} disabled={busy}>
              Giữ lại
            </Button>
            <Button variant="destructive" onClick={() => void handleRemoveAttendee()} disabled={busy}>
              {busy ? "Đang xoá…" : "Xoá khỏi danh sách"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
