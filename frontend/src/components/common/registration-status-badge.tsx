import { Badge } from "@/components/ui/badge.tsx";
import type { RegistrationStatus } from "@/types/api.ts";

const LABELS: Record<RegistrationStatus, string> = {
  REGISTERED: "Đã đăng ký",
  WAITLISTED: "Đang chờ",
  CANCELLED: "Đã huỷ",
};

const VARIANTS: Record<RegistrationStatus, "success" | "warning" | "neutral"> = {
  REGISTERED: "success",
  WAITLISTED: "warning",
  CANCELLED: "neutral",
};

export function RegistrationStatusBadge({ status }: { status: RegistrationStatus }) {
  return <Badge variant={VARIANTS[status]}>{LABELS[status]}</Badge>;
}
