import { CalendarIcon, MapPinIcon } from "@/components/icons.tsx";
import { RegistrationStatusBadge } from "@/components/common/registration-status-badge.tsx";
import { AddToCalendar } from "@/components/events/add-to-calendar.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Button } from "@/components/ui/button.tsx";
import { formatDateTime, formatEventTime } from "@/lib/format.ts";
import { cn } from "@/lib/utils.ts";
import type { MyRegistration } from "@/types/api.ts";

/** Only an active ticket with a stored token can show a QR code. */
export function canOpenQr(ticket: MyRegistration): boolean {
  return ticket.status === "REGISTERED" && Boolean(ticket.qrToken);
}

/** Checked-in tickets cannot be cancelled, and neither can a cancelled event's. */
export function canCancelTicket(ticket: MyRegistration): boolean {
  return (
    (ticket.status === "REGISTERED" || ticket.status === "WAITLISTED") &&
    !ticket.checkedInAt &&
    ticket.event.status !== "CANCELLED"
  );
}

type TicketCardProps = {
  ticket: MyRegistration;
  onOpenQr: (ticket: MyRegistration) => void;
  onCancel: (ticket: MyRegistration) => void;
};

export function TicketCard({ ticket, onOpenQr, onCancel }: TicketCardProps) {
  const openable = canOpenQr(ticket);
  const cancellable = canCancelTicket(ticket);

  return (
    <div
      className={cn(
        "rounded-card border border-border bg-card",
        openable && "cursor-pointer transition-colors hover:border-primary/40",
      )}
      onClick={openable ? () => onOpenQr(ticket) : undefined}
      onKeyDown={
        openable
          ? (event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onOpenQr(ticket);
              }
            }
          : undefined
      }
      role={openable ? "button" : undefined}
      tabIndex={openable ? 0 : undefined}
      aria-label={openable ? `Xem mã QR cho ${ticket.event.name}` : undefined}
    >
      <div className="p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <RegistrationStatusBadge
            status={ticket.status}
            checkedInAt={ticket.checkedInAt}
            waitlistPosition={ticket.waitlistPosition}
          />
          {ticket.event.status === "CANCELLED" ? (
            <Badge variant="destructive">Sự kiện đã huỷ</Badge>
          ) : null}
          {ticket.event.status === "ONGOING" && ticket.status === "REGISTERED" && !ticket.checkedInAt ? (
            <Badge variant="success">Đang diễn ra</Badge>
          ) : null}
        </div>

        <h3 className="mt-2.5 line-clamp-2 text-body font-semibold leading-snug tracking-tight text-foreground">
          {ticket.event.name}
        </h3>

        <div className="mt-2 space-y-1 text-sm text-muted-foreground">
          <p className="flex items-center gap-1.5">
            <CalendarIcon className="size-4 shrink-0" />
            {formatEventTime(ticket.event.startTime, ticket.event.endTime)}
          </p>
          <p className="flex items-center gap-1.5">
            <MapPinIcon className="size-4 shrink-0" />
            <span className="truncate">{ticket.event.location}</span>
          </p>
        </div>

        {ticket.status === "WAITLISTED" && ticket.waitlistPosition ? (
          <p className="mt-2.5 text-sm text-warning">
            Bạn đang ở vị trí {ticket.waitlistPosition} trong danh sách chờ.
          </p>
        ) : null}

        {ticket.checkedInAt ? (
          <p className="mt-2.5 text-xs text-muted-foreground">
            Điểm danh lúc {formatDateTime(ticket.checkedInAt)}
          </p>
        ) : null}

        {openable ? (
          <p className="mt-2.5 text-sm font-medium text-primary">Nhấn để xem mã QR</p>
        ) : null}

        {ticket.status === "REGISTERED" ? (
          <div
            className="mt-3"
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => event.stopPropagation()}
          >
            <AddToCalendar
              event={{ ...ticket.event, listingType: "MANAGED", phase: "UPCOMING" }}
              registered
              compact
            />
          </div>
        ) : null}

        {cancellable ? (
          <div
            className="mt-3 flex justify-end border-t border-border pt-3"
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => event.stopPropagation()}
          >
            <Button
              variant="ghost"
              onClick={() => onCancel(ticket)}
              className="text-destructive hover:bg-destructive-soft hover:text-destructive"
            >
              Huỷ vé
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
