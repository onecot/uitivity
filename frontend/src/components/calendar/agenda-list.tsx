import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge.tsx";
import { school } from "@/config/school.ts";
import { dayHeading, hasEnded } from "@/lib/calendar.ts";
import { formatSeats, formatTime } from "@/lib/format.ts";
import { cn } from "@/lib/utils.ts";
import type { ApiEvent } from "@/types/api.ts";

type AgendaListProps = {
  days: Map<string, ApiEvent[]>;
};

/** Narrow screens get a vertical agenda instead of a seven-column grid. */
export function AgendaList({ days }: AgendaListProps) {
  const dayKeys = [...days.keys()].sort();

  return (
    <div className="space-y-6 md:hidden">
      {dayKeys.map((key) => {
        const events = days.get(key) ?? [];

        return (
          <section key={key} aria-labelledby={`agenda-${key}`}>
            <h3
              id={`agenda-${key}`}
              className="text-sm font-semibold text-foreground"
            >
              {dayHeading(key)}
            </h3>

            <ul className="mt-2 space-y-2">
              {events.map((event) => (
                <li key={event.id}>
                  <Link
                    to={`/events/${event.id}`}
                    aria-label={`${dayHeading(key)}, ${formatTime(event.startTime)}, ${event.name}, ${event.location}${
                      event.listingType === "LISTED"
                        ? ", thông tin tham khảo"
                        : `, ${formatSeats(event.seatsLeft ?? 0, event.isFull ?? false)}`
                    }`}
                    className={cn(
                      "flex min-h-11 flex-col gap-1.5 rounded-card border border-border bg-card p-3",
                      "transition-colors hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                      hasEnded(event) && "opacity-70",
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium tabular-nums text-foreground">
                        {formatTime(event.startTime)}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
                        {event.name}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="min-w-0 flex-1 truncate text-meta text-muted-foreground">
                        {event.location}
                      </span>
                      {event.listingType === "LISTED" ? (
                        <Badge variant="outline">Thông tin tham khảo</Badge>
                      ) : (
                        <>
                          <Badge variant="outline">{school.sampleEventLabel}</Badge>
                          <Badge variant={event.isFull ? "warning" : "success"}>
                            {formatSeats(event.seatsLeft ?? 0, event.isFull ?? false)}
                          </Badge>
                        </>
                      )}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
