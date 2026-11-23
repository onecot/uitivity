import { Link } from "react-router-dom";
import { CalendarIcon, MapPinIcon } from "@/components/icons.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { EventCover } from "@/components/events/event-cover.tsx";
import { school } from "@/config/school.ts";
import { formatDateTime, formatEventTime, formatPoints, formatSeats } from "@/lib/format.ts";
import { cn } from "@/lib/utils.ts";
import type { ApiEvent } from "@/types/api.ts";

/**
 * One card in the events grid. MANAGED events take registrations in UITivity;
 * LISTED events are curated public announcements, so they show no seat count and
 * carry the "Thông tin tham khảo" label instead.
 */
export function EventCard({ event }: { event: ApiEvent }) {
  const listed = event.listingType === "LISTED";
  const ended = event.phase === "ENDED";

  return (
    <Link
      to={`/events/${event.id}`}
      aria-label={`Xem chi tiết ${event.name}${listed ? " (thông tin tham khảo)" : ""}`}
      className={cn(
        "group block overflow-hidden rounded-card border border-border bg-card transition-colors hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
        ended && "opacity-80",
      )}
    >
      <div className="relative aspect-[16/9] overflow-hidden">
        <EventCover
          coverUrl={event.coverUrl}
          name={event.name}
          organizerName={event.organizer.name}
        />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {listed ? (
            <Badge variant="outline">Thông tin tham khảo</Badge>
          ) : (
            <Badge variant="outline">{school.sampleEventLabel}</Badge>
          )}
          {ended ? <Badge variant="neutral">Đã diễn ra</Badge> : null}
          {event.status === "ONGOING" && !ended ? (
            <Badge variant="success">Đang diễn ra</Badge>
          ) : null}
        </div>
      </div>

      <div className="space-y-3 p-5">
        <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <CalendarIcon className="size-4 shrink-0" />
          {listed ? formatDateTime(event.startTime) : formatEventTime(event.startTime, event.endTime)}
        </p>

        <div>
          <h2 className="line-clamp-2 text-body font-semibold leading-snug tracking-tight text-foreground">
            {event.name}
          </h2>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
            <MapPinIcon className="size-4 shrink-0" />
            <span className="truncate">{event.location}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <Badge variant="outline" className="max-w-48 truncate">
            {event.organizer.name}
          </Badge>
          {listed ? null : <Badge variant="primary">Đăng ký trên UITivity</Badge>}
          {!listed && event.trainingPoints !== null && event.trainingPoints > 0 ? (
            <Badge variant="primary">{formatPoints(event.trainingPoints)}</Badge>
          ) : null}
          {!listed && event.isFull !== null && event.seatsLeft !== null ? (
            <Badge variant={event.isFull ? "warning" : "success"}>
              {formatSeats(event.seatsLeft, event.isFull)}
            </Badge>
          ) : null}
        </div>
      </div>
    </Link>
  );
}
