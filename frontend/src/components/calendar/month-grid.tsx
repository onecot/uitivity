import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge.tsx";
import { school } from "@/config/school.ts";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog.tsx";
import { coverTint } from "@/lib/cover-tint.ts";
import { dayHeading, hasEnded, weekdayLabels, type MonthCell } from "@/lib/calendar.ts";
import { formatSeats, formatTime } from "@/lib/format.ts";
import { cn } from "@/lib/utils.ts";
import type { ApiEvent } from "@/types/api.ts";

const MAX_LABELS = 3;

type MonthGridProps = {
  weeks: MonthCell[][];
  days: Map<string, ApiEvent[]>;
  todayKey: string;
  /** Used as the table caption so screen readers hear the visible month. */
  caption: string;
};

/** Seven-column month grid with one button per day and a day dialog. */
export function MonthGrid({ weeks, days, todayKey, caption }: MonthGridProps) {
  const [openDay, setOpenDay] = useState<string | null>(null);
  const weekday = weekdayLabels();

  return (
    <>
      <table className="w-full table-fixed border-separate border-spacing-1">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {weekday.map((label) => (
              <th
                key={label}
                scope="col"
                className="pb-1 text-meta font-medium text-muted-foreground"
              >
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week[0]?.key}>
              {week.map((cell) => {
                const dayEvents = days.get(cell.key) ?? [];
                const isToday = cell.key === todayKey;

                return (
                  <td key={cell.key} className="align-top">
                    <button
                      type="button"
                      onClick={() => setOpenDay(cell.key)}
                      disabled={dayEvents.length === 0}
                      className={cn(
                        "flex h-full min-h-24 w-full flex-col gap-1 rounded-control border border-border bg-card p-1.5 text-left transition-colors",
                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-1",
                        cell.inMonth ? "text-foreground" : "text-muted-foreground opacity-60",
                        isToday && "border-primary bg-primary-soft",
                        dayEvents.length > 0 ? "hover:border-primary/50" : "cursor-default",
                      )}
                      aria-label={`${dayHeading(cell.key)}${
                        dayEvents.length > 0 ? `, ${dayEvents.length} sự kiện` : ", không có sự kiện"
                      }`}
                    >
                      <span
                        className={cn(
                          "text-meta font-medium tabular-nums",
                          isToday && "text-primary",
                        )}
                      >
                        {cell.day}
                      </span>

                      {dayEvents.slice(0, MAX_LABELS).map((event) => {
                        const tint = coverTint(event.organizer.name);

                        return (
                          <span
                            key={event.id}
                            className={cn(
                              "block truncate rounded-chip border px-1.5 py-0.5 text-caption",
                              tint.bg,
                              tint.text,
                              event.listingType === "LISTED"
                                ? "border-dashed border-muted-foreground/50"
                                : "border-transparent",
                              hasEnded(event) && "opacity-60",
                            )}
                          >
                            {formatTime(event.startTime)} · {event.name}
                          </span>
                        );
                      })}

                      {dayEvents.length > MAX_LABELS ? (
                        <span className="text-caption text-muted-foreground">
                          +{dayEvents.length - MAX_LABELS}
                        </span>
                      ) : null}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>

      <DayDialog
        dateKeyValue={openDay}
        events={openDay ? (days.get(openDay) ?? []) : []}
        onClose={() => setOpenDay(null)}
      />
    </>
  );
}

function DayDialog({
  dateKeyValue,
  events,
  onClose,
}: {
  dateKeyValue: string | null;
  events: ApiEvent[];
  onClose: () => void;
}) {
  // Radix keeps the dialog mounted while it animates out, so the heading keeps
  // the last opened day instead of flashing an empty title.
  const [heading, setHeading] = useState("");

  useEffect(() => {
    if (dateKeyValue) {
      setHeading(dayHeading(dateKeyValue));
    }
  }, [dateKeyValue]);

  return (
    <Dialog open={dateKeyValue !== null} onOpenChange={(open) => (open ? null : onClose())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{heading}</DialogTitle>
          <DialogDescription>
            {events.length} sự kiện trong ngày. Chọn một sự kiện để xem chi tiết.
          </DialogDescription>
        </DialogHeader>

        <ul className="mt-4 max-h-80 space-y-2 overflow-y-auto">
          {events.map((event) => (
            <li key={event.id}>
              <Link
                to={`/events/${event.id}`}
                onClick={onClose}
                className={cn(
                  "flex min-h-11 flex-wrap items-center gap-x-2 gap-y-1 rounded-control border border-border px-3 py-2",
                  "hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                  hasEnded(event) && "opacity-70",
                )}
              >
                <span className="text-sm font-medium tabular-nums text-foreground">
                  {formatTime(event.startTime)}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm text-foreground">
                  {event.name}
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
                <span className="w-full truncate text-meta text-muted-foreground">
                  {event.location}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
