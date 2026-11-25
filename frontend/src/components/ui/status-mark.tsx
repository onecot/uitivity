import StatusMark, {
  type StatusMarkStatus,
} from "@/components/reactbits/StatusMark/StatusMark.tsx";
import { useControlTheme } from "@/lib/use-control-theme.ts";
import type { EventStatus, RegistrationStatus } from "@/types/api.ts";

const EVENT_MAP: Record<EventStatus, { status: StatusMarkStatus; label: string }> = {
  DRAFT: { status: "pending", label: "Bản nháp" },
  PUBLISHED: { status: "done", label: "Đã công bố" },
  ONGOING: { status: "running", label: "Đang diễn ra" },
  ENDED: { status: "done", label: "Đã kết thúc" },
  CANCELLED: { status: "cancelled", label: "Đã huỷ" },
};

const REGISTRATION_MAP: Record<RegistrationStatus, { status: StatusMarkStatus; label: string }> = {
  REGISTERED: { status: "done", label: "Đã đăng ký" },
  WAITLISTED: { status: "running", label: "Danh sách chờ" },
  CANCELLED: { status: "cancelled", label: "Đã huỷ" },
};

function Mark({
  status,
  label,
  size = 16,
}: {
  status: StatusMarkStatus;
  label: string;
  size?: number;
}) {
  const theme = useControlTheme();

  return (
    <StatusMark
      status={status}
      label={label}
      size={size}
      color={theme.muted}
      doneColor={theme.dark ? "#47cd89" : "#067647"}
      errorColor={theme.dark ? "#f97066" : "#d92d20"}
      fontSize={13}
      strike={false}
    />
  );
}

export function EventStatusMark({ status }: { status: EventStatus }) {
  const mapped = EVENT_MAP[status];
  return <Mark status={mapped.status} label={mapped.label} />;
}

export function RegistrationStatusMark({
  status,
  checkedIn = false,
}: {
  status: RegistrationStatus;
  checkedIn?: boolean;
}) {
  if (checkedIn) {
    return <Mark status="done" label="Đã điểm danh" />;
  }
  const mapped = REGISTRATION_MAP[status];
  return <Mark status={mapped.status} label={mapped.label} />;
}
