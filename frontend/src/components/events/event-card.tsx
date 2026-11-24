import { Link } from "react-router-dom";
import { CalendarIcon, MapPinIcon } from "@/components/icons.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { EventCover } from "@/components/events/event-cover.tsx";
import { formatDateTime, formatDayMonth, formatEventTime, formatPoints, formatSeats } from "@/lib/format.ts";
import { cn } from "@/lib/utils.ts";
import type { ApiEvent } from "@/types/api.ts";

/**
 * One card in the events grid. MANAGED events take registrations in UITivity;
 * LISTED events are curated public announcements, so they show no seat count.
 */
export function EventCard({ event }: { event: ApiEvent }) {
  const listed = event.listingType === "LISTED";
  const ended = event.phase === "ENDED";

  return (
    <Link
      to={`/events/${event.id}`}
      aria-label={`Xem chi tiết ${event.name}`}
      className={cn(
        "group block overflow-hidden rounded-card border border-border bg-card shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
        ended && "opacity-80",
      )}
    >
      <div className="relative aspect-[16/9] overflow-hidden">
        <EventCover
          coverUrl={event.coverUrl}
          name={event.name}
          organizerName={event.organizer.name}
        />
        <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
          <span className="flex flex-col items-center rounded-control bg-card/95 px-2 py-1 text-center shadow-sm backdrop-blur">
            <span className="text-sm font-semibold tabular-nums leading-none text-foreground">
              {formatDayMonth(event.startTime)}
            </span>
          </span>
          {ended ? <Badge variant="neutral">Đã diễn ra</Badge> : null}
          {event.status === "ONGOING" && !ended ? (
            <Badge variant="success">Đang diễn ra</Badge>
          ) : null}
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-5">
        <p className="truncate text-caption font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          {event.organizer.name}
        </p>

        <h2 className="line-clamp-2 text-body font-semibold leading-snug tracking-tight text-foreground group-hover:text-primary">
          {event.name}
        </h2>

        <div className="space-y-1 text-meta text-muted-foreground">
          <p className="flex items-center gap-1.5">
            <CalendarIcon className="size-4 shrink-0" />
            {listed ? formatDateTime(event.startTime) : formatEventTime(event.startTime, event.endTime)}
          </p>
          <p className="flex items-center gap-1.5">
            <MapPinIcon className="size-4 shrink-0" />
            <span className="truncate">{event.location}</span>
          </p>
        </div>

        <div className="mt-auto flex items-center justify-between gap-2 pt-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {event.trainingPoints !== null && event.trainingPoints > 0 ? (
              <Badge variant="primary">{formatPoints(event.trainingPoints)}</Badge>
            ) : null}
            {event.isFull !== null && event.seatsLeft !== null ? (
              <Badge variant={event.isFull ? "warning" : "success"}>
                {formatSeats(event.seatsLeft, event.isFull)}
              </Badge>
            ) : null}
          </div>
          <span aria-hidden="true" className="text-muted-foreground transition-transform group-hover:translate-x-1">
            →
          </span>
        </div>
      </div>
    </Link>
  );
}
