import { RegistrationStatusMark } from "@/components/ui/status-mark.tsx";
import type { RegistrationStatus } from "@/types/api.ts";

type RegistrationStatusBadgeProps = {
  status: RegistrationStatus;
  checkedInAt?: string | null;
  waitlistPosition?: number | null;
};

export function RegistrationStatusBadge({
  status,
  checkedInAt,
  waitlistPosition,
}: RegistrationStatusBadgeProps) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <RegistrationStatusMark status={status} checkedIn={Boolean(checkedInAt)} />
      {status === "WAITLISTED" && waitlistPosition ? (
        <span className="text-caption tabular-nums text-muted-foreground">
          #{waitlistPosition}
        </span>
      ) : null}
    </span>
  );
}
