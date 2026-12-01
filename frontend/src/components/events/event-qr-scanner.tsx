import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { AlertIcon, ScanIcon } from "@/components/icons.tsx";
import StarBorder from "@/components/reactbits/StarBorder/StarBorder.tsx";
import StatusMark from "@/components/reactbits/StatusMark/StatusMark.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { school } from "@/config/school.ts";
import { api } from "@/lib/api.ts";
import { messageForError } from "@/lib/error-messages.ts";
import { formatDateTime, formatTime } from "@/lib/format.ts";
import { useControlTheme } from "@/lib/use-control-theme.ts";
import { cn } from "@/lib/utils.ts";
import type { CheckInResponse, CheckInResult } from "@/types/api.ts";

const READER_ID = "uitivity-event-qr-reader";

type CameraStatus = "idle" | "starting" | "running" | "error";

type Outcome =
  | { kind: "success"; result: CheckInResult }
  | { kind: "error"; message: string };

type RecentScan = {
  id: string;
  ok: boolean;
  title: string;
  detail: string;
  points: number;
  at: string;
};

function describeCameraError(error: unknown): string {
  const text = `${error instanceof Error ? error.name : ""} ${String(error)}`;

  if (/NotAllowed|Permission|denied/i.test(text)) {
    return "Trình duyệt chưa được cấp quyền camera. Mở cài đặt trang, cho phép Camera rồi thử lại.";
  }
  if (/NotFound|DevicesNotFound|no camera/i.test(text)) {
    return "Không tìm thấy camera trên thiết bị này. Bạn có thể nhập mã QR bằng tay.";
  }
  if (/NotReadable|TrackStart|in use/i.test(text)) {
    return "Camera đang được ứng dụng khác sử dụng. Đóng ứng dụng đó rồi thử lại.";
  }
  return "Không mở được camera. Kiểm tra quyền truy cập camera của trình duyệt.";
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 px-5 py-3">
      <dt className="shrink-0 text-meta text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right text-body font-medium text-foreground">{value}</dd>
    </div>
  );
}

/**
 * Event-scoped QR check-in scanner. Used inside `/manage/events/:id` so every
 * scan is validated against the selected event.
 */
export function EventQrScanner({
  eventId,
  onCheckedIn,
}: {
  eventId: number;
  onCheckedIn?: () => void;
}) {
  const theme = useControlTheme();
  const doneColor = theme.dark ? "#47cd89" : "#067647";
  const errorColor = theme.dark ? "#f97066" : "#d92d20";
  const [cameraStatus, setCameraStatus] = useState<CameraStatus>("idle");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [manualToken, setManualToken] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [restartToken, setRestartToken] = useState(0);
  const [recent, setRecent] = useState<RecentScan[]>([]);

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const handledRef = useRef(false);
  const submittingRef = useRef(false);
  const runCheckInRef = useRef<(token: string) => Promise<void>>(async () => {});

  const secureContext = typeof window !== "undefined" && window.isSecureContext;

  const stopScanner = useCallback(async () => {
    const scanner = scannerRef.current;
    scannerRef.current = null;
    if (!scanner) {
      return;
    }
    try {
      if (scanner.isScanning) {
        await scanner.stop();
      }
    } catch {
      // Stop can fail while starting.
    }
    try {
      scanner.clear();
    } catch {
      // Ignore clear errors.
    }
    setCameraStatus("idle");
  }, []);

  async function runCheckIn(rawToken: string) {
    const token = rawToken.trim();
    if (!token || submittingRef.current) {
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setOutcome(null);

    try {
      const response = await api<CheckInResponse>("/check-in", {
        method: "POST",
        body: { qrToken: token, eventId },
      });
      const result = response.data;
      setOutcome({ kind: "success", result });
      setRecent((list) =>
        [
          {
            id: `check-in-${result.registrationId}-${Date.now()}`,
            ok: true,
            title: result.attendee.name,
            detail: result.attendee.studentId,
            points: result.pointsAwarded,
            at: result.checkedInAt,
          },
          ...list,
        ].slice(0, 6),
      );
      onCheckedIn?.();
    } catch (error) {
      const message = messageForError(error);
      setOutcome({ kind: "error", message });
      setRecent((list) =>
        [
          {
            id: `failed-${Date.now()}`,
            ok: false,
            title: "Lần quét không hợp lệ",
            detail: message,
            points: 0,
            at: new Date().toISOString(),
          },
          ...list,
        ].slice(0, 6),
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
      setManualToken("");
      await stopScanner();
    }
  }

  runCheckInRef.current = runCheckIn;

  const startCamera = useCallback(async () => {
    if (!secureContext || scannerRef.current) {
      return;
    }

    setCameraError(null);
    setCameraStatus("starting");

    const scanner = new Html5Qrcode(READER_ID, { verbose: false });
    scannerRef.current = scanner;

    try {
      await scanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (decodedText) => {
          if (handledRef.current) {
            return;
          }
          handledRef.current = true;
          void runCheckInRef.current(decodedText);
        },
        () => {},
      );
      setCameraStatus("running");
    } catch (error) {
      scannerRef.current = null;
      try {
        scanner.clear();
      } catch {
        // Ignore.
      }
      setCameraStatus("error");
      setCameraError(describeCameraError(error));
    }
  }, [secureContext]);

  useEffect(() => {
    return () => {
      const scanner = scannerRef.current;
      scannerRef.current = null;
      if (scanner) {
        void scanner.stop().catch(() => {});
      }
    };
  }, []);

  useEffect(() => {
    if (restartToken === 0 || outcome) {
      return;
    }
    void startCamera();
  }, [restartToken, outcome, startCamera]);

  function scanAgain() {
    setOutcome(null);
    setManualToken("");
    handledRef.current = false;
    setRestartToken((token) => token + 1);
  }

  function handleManualSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!manualToken.trim() || submittingRef.current || handledRef.current) {
      return;
    }
    handledRef.current = true;
    void runCheckIn(manualToken);
  }

  const chip =
    !secureContext
      ? { label: "Cần HTTPS", dot: "bg-warning" }
      : cameraStatus === "running"
        ? { label: "Đang quét", dot: "bg-success" }
        : cameraStatus === "starting"
          ? { label: "Đang mở camera", dot: "bg-qr-paper animate-pulse" }
          : cameraStatus === "error"
            ? { label: "Không mở được camera", dot: "bg-destructive" }
            : { label: "Sẵn sàng", dot: "bg-qr-paper/50" };

  return (
    <div className="space-y-6">
      {outcome ? (
        <section
          aria-live="polite"
          className="overflow-hidden rounded-card border border-border bg-card"
        >
          <div className="flex flex-col items-center gap-3 px-6 py-7 text-center">
            <StatusMark
              status={outcome.kind === "success" ? "done" : "failed"}
              size={52}
              color={outcome.kind === "success" ? doneColor : errorColor}
              doneColor={doneColor}
              errorColor={errorColor}
            />
            <div>
              <h3 className="text-lg font-semibold text-foreground">
                {outcome.kind === "success" ? "Đã điểm danh" : "Không thể điểm danh"}
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">
                {outcome.kind === "success"
                  ? outcome.result.pointsAwarded > 0
                    ? `Đã cộng +${outcome.result.pointsAwarded} điểm rèn luyện.`
                    : "Đã ghi nhận tham dự sự kiện."
                  : outcome.message}
              </p>
            </div>
          </div>

          {outcome.kind === "success" ? (
            <dl className="divide-y divide-border border-t border-border">
              <DetailRow label="Sinh viên" value={outcome.result.attendee.name} />
              <DetailRow label={school.labels.studentId} value={outcome.result.attendee.studentId} />
              {outcome.result.attendee.className ? (
                <DetailRow label="Lớp" value={outcome.result.attendee.className} />
              ) : null}
              <DetailRow
                label="Thời gian"
                value={formatDateTime(outcome.result.checkedInAt)}
              />
            </dl>
          ) : null}

          <div className="border-t border-border p-4 text-center">
            <Button onClick={scanAgain} className="w-full sm:w-auto">
              Quét tiếp
            </Button>
          </div>
        </section>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
          <div className="space-y-5">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-card border border-border bg-qr-ink">
              <div id={READER_ID} className="size-full [&_video]:size-full [&_video]:object-cover" />

              <span className="absolute left-3 top-3 inline-flex items-center gap-2 rounded-full bg-black/55 px-3 py-1 text-caption font-medium text-qr-paper backdrop-blur">
                <span className={cn("size-2 rounded-full", chip.dot)} aria-hidden="true" />
                {chip.label}
              </span>

              {cameraStatus !== "running" ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center">
                  {cameraError ? (
                    <>
                      <AlertIcon className="size-8 text-destructive" />
                      <p className="max-w-sm text-sm text-qr-paper/90">{cameraError}</p>
                      <Button variant="secondary" onClick={() => void startCamera()}>
                        Thử bật lại camera
                      </Button>
                    </>
                  ) : (
                    <>
                      <ScanIcon className="size-8 text-qr-paper/70" />
                      <p className="max-w-xs text-meta text-qr-paper/80">
                        Đưa mã QR của sinh viên vào khung hình.
                      </p>
                      {secureContext ? (
                        <StarBorder
                          color="#7c3aed"
                          trailColor="#ffffff"
                          backgroundColor="#155eef"
                          textColor="#ffffff"
                          borderColor="rgba(255,255,255,0.55)"
                          radius={8}
                          thickness={1}
                          duration={7}
                          hover="brighten"
                          className="px-3 text-sm"
                          onClick={() => void startCamera()}
                        >
                          Bật camera
                        </StarBorder>
                      ) : null}
                    </>
                  )}
                </div>
              ) : null}
            </div>

            <form onSubmit={handleManualSubmit} className="flex flex-col gap-2 sm:flex-row">
              <Input
                name="qrToken"
                aria-label="Mã QR trên vé"
                placeholder="Hoặc dán mã vé tại đây để điểm danh thủ công"
                value={manualToken}
                onChange={(event) => setManualToken(event.target.value)}
                disabled={submitting}
                autoComplete="off"
                spellCheck={false}
              />
              <Button type="submit" disabled={submitting || !manualToken.trim()} className="shrink-0">
                {submitting ? "Đang kiểm tra…" : "Điểm danh"}
              </Button>
            </form>
          </div>

          <aside className="rounded-card border border-border bg-card p-4">
            <h3 className="text-caption font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Vừa quét trong phiên
            </h3>
            {recent.length === 0 ? (
              <p className="mt-3 text-meta text-muted-foreground">
                Chưa có lượt quét nào trong phiên làm việc này.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-border">
                {recent.map((item) => (
                  <li key={item.id} className="py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-medium text-foreground">{item.title}</p>
                      <span
                        className={cn(
                          "shrink-0 text-caption font-medium tabular-nums",
                          item.ok ? "text-success" : "text-destructive",
                        )}
                      >
                        {formatTime(item.at)}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-meta text-muted-foreground">{item.detail}</p>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
