import { CalendarIcon } from "@/components/icons.tsx";
import { Button } from "@/components/ui/button.tsx";
import {
  buildGoogleCalendarUrl,
  downloadIcsFile,
  type CalendarEventInput,
} from "@/lib/add-to-calendar.ts";
import { cn } from "@/lib/utils.ts";
import type { EventStatus } from "@/types/api.ts";

/** Only events that have not been called off or finished can be saved. */
export function canAddToCalendar(status: EventStatus): boolean {
  return status === "PUBLISHED" || status === "ONGOING";
}

type AddToCalendarProps = {
  event: CalendarEventInput & { status: EventStatus };
  /** A registered viewer gets a slightly stronger button. */
  registered?: boolean;
  /** Waitlisted viewers see the same button plus a caution line. */
  waitlisted?: boolean;
  /** Small variant for the ticket card: Google link only. */
  compact?: boolean;
};

export function AddToCalendar({
  event,
  registered = false,
  waitlisted = false,
  compact = false,
}: AddToCalendarProps) {
  if (!canAddToCalendar(event.status)) {
    return null;
  }

  const googleUrl = buildGoogleCalendarUrl(event, window.location.origin);
  const buttonClass = registered ? "border-primary/40 text-primary" : undefined;

  return (
    <div className={cn("flex flex-col gap-1", compact ? "items-start" : "items-start")}>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          asChild
          variant="secondary"
          className={cn(buttonClass, compact && "px-3")}
        >
          <a
            href={googleUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Thêm ${event.name} vào Google Calendar (mở tab mới)`}
          >
            <CalendarIcon />
            {compact ? "Google Calendar" : "Thêm vào Google Calendar"}
          </a>
        </Button>

        {compact ? null : (
          <button
            type="button"
            onClick={() => downloadIcsFile(event, window.location.origin)}
            className="inline-flex min-h-11 items-center rounded-control px-1 text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
          >
            Tệp lịch (.ics)
          </button>
        )}
      </div>

      {waitlisted ? (
        <p className="text-meta text-warning">
          Bạn đang ở danh sách chờ, chưa chắc chắn có chỗ.
        </p>
      ) : null}
    </div>
  );
}
