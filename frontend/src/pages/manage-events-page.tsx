import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState } from "@/components/common/empty-state.tsx";
import { ErrorState } from "@/components/common/error-state.tsx";
import { PageHeader } from "@/components/common/page-header.tsx";
import { EventStatusBadge } from "@/components/events/event-status-badge.tsx";
import { RescheduleDialog } from "@/components/events/reschedule-dialog.tsx";
import { CalendarIcon, MapPinIcon, ScanIcon } from "@/components/icons.tsx";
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
import { api } from "@/lib/api.ts";
import { useDocumentTitle } from "@/lib/use-document-title.ts";
import { messageForError } from "@/lib/error-messages.ts";
import { formatEventTime } from "@/lib/format.ts";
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

const GROUPS: { key: string; title: string; statuses: EventStatus[] }[] = [
  { key: "draft", title: "Nháp", statuses: ["DRAFT"] },
  { key: "published", title: "Đã công bố", statuses: ["PUBLISHED", "ONGOING", "ENDED"] },
  { key: "cancelled", title: "Đã huỷ", statuses: ["CANCELLED"] },
];

function ListSkeleton() {
  return (
    <div className="space-y-3" aria-hidden="true">
      {Array.from({ length: 3 }).map((_, index) => (
        <div key={index} className="space-y-3 rounded-card border border-border bg-card p-4">
          <Skeleton className="h-5 w-24 rounded-full" />
          <Skeleton className="h-5 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-4 w-2/5" />
        </div>
      ))}
    </div>
  );
}

export default function ManageEventsPage() {
  useDocumentTitle("Quản lý sự kiện");
  const { toast } = useToast();
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [reloadToken, setReloadToken] = useState(0);
  const [confirm, setConfirm] = useState<ConfirmAction | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<ManagedEvent | null>(null);
  const [busy, setBusy] = useState(false);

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

  const events = state.status === "ready" ? state.events : [];
  const organizers = state.status === "ready" ? state.organizers : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <PageHeader
          title="Quản lý sự kiện"
          description="Sự kiện của các đơn vị bạn phụ trách."
        />
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="secondary">
            <Link to="/scan">
              <ScanIcon />
              Quét QR
            </Link>
          </Button>
          {organizers.length > 0 ? (
            <Button asChild>
              <Link to="/manage/events/new">Tạo sự kiện</Link>
            </Button>
          ) : null}
        </div>
      </div>

      {state.status === "loading" ? <ListSkeleton /> : null}

      {state.status === "error" ? (
        <ErrorState
          message={state.message}
          onRetry={() => setReloadToken((token) => token + 1)}
        />
      ) : null}

      {state.status === "ready" && organizers.length === 0 ? (
        <div className="rounded-card border border-border bg-card p-4 text-sm text-muted-foreground">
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

      {state.status === "ready" && events.length > 0 ? (
        <div className="space-y-7">
          {GROUPS.map((group) => {
            const items = events.filter((event) => group.statuses.includes(event.status));
            if (items.length === 0) {
              return null;
            }

            return (
              <section key={group.key} className="space-y-3">
                <h2 className="text-sm font-semibold text-foreground">
                  {group.title}{" "}
                  <span className="font-normal text-muted-foreground">({items.length})</span>
                </h2>
                <ul className="space-y-3">
                  {items.map((event) => (
                    <li key={event.id}>
                      <article className="rounded-card border border-border bg-card p-4">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <EventStatusBadge status={event.status} />
                              <Badge variant="outline" className="max-w-48 truncate">
                                {event.organizer.name}
                              </Badge>
                            </div>

                            <h3 className="line-clamp-2 text-body font-semibold leading-snug tracking-tight text-foreground">
                              {event.name}
                            </h3>

                            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                              <CalendarIcon className="size-4 shrink-0" />
                              {formatEventTime(event.startTime, event.endTime)}
                            </p>
                            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                              <MapPinIcon className="size-4 shrink-0" />
                              <span className="truncate">{event.location}</span>
                            </p>

                            <p className="text-xs text-muted-foreground">
                              {event.registeredCount} đăng ký · {event.waitlistCount} chờ ·{" "}
                              {event.checkedInCount} điểm danh
                            </p>
                          </div>

                          <div className="flex flex-wrap gap-2 sm:shrink-0">
                            <Button asChild variant="secondary" className="px-3">
                              <Link to={`/events/${event.id}`}>Xem</Link>
                            </Button>

                            {event.status === "DRAFT" ? (
                              <>
                                <Button asChild variant="secondary" className="px-3">
                                  <Link to={`/manage/events/${event.id}/edit`}>Sửa</Link>
                                </Button>
                                <Button
                                  className="px-3"
                                  onClick={() => setConfirm({ kind: "publish", event })}
                                >
                                  Công bố
                                </Button>
                              </>
                            ) : null}

                            {(event.status === "PUBLISHED" || event.status === "ONGOING") &&
                            new Date(event.startTime).getTime() > Date.now() ? (
                              <Button
                                variant="secondary"
                                className="px-3"
                                onClick={() => setRescheduleTarget(event)}
                              >
                                Dời lịch
                              </Button>
                            ) : null}

                            {event.status === "PUBLISHED" || event.status === "ONGOING" ? (
                              <Button
                                variant="ghost"
                                className="px-3 text-destructive hover:bg-destructive-soft hover:text-destructive"
                                onClick={() => setConfirm({ kind: "cancel", event })}
                              >
                                Huỷ sự kiện
                              </Button>
                            ) : null}
                          </div>
                        </div>
                      </article>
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
