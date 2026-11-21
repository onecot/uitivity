import { Link } from "react-router-dom";
import { CalendarIcon, MapPinIcon } from "@/components/icons.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { EventCover } from "@/components/events/event-cover.tsx";
import { formatEventTime, formatPoints, formatSeats } from "@/lib/format.ts";
import type { ApiEvent } from "@/types/api.ts";

/** The whole card is the link to the detail screen. */
export function EventCard({ event }: { event: ApiEvent }) {
  return (
    <Link
      to={`/events/${event.id}`}
      aria-label={`Xem chi tiết ${event.name}`}
      className="group block overflow-hidden rounded-card border border-border bg-card transition-colors hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
    >
      <div className="relative aspect-[16/9] overflow-hidden">
        <EventCover
          coverUrl={event.coverUrl}
          name={event.name}
          organizerName={event.organizer.name}
        />
        {event.status === "ONGOING" ? (
          <span className="absolute left-3 top-3">
            <Badge variant="success">Đang diễn ra</Badge>
          </span>
        ) : null}
      </div>

      <div className="space-y-3 p-5">
        <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <CalendarIcon className="size-4 shrink-0" />
          {formatEventTime(event.startTime, event.endTime)}
        </p>

        <div>
          <h2 className="line-clamp-2 text-[15px] font-semibold leading-snug tracking-tight text-foreground">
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
          {event.trainingPoints > 0 ? (
            <Badge variant="primary">{formatPoints(event.trainingPoints)}</Badge>
          ) : null}
          <Badge variant={event.isFull ? "warning" : "success"}>
            {formatSeats(event.seatsLeft, event.isFull)}
          </Badge>
        </div>
      </div>
    </Link>
  );
}
