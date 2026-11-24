import { CalendarIcon } from "@/components/icons.tsx";
import { Button } from "@/components/ui/button.tsx";
import {
  buildGoogleCalendarUrl,
  downloadIcsFile,
  type CalendarEventInput,
} from "@/lib/add-to-calendar.ts";
import { cn } from "@/lib/utils.ts";
import type { EventStatus } from "@/types/api.ts";

/** An event can be saved to a calendar while it is published or running. */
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
    <section aria-label="Lưu vào lịch" className="space-y-3 border-t border-border pt-5">
      <h2 className="text-caption font-semibold uppercase tracking-[0.18em] text-muted-foreground">
        Lưu vào lịch
      </h2>

      <div className="flex flex-col gap-1">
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
          onClick={() => downloadIcsFile(event, window.location.origin)}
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
