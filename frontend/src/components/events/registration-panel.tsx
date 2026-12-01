import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import StarBorder from "@/components/reactbits/StarBorder/StarBorder.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { RegistrationStatusMark } from "@/components/ui/status-mark.tsx";
import { useDarkMode } from "@/lib/use-dark-mode.ts";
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

type CtaProps = {
  children: ReactNode;
  /** The desktop panel carries the one StarBorder CTA of the screen. */
  starred: boolean;
  onClick?: () => void;
  disabled?: boolean;
  to?: string;
};

function Cta({ children, starred, onClick, disabled, to }: CtaProps) {
  const dark = useDarkMode();

  if (!starred) {
    return to ? (
      <Button asChild className="w-full">
        <Link to={to}>{children}</Link>
      </Button>
    ) : (
      <Button onClick={onClick} disabled={disabled} className="w-full">
        {children}
      </Button>
    );
  }

  const star = {
    color: dark ? "#6f9bff" : "#155eef",
    trailColor: dark ? "#a78bfa" : "#7c3aed",
    backgroundColor: "var(--color-primary)",
    textColor: "var(--color-primary-foreground)",
    borderColor: "rgba(255,255,255,0.28)",
    radius: 8,
    thickness: 1,
    duration: 7,
    hover: "brighten" as const,
    className: "min-h-11 w-full px-4 text-sm",
  };

  return to ? (
    <StarBorder as={Link} to={to} {...star}>
      {children}
    </StarBorder>
  ) : (
    <StarBorder onClick={onClick} disabled={disabled} {...star}>
      {children}
    </StarBorder>
  );
}

function PrimaryButton({
  action,
  busy,
  starred,
  onRegister,
  onLogin,
}: Pick<RegistrationPanelProps, "action" | "busy" | "onRegister" | "onLogin"> & {
  starred: boolean;
}) {
  switch (action.kind) {
    case "login":
      return (
        <Cta starred={starred} onClick={onLogin}>
          Đăng nhập để đăng ký
        </Cta>
      );
    case "not-student":
      return (
        <Cta starred={false} disabled>
          Không thể đăng ký
        </Cta>
      );
    case "closed":
      return (
        <Cta starred={false} disabled>
          Không thể đăng ký
        </Cta>
      );
    case "registered":
      return (
        <Cta starred={starred} to="/tickets">
          Xem vé QR
        </Cta>
      );
    case "waitlisted":
      return (
        <div className="flex min-h-10 w-full items-center justify-center rounded-control border border-warning/30 bg-warning-soft px-3 py-2 text-center text-sm font-medium text-warning">
          Đang ở danh sách chờ
          {action.ticket.waitlistPosition ? ` (#${action.ticket.waitlistPosition})` : ""}
        </div>
      );
    case "waitlist":
      return (
        <Cta starred={starred} onClick={onRegister} disabled={busy}>
          {busy ? "Đang xử lý…" : "Vào danh sách chờ"}
        </Cta>
      );
    case "register":
      return (
        <Cta starred={starred} onClick={onRegister} disabled={busy}>
          {busy ? "Đang đăng ký…" : "Đăng ký tham gia"}
        </Cta>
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
        <p className="text-meta text-muted-foreground">{line}</p>
        <div
          className={cn(
            "flex gap-2",
            action.kind === "registered" || action.kind === "waitlisted" ? "items-stretch" : "",
          )}
        >
          <div className="min-w-0 flex-1">
            <PrimaryButton
              action={action}
              busy={busy}
              starred={false}
              onRegister={onRegister}
              onLogin={onLogin}
            />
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
    <section aria-labelledby="registration-heading" className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 id="registration-heading" className="text-lg font-semibold tracking-tight">
          Đăng ký tham gia
        </h2>
        {action.kind === "registered" ? (
          <RegistrationStatusMark
            status="REGISTERED"
            checkedIn={Boolean(action.ticket.checkedInAt)}
          />
        ) : action.kind === "waitlisted" ? (
          <RegistrationStatusMark status="WAITLISTED" />
        ) : event.phase === "ENDED" ? null : event.isFull ? (
          <Badge variant="warning">Hết chỗ</Badge>
        ) : (
          <Badge variant="success">
            {event.seatsLeft === null ? "Không giới hạn chỗ" : `Còn ${event.seatsLeft} chỗ`}
          </Badge>
        )}
      </div>

      <div className="space-y-3">
        <p className="text-meta text-muted-foreground">{line}</p>

        <div className="space-y-2">
          <PrimaryButton
            action={action}
            busy={busy}
            starred
            onRegister={onRegister}
            onLogin={onLogin}
          />
          <CancelButton action={action} busy={busy} onCancel={onCancel} />
        </div>
      </div>
    </section>
  );
}
