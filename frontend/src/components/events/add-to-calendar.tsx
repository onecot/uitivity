import { CalendarIcon } from "@/components/icons.tsx";
import { Button } from "@/components/ui/button.tsx";
import {
  buildGoogleCalendarUrl,
  downloadIcsFile,
  type CalendarEventInput,
} from "@/lib/add-to-calendar.ts";
import { cn } from "@/lib/utils.ts";
import type { EventPhase, EventStatus, ListingType } from "@/types/api.ts";

/** Listed events have no stored end time; the same two hour estimate is used. */
const LISTED_DURATION_MS = 2 * 60 * 60 * 1000;

/**
 * A MANAGED event can be saved while it is open; a LISTED event only before it
 * happens, because its end time is an estimate.
 */
export function canAddToCalendar(
  status: EventStatus,
  listingType: ListingType = "MANAGED",
  phase: EventPhase = "UPCOMING",
): boolean {
  if (listingType === "LISTED") {
    return phase === "UPCOMING";
  }
  return status === "PUBLISHED" || status === "ONGOING";
}

type AddToCalendarProps = {
  event: CalendarEventInput & { status: EventStatus; listingType: ListingType; phase: EventPhase };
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
  if (!canAddToCalendar(event.status, event.listingType, event.phase)) {
    return null;
  }

  // The API stores an estimate for LISTED rows; the link uses the same rule.
  const calendarEvent =
    event.listingType === "LISTED"
      ? {
          ...event,
          endTime: new Date(new Date(event.startTime).getTime() + LISTED_DURATION_MS).toISOString(),
        }
      : event;
  const googleUrl = buildGoogleCalendarUrl(calendarEvent, window.location.origin);
  const buttonClass = registered ? "border-primary/40 text-primary" : undefined;

  if (compact) {
    return (
      <div className="flex flex-col gap-1">
        <Button asChild variant="secondary" className={cn("w-fit px-3", buttonClass)}>
          <a
            href={googleUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Thêm ${event.name} vào Google Calendar (mở tab mới)`}
          >
            <CalendarIcon />
            Google Calendar
          </a>
        </Button>
        {waitlisted ? (
          <p className="text-meta text-warning">
            Bạn đang ở danh sách chờ, chưa chắc chắn có chỗ.
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <section aria-label="Lưu vào lịch" className="rounded-card border border-border bg-card p-4">
      <h2 className="text-caption font-semibold uppercase tracking-[0.18em] text-muted-foreground">
        Lưu vào lịch
      </h2>

      <div className="mt-3 flex flex-col gap-1 sm:gap-2">
        <Button asChild variant="secondary" className={cn("justify-start", buttonClass)}>
          <a
            href={googleUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Thêm ${event.name} vào Google Calendar (mở tab mới)`}
          >
            <CalendarIcon />
            Thêm vào Google Calendar
          </a>
        </Button>

        <button
          type="button"
          onClick={() => downloadIcsFile(calendarEvent, window.location.origin)}
          className="inline-flex min-h-11 items-center rounded-control px-3 text-meta font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          Tải tệp lịch (.ics)
        </button>
      </div>

      {waitlisted ? (
        <p className="mt-1 text-meta text-warning">
          Bạn đang ở danh sách chờ, chưa chắc chắn có chỗ.
        </p>
      ) : null}
    </section>
  );
}
