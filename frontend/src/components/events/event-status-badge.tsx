import { EventStatusMark } from "@/components/ui/status-mark.tsx";
import type { EventStatus } from "@/types/api.ts";

export function EventStatusBadge({ status }: { status: EventStatus }) {
  return <EventStatusMark status={status} />;
}
