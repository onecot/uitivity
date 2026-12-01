import { useEffect, useState } from "react";
import { ErrorState } from "@/components/common/error-state.tsx";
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
import { api } from "@/lib/api.ts";
import { messageForError } from "@/lib/error-messages.ts";
import { formatPoints } from "@/lib/format.ts";
import { subscribeCheckIn } from "@/lib/realtime.ts";
import type { EventReport } from "@/types/api.ts";

type ReportState =
  | { status: "loading" }
  | { status: "ready"; report: EventReport }
  | { status: "error"; message: string };

/** Quick numbers for one event; the CSV is the full attendee list. */
export function EventReportDialog({
  event,
  onOpenChange,
}: {
  event: { id: number; name: string } | null;
  onOpenChange: (open: boolean) => void;
}) {
  const [state, setState] = useState<ReportState>({ status: "loading" });
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    if (!event) {
      return;
    }

    const controller = new AbortController();
    setState({ status: "loading" });

    api<{ data: EventReport }>(`/events/${event.id}/report`, {
      signal: controller.signal,
    })
      .then((response) => setState({ status: "ready", report: response.data }))
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setState({ status: "error", message: messageForError(error) });
      });

    return () => controller.abort();
  }, [event, reloadToken]);

  useEffect(() => {
    if (!event) {
      return;
    }
    const targetEventId = event.id;
    return subscribeCheckIn((payload) => {
      if (payload.eventId !== targetEventId) {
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
          report: {
            ...current.report,
            checkedIn: nextCheckedIn,
            attendanceRate: nextRate,
            pointsAwarded: current.report.pointsAwarded + payload.pointsAwarded,
          },
        };
      });
    });
  }, [event]);

  const report = state.status === "ready" ? state.report : null;
  const rows = report
    ? [
        { label: "Đã đăng ký", value: report.registered },
        { label: "Danh sách chờ", value: report.waitlisted },
        { label: "Đã huỷ", value: report.cancelled },
        { label: "Sức chứa", value: report.capacity ?? "Không giới hạn" },
        { label: "Điểm danh", value: report.checkedIn },
        { label: "Tỉ lệ tham dự", value: `${report.attendanceRate}%` },
        { label: "Điểm đã cộng", value: formatPoints(report.pointsAwarded) },
      ]
    : [];

  return (
    <Dialog open={event !== null} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Báo cáo sự kiện</DialogTitle>
          <DialogDescription>{event?.name}</DialogDescription>
        </DialogHeader>

        {state.status === "loading" ? (
          <div className="mt-4 divide-y divide-border border-y border-border" aria-hidden="true">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="flex items-center justify-between gap-4 py-3">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-4 w-12" />
              </div>
            ))}
          </div>
        ) : null}

        {state.status === "error" ? (
          <div className="mt-4">
            <ErrorState
              message={state.message}
              onRetry={() => setReloadToken((token) => token + 1)}
            />
          </div>
        ) : null}

        {report ? (
          <dl className="mt-4 divide-y divide-border border-y border-border">
            {rows.map((row) => (
              <div key={row.label} className="flex items-baseline justify-between gap-4 py-3">
                <dt className="text-sm text-muted-foreground">{row.label}</dt>
                <dd className="text-sm font-semibold tabular-nums text-foreground">
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        ) : null}

        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Đóng
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
