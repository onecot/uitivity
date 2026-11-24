import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { cn } from "@/lib/utils.ts";
import type { ApiEvent, RegistrationStatus } from "@/types/api.ts";

export type ViewerTicket = {
  id: number;
  status: RegistrationStatus;
  qrToken: string | null;
  waitlistPosition: number | null;
  checkedInAt: string | null;
};

export type RegistrationAction =
  | { kind: "login" }
  | { kind: "not-student" }
  | { kind: "closed"; reason: string }
  | { kind: "register" }
  | { kind: "waitlist" }
  | { kind: "registered"; ticket: ViewerTicket }
  | { kind: "waitlisted"; ticket: ViewerTicket };

type RegistrationPanelProps = {
  event: ApiEvent;
  action: RegistrationAction;
  busy: boolean;
  compact?: boolean;
  onRegister: () => void;
  onCancel: () => void;
  onLogin: () => void;
};

function statusLine(event: ApiEvent, action: RegistrationAction): string {
  switch (action.kind) {
    case "login":
      return "Đăng nhập để đăng ký sự kiện.";
    case "not-student":
      return "Chỉ sinh viên có hồ sơ mới đăng ký được.";
    case "closed":
      return action.reason;
    case "registered":
      return action.ticket.checkedInAt
        ? "Bạn đã điểm danh sự kiện này."
        : "Bạn đã đăng ký sự kiện này.";
    case "waitlisted":
      return `Vị trí chờ: ${action.ticket.waitlistPosition ?? 1}`;
    case "waitlist":
      return "Sự kiện đã đủ chỗ. Vào danh sách chờ để được nâng lên khi có người huỷ.";
    case "register":
      return event.isFull
        ? "Sự kiện đã đủ chỗ."
        : event.seatsLeft === null
          ? "Sự kiện không giới hạn số chỗ."
          : `Còn ${event.seatsLeft} chỗ trống.`;
  }
}

function PrimaryButton({
  action,
  busy,
  onRegister,
  onLogin,
}: Pick<RegistrationPanelProps, "action" | "busy" | "onRegister" | "onLogin">) {
  switch (action.kind) {
    case "login":
      return (
        <Button onClick={onLogin} className="w-full">
          Đăng nhập để đăng ký
        </Button>
      );
    case "not-student":
      return (
        <Button disabled className="w-full">
          Không thể đăng ký
        </Button>
      );
    case "closed":
      return (
        <Button disabled className="w-full">
          Không thể đăng ký
        </Button>
      );
    case "registered":
      return (
        <Button asChild className="w-full">
          <Link to="/tickets">Xem vé QR</Link>
        </Button>
      );
    case "waitlisted":
      return (
        <Button asChild variant="secondary" className="w-full">
          <Link to="/tickets">Xem vé của tôi</Link>
        </Button>
      );
    case "waitlist":
      return (
        <Button onClick={onRegister} disabled={busy} className="w-full">
          {busy ? "Đang xử lý…" : "Vào danh sách chờ"}
        </Button>
      );
    case "register":
      return (
        <Button onClick={onRegister} disabled={busy} className="w-full">
          {busy ? "Đang đăng ký…" : "Đăng ký tham gia"}
        </Button>
      );
  }
}

function CancelButton({
  action,
  busy,
  onCancel,
}: Pick<RegistrationPanelProps, "action" | "busy" | "onCancel">) {
  if (action.kind !== "registered" && action.kind !== "waitlisted") {
    return null;
  }
  return (
    <Button
      variant="ghost"
      onClick={onCancel}
      disabled={busy}
      className="w-full text-destructive hover:bg-destructive-soft hover:text-destructive"
    >
      Huỷ đăng ký
    </Button>
  );
}

export function RegistrationPanel({
  event,
  action,
  busy,
  compact = false,
  onRegister,
  onCancel,
  onLogin,
}: RegistrationPanelProps) {
  const line = statusLine(event, action);

  if (compact) {
    return (
      <div className="space-y-2">
        <p className="text-xs text-muted-foreground">{line}</p>
        <div className={cn("flex gap-2", action.kind === "registered" || action.kind === "waitlisted" ? "items-stretch" : "")}>
          <div className="min-w-0 flex-1">
            <PrimaryButton action={action} busy={busy} onRegister={onRegister} onLogin={onLogin} />
          </div>
          {action.kind === "registered" || action.kind === "waitlisted" ? (
            <Button
              variant="secondary"
              onClick={onCancel}
              disabled={busy}
              className="text-destructive"
            >
              Huỷ
            </Button>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-card border border-border bg-card p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-foreground">Đăng ký tham gia</h2>
        {action.kind === "registered" ? (
          <Badge variant="success">Đã đăng ký</Badge>
        ) : action.kind === "waitlisted" ? (
          <Badge variant="warning">Đang chờ</Badge>
        ) : event.isFull ? (
          <Badge variant="warning">Hết chỗ</Badge>
        ) : (
          <Badge variant="success">
            {event.seatsLeft === null ? "Không giới hạn chỗ" : `Còn ${event.seatsLeft} chỗ`}
          </Badge>
        )}
      </div>

      <p className="text-sm text-muted-foreground">{line}</p>

      <div className="space-y-2 pt-1">
        <PrimaryButton action={action} busy={busy} onRegister={onRegister} onLogin={onLogin} />
        <CancelButton action={action} busy={busy} onCancel={onCancel} />
      </div>
    </div>
  );
}
