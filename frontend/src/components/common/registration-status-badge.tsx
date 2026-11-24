import { Badge } from "@/components/ui/badge.tsx";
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
  if (checkedInAt) {
    return <Badge variant="primary">Đã điểm danh</Badge>;
  }

  if (status === "WAITLISTED") {
    return (
      <Badge variant="warning">
        Danh sách chờ{waitlistPosition ? ` · #${waitlistPosition}` : ""}
      </Badge>
    );
  }

  if (status === "CANCELLED") {
    return <Badge variant="neutral">Đã huỷ</Badge>;
  }

  return <Badge variant="success">Đã đăng ký</Badge>;
}
