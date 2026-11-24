import { Badge } from "@/components/ui/badge.tsx";
import type { EventStatus } from "@/types/api.ts";

const LABELS: Record<EventStatus, string> = {
  DRAFT: "Nháp",
  PUBLISHED: "Đã công bố",
  ONGOING: "Đang diễn ra",
  ENDED: "Đã kết thúc",
  CANCELLED: "Đã huỷ",
};

const VARIANTS: Record<
  EventStatus,
  "warning" | "success" | "primary" | "neutral" | "destructive"
> = {
  DRAFT: "warning",
  PUBLISHED: "success",
  ONGOING: "primary",
  ENDED: "neutral",
  CANCELLED: "destructive",
};

export function EventStatusBadge({ status }: { status: EventStatus }) {
  return <Badge variant={VARIANTS[status]}>{LABELS[status]}</Badge>;
}
