import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { BellIcon, CheckIcon, TagIcon } from "@/components/icons.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Tooltip } from "@/components/ui/tooltip.tsx";
import { useToast } from "@/components/ui/toast.tsx";
import { api } from "@/lib/api.ts";
import { formatDateTime } from "@/lib/format.ts";
import { changeSummary, reminderLeadLabel, unreadLabel } from "@/lib/notifications.ts";
import type { NotificationFeedResponse } from "@/types/api.ts";

/**
 * The in-app notification panel: a drop-down under the bell, the way social
 * feeds do it. Nothing is pushed; the feed is recomputed by the API each time
 * the panel opens, so there is no job and no stale inbox.
 */
export function NotificationBell() {
  const location = useLocation();
  const { toast } = useToast();
  const containerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  // Anchored to the button, so the box always sits right under the bell on any
  // screen width instead of guessing with breakpoints.
  const [anchor, setAnchor] = useState({ top: 0, left: 0, width: 0 });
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

  // Refresh on navigation: registering or cancelling changes the feed. The
  // panel closes too, so a link inside it never leaves a stray box open.
  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    setOpen(false);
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

  // Drop-down behaviour: outside click and Escape close it, like a menu.
  useEffect(() => {
    if (!open) {
      return;
    }

    function onPointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (!open) {
      return;
    }

    function place() {
      const trigger = containerRef.current;
      if (!trigger) {
        return;
      }
      const rect = trigger.getBoundingClientRect();
      const width = Math.min(384, window.innerWidth - 24);
      const left = Math.min(Math.max(12, rect.right - width), window.innerWidth - width - 12);
      setAnchor({ top: rect.bottom + 8, left, width });
    }

    place();
    panelRef.current?.focus();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [open]);

  async function markSeen() {
    if (busy) {
      return;
    }
    setBusy(true);
    try {
      await api<void>("/me/notifications/seen", { method: "POST" });
      setUnread(0);
      setFeed((current) =>
        current ? { ...current, newEvents: [], changes: [], announcements: [], unreadCount: 0 } : current,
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
    (feed.newEvents.length === 0 &&
      feed.changes.length === 0 &&
      feed.announcements.length === 0 &&
      feed.reminders.length === 0);
  const hasUnread = unread > 0;

  return (
    <div className="relative" ref={containerRef}>
      <Tooltip content={unreadLabel(unread)} side="bottom">
        <span className="inline-flex">
          <Button
            variant="ghost"
            size="icon"
            className="relative size-11 md:size-9"
            onClick={() => setOpen((value) => !value)}
            aria-label={`Thông báo. ${unreadLabel(unread)}.`}
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-controls="notification-panel"
          >
            <BellIcon className="size-5" />
          </Button>
        </span>
      </Tooltip>
      {hasUnread ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-0.5 -top-0.5 flex min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold leading-4 text-white"
        >
          {unread > 9 ? "9+" : unread}
        </span>
      ) : null}
      <span className="sr-only" role="status" aria-atomic="true">
        {unreadLabel(unread)}
      </span>

      {open ? (
        <div
          id="notification-panel"
          ref={panelRef}
          role="dialog"
          aria-label="Thông báo"
          tabIndex={-1}
          style={{ top: anchor.top, left: anchor.left, width: anchor.width }}
          className="fixed z-50 flex max-h-[calc(100dvh-7rem)] flex-col overflow-hidden rounded-card border border-border bg-card shadow-lg outline-none sm:max-h-[28rem]"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
            <p className="text-sm font-semibold text-foreground">Thông báo</p>
            <Button
              variant="ghost"
              size="sm"
              onClick={markSeen}
              disabled={busy || !hasUnread}
              aria-label="Đánh dấu tất cả là đã đọc"
            >
              <CheckIcon className="size-4" />
              Đã đọc
            </Button>
          </div>

          <div className="flex-1 overflow-y-auto p-2">
            {isEmpty ? (
              <div className="space-y-2 rounded-control border border-dashed border-border p-5 text-center">
                <TagIcon className="mx-auto size-5 text-muted-foreground" />
                <p className="text-sm font-medium text-foreground">Chưa có thông báo nào</p>
                <p className="text-meta text-muted-foreground">
                  Theo dõi chủ đề, câu lạc bộ hoặc khoa để nhận tin khi có sự kiện mới.
                </p>
                <Button asChild variant="secondary" size="sm">
                  <Link to="/topics" onClick={() => setOpen(false)}>
                    Chọn chủ đề quan tâm
                  </Link>
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                {feed && feed.changes.length > 0 ? (
                  <section aria-labelledby="notif-changes" className="space-y-1">
                    <h3
                      id="notif-changes"
                      className="px-1 text-caption font-semibold uppercase tracking-wide text-muted-foreground"
                    >
                      Thay đổi từ ban tổ chức
                    </h3>
                    <ul>
                      {feed.changes.map((change) => (
                        <li key={`change-${change.id}`}>
                          <Link
                            to={`/events/${change.event.id}`}
                            onClick={() => setOpen(false)}
                            className="block rounded-control p-2 transition-colors hover:bg-muted"
                          >
                            <span className="flex flex-wrap items-center gap-2">
                              <Badge
                                variant={change.type === "CANCELLED" ? "destructive" : "warning"}
                              >
                                {change.type === "CANCELLED" ? "Đã huỷ" : "Dời lịch"}
                              </Badge>
                              <span className="text-sm font-medium text-foreground">
                                {change.event.name}
                              </span>
                            </span>
                            <span className="mt-1 block text-meta text-muted-foreground">
                              {changeSummary(change)}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null}

                {feed && feed.announcements.length > 0 ? (
                  <section aria-labelledby="notif-announcements" className="space-y-1">
                    <h3
                      id="notif-announcements"
                      className="px-1 text-caption font-semibold uppercase tracking-wide text-muted-foreground"
                    >
                      Thông báo từ ban tổ chức
                    </h3>
                    <ul>
                      {feed.announcements.map((announcement) => (
                        <li key={`announcement-${announcement.id}`}>
                          <Link
                            to={`/events/${announcement.event.id}`}
                            onClick={() => setOpen(false)}
                            className="block rounded-control p-2 transition-colors hover:bg-muted"
                          >
                            <span className="block text-sm font-medium text-foreground">
                              {announcement.event.name}
                            </span>
                            <span className="mt-1 line-clamp-2 block text-meta text-foreground/80">
                              {announcement.message}
                            </span>
                            <span className="mt-1 block text-meta text-muted-foreground">
                              {formatDateTime(announcement.createdAt)}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null}

                {feed && feed.newEvents.length > 0 ? (
                  <section aria-labelledby="notif-new" className="space-y-1">
                    <h3
                      id="notif-new"
                      className="px-1 text-caption font-semibold uppercase tracking-wide text-muted-foreground"
                    >
                      Sự kiện mới cho chủ đề bạn theo dõi
                    </h3>
                    <ul>
                      {feed.newEvents.map((event) => (
                        <li key={`new-${event.id}`}>
                          <Link
                            to={`/events/${event.id}`}
                            onClick={() => setOpen(false)}
                            className="block rounded-control p-2 transition-colors hover:bg-muted"
                          >
                            <span className="block text-sm font-medium text-foreground">
                              {event.name}
                            </span>
                            <span className="mt-1 block text-meta text-muted-foreground">
                              {formatDateTime(event.startTime)} ·{" "}
                              {event.organizer.club?.name ??
                                event.organizer.department?.name ??
                                ""}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null}

                {feed && feed.reminders.length > 0 ? (
                  <section aria-labelledby="notif-reminders" className="space-y-1">
                    <h3
                      id="notif-reminders"
                      className="px-1 text-caption font-semibold uppercase tracking-wide text-muted-foreground"
                    >
                      Sắp diễn ra
                    </h3>
                    <ul>
                      {feed.reminders.map((reminder) => (
                        <li key={`reminder-${reminder.registrationId}`}>
                          <Link
                            to="/tickets"
                            onClick={() => setOpen(false)}
                            className="block rounded-control p-2 transition-colors hover:bg-muted"
                          >
                            <span className="block text-sm font-medium text-foreground">
                              {reminder.event.name}
                            </span>
                            <span className="mt-1 block text-meta text-muted-foreground">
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
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-border px-3 py-1.5">
            <Button asChild variant="ghost" size="sm">
              <Link to="/settings/notifications" onClick={() => setOpen(false)}>
                Cài đặt nhắc lịch
              </Link>
            </Button>
            <span className="text-caption text-muted-foreground">Chỉ hiện trong ứng dụng</span>
          </div>
        </div>
      ) : null}
    </div>
  );
}
