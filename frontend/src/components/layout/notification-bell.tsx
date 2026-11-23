import { useCallback, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { BellIcon, CheckIcon, TagIcon } from "@/components/icons.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Button } from "@/components/ui/button.tsx";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog.tsx";
import { useToast } from "@/components/ui/toast.tsx";
import { api } from "@/lib/api.ts";
import { formatDateTime } from "@/lib/format.ts";
import { changeSummary, reminderLeadLabel, unreadLabel } from "@/lib/notifications.ts";
import type { NotificationFeedResponse } from "@/types/api.ts";

/**
 * The in-app notification panel. Nothing is pushed: the feed is recomputed by
 * the API each time it is opened, so there is no job and no stale inbox.
 */
export function NotificationBell() {
  const location = useLocation();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [feed, setFeed] = useState<NotificationFeedResponse["data"] | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await api<NotificationFeedResponse>("/me/notifications", { signal });
      setFeed(response.data);
      setUnread(response.data.unreadCount);
      return response.data;
    } catch {
      // A failed badge must never break the header.
      return null;
    }
  }, []);

  // Refresh on navigation: registering or cancelling changes the feed.
  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load, location.pathname]);

  useEffect(() => {
    if (!open) {
      return;
    }
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [open, load]);

  async function markSeen() {
    if (busy) {
      return;
    }
    setBusy(true);
    try {
      await api<void>("/me/notifications/seen", { method: "POST" });
      setUnread(0);
      setFeed((current) =>
        current ? { ...current, newEvents: [], changes: [], unreadCount: 0 } : current,
      );
      toast({ title: "Đã đánh dấu tất cả là đã đọc", variant: "success" });
    } catch {
      toast({ title: "Chưa đánh dấu được, thử lại sau.", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  }

  const isEmpty =
    !feed ||
    (feed.newEvents.length === 0 && feed.changes.length === 0 && feed.reminders.length === 0);
  const hasUnread = unread > 0;

  return (
    <>
      <div className="relative">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setOpen(true)}
          aria-label={`Thông báo. ${unreadLabel(unread)}.`}
          title={unreadLabel(unread)}
        >
          <BellIcon className="size-5" />
        </Button>
        {hasUnread ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-0.5 -top-0.5 flex min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold leading-4 text-primary-foreground"
          >
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
        <span className="sr-only" role="status" aria-atomic="true">
          {unreadLabel(unread)}
        </span>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Thông báo</DialogTitle>
            <DialogDescription>
              Thông báo trong ứng dụng, chỉ hiện khi bạn mở UITivity.
            </DialogDescription>
          </DialogHeader>

          {isEmpty ? (
            <div className="mt-5 space-y-3 rounded-card border border-dashed border-border p-5 text-center">
              <TagIcon className="mx-auto size-6 text-muted-foreground" />
              <p className="text-sm font-medium text-foreground">Chưa có thông báo nào</p>
              <p className="text-sm text-muted-foreground">
                Theo dõi chủ đề, câu lạc bộ hoặc khoa để nhận tin khi có sự kiện mới.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                <Button asChild variant="secondary" onClick={() => setOpen(false)}>
                  <Link to="/topics">Chọn chủ đề quan tâm</Link>
                </Button>
                <Button asChild variant="ghost" onClick={() => setOpen(false)}>
                  <Link to="/settings/notifications">Cài đặt nhắc lịch</Link>
                </Button>
              </div>
            </div>
          ) : (
            <div className="mt-5 space-y-5">
              {feed && feed.changes.length > 0 ? (
                <section aria-labelledby="notif-changes" className="space-y-2">
                  <h3 id="notif-changes" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Thay đổi từ ban tổ chức
                  </h3>
                  <ul className="space-y-2">
                    {feed.changes.map((change) => (
                      <li key={`change-${change.id}`}>
                        <Link
                          to={`/events/${change.event.id}`}
                          onClick={() => setOpen(false)}
                          className="block rounded-control border border-border p-3 transition-colors hover:bg-muted"
                        >
                          <span className="flex flex-wrap items-center gap-2">
                            <Badge variant={change.type === "CANCELLED" ? "destructive" : "warning"}>
                              {change.type === "CANCELLED" ? "Đã huỷ" : "Dời lịch"}
                            </Badge>
                            <span className="text-sm font-medium text-foreground">
                              {change.event.name}
                            </span>
                          </span>
                          <span className="mt-1 block text-sm text-muted-foreground">
                            {changeSummary(change)}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {feed && feed.newEvents.length > 0 ? (
                <section aria-labelledby="notif-new" className="space-y-2">
                  <h3 id="notif-new" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Sự kiện mới cho chủ đề bạn theo dõi
                  </h3>
                  <ul className="space-y-2">
                    {feed.newEvents.map((event) => (
                      <li key={`new-${event.id}`}>
                        <Link
                          to={`/events/${event.id}`}
                          onClick={() => setOpen(false)}
                          className="block rounded-control border border-border p-3 transition-colors hover:bg-muted"
                        >
                          <span className="block text-sm font-medium text-foreground">
                            {event.name}
                          </span>
                          <span className="mt-1 block text-sm text-muted-foreground">
                            {formatDateTime(event.startTime)} ·{" "}
                            {event.organizer.club?.name ?? event.organizer.department?.name ?? ""}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {feed && feed.reminders.length > 0 ? (
                <section aria-labelledby="notif-reminders" className="space-y-2">
                  <h3 id="notif-reminders" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Sắp diễn ra
                  </h3>
                  <ul className="space-y-2">
                    {feed.reminders.map((reminder) => (
                      <li key={`reminder-${reminder.registrationId}`}>
                        <Link
                          to="/tickets"
                          onClick={() => setOpen(false)}
                          className="block rounded-control border border-border p-3 transition-colors hover:bg-muted"
                        >
                          <span className="block text-sm font-medium text-foreground">
                            {reminder.event.name}
                          </span>
                          <span className="mt-1 block text-sm text-muted-foreground">
                            {formatDateTime(reminder.event.startTime)} ·{" "}
                            {reminderLeadLabel(reminder.startsInMs)}
                            {reminder.reminderNumber > 1
                              ? ` · Nhắc lần ${reminder.reminderNumber}`
                              : ""}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
            </div>
          )}

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
            <Button asChild variant="ghost" size="sm" onClick={() => setOpen(false)}>
              <Link to="/settings/notifications">Cài đặt nhắc lịch</Link>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={markSeen}
              disabled={busy || !hasUnread}
            >
              <CheckIcon className="size-4" />
              Đánh dấu đã đọc
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
