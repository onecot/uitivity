import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { AlertIcon, ScanIcon } from "@/components/icons.tsx";
import { PageHeader } from "@/components/common/page-header.tsx";
import StarBorder from "@/components/reactbits/StarBorder/StarBorder.tsx";
import StatusMark from "@/components/reactbits/StatusMark/StatusMark.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { school } from "@/config/school.ts";
import { useControlTheme } from "@/lib/use-control-theme.ts";
import { useDocumentTitle } from "@/lib/use-document-title.ts";
import { api } from "@/lib/api.ts";
import { messageForError } from "@/lib/error-messages.ts";
import { formatDateTime, formatTime } from "@/lib/format.ts";
import { cn } from "@/lib/utils.ts";
import type { CheckInResponse, CheckInResult } from "@/types/api.ts";

const READER_ID = "uitivity-qr-reader";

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

/** One label/value line inside the outcome panel. */
function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 px-5 py-3">
      <dt className="shrink-0 text-meta text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right text-body font-medium text-foreground">{value}</dd>
    </div>
  );
}

export default function ScanPage() {
  useDocumentTitle("Quét QR");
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
      // Stop can fail while the camera is still starting; clearing is enough.
    }
    try {
      scanner.clear();
    } catch {
      // The container may already be gone.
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
        body: { qrToken: token },
      });
      const result = response.data;
      setOutcome({ kind: "success", result });
      setRecent((list) =>
        [
          {
            id: `check-in-${result.registrationId}-${Date.now()}`,
            ok: true,
            title: result.attendee.name,
            detail: `${result.attendee.studentId} · ${result.event.name}`,
            points: result.pointsAwarded,
            at: result.checkedInAt,
          },
          ...list,
        ].slice(0, 5),
      );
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
        ].slice(0, 5),
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
      setManualToken("");
      await stopScanner();
    }
  }

  // The camera callback captures this ref, so it always calls the latest handler.
  runCheckInRef.current = runCheckIn;

  const startCamera = useCallback(async () => {
    if (!secureContext || scannerRef.current) {
      return;
    }

    setCameraStatus("starting");
    setCameraError(null);

    const scanner = new Html5Qrcode(READER_ID, { verbose: false });
    scannerRef.current = scanner;

    try {
      await scanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (decodedText) => {
          // The scanner can report the same code many times per second.
          if (handledRef.current) {
            return;
          }
          handledRef.current = true;
          void runCheckInRef.current(decodedText);
        },
        () => {
          // Per-frame misses are normal while the code is out of frame.
        },
      );
      setCameraStatus("running");
    } catch (error) {
      scannerRef.current = null;
      try {
        scanner.clear();
      } catch {
        // Nothing was rendered yet.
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

  // "Quét tiếp" remounts the camera card, so the camera starts after the render
  // that puts the reader element back in the DOM.
  useEffect(() => {
    if (restartToken === 0 || outcome) {
      return;
    }
    void startCamera();
  }, [restartToken, outcome, startCamera]);

  async function scanAgain() {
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
            ? { label: "Lỗi camera", dot: "bg-destructive" }
            : { label: "Camera tắt", dot: "bg-qr-paper/60" };

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <PageHeader
        eyebrow="Ban tổ chức"
        title="Quét QR"
        description="Điểm danh vé của sinh viên tại cửa sự kiện."
      />

      {outcome ? (
        <div className="space-y-4">
          {outcome.kind === "success" ? (
            <div
              role="status"
              className="overflow-hidden rounded-card border border-success/30 bg-card"
            >
              <div className="bg-success-soft px-5 py-6 text-center">
                <span
                  aria-hidden="true"
                  className="mx-auto flex size-16 items-center justify-center"
                >
                  <StatusMark status="done" size={44} color={doneColor} doneColor={doneColor} />
                </span>
                <p className="mt-4 text-caption font-semibold uppercase tracking-[0.18em] text-success">
                  Điểm danh thành công
                </p>
                <p className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
                  {outcome.result.attendee.name}
                </p>
                <p className="mt-1 text-meta text-muted-foreground">
                  {school.labels.studentId} {outcome.result.attendee.studentId}
                  {outcome.result.attendee.className
                    ? ` · ${school.labels.className} ${outcome.result.attendee.className}`
                    : ""}
                </p>
              </div>

              <dl className="divide-y divide-border border-t border-border">
                <DetailRow label="Sự kiện" value={outcome.result.event.name} />
                <DetailRow
                  label={school.labels.trainingPoints}
                  value={`+${outcome.result.pointsAwarded} điểm`}
                />
                <DetailRow
                  label="Thời điểm"
                  value={formatDateTime(outcome.result.checkedInAt)}
                />
              </dl>

              <div className="border-t border-border p-4 sm:flex sm:justify-end">
                <Button className="w-full sm:w-auto" onClick={() => void scanAgain()}>
                  Quét tiếp
                </Button>
              </div>
            </div>
          ) : (
            <div
              role="alert"
              className="overflow-hidden rounded-card border border-destructive/30 bg-card"
            >
              <div className="bg-destructive-soft px-5 py-6 text-center">
                <span
                  aria-hidden="true"
                  className="mx-auto flex size-16 items-center justify-center"
                >
                  <StatusMark
                    status="failed"
                    size={44}
                    color={errorColor}
                    errorColor={errorColor}
                  />
                </span>
                <p className="mt-4 text-caption font-semibold uppercase tracking-[0.18em] text-destructive">
                  Không điểm danh được
                </p>
                <p className="mt-3 text-body text-foreground">{outcome.message}</p>
              </div>

              <div className="border-t border-border p-4 sm:flex sm:justify-end">
                <Button className="w-full sm:w-auto" onClick={() => void scanAgain()}>
                  Quét tiếp
                </Button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <>
          <section aria-label="Camera quét mã QR" className="space-y-3">
            {!secureContext ? (
              <div className="border-l-2 border-warning/50 bg-warning-soft px-3 py-2 text-meta text-warning">
                Camera chỉ hoạt động trên <strong>HTTPS</strong> hoặc <strong>localhost</strong>.
                Trang này đang mở bằng địa chỉ không bảo mật, hãy dùng ô nhập mã bên dưới.
              </div>
            ) : null}

            <div className="relative min-h-72 overflow-hidden rounded-card bg-qr-ink ring-1 ring-border">
              <span className="absolute left-3 top-3 z-20 inline-flex items-center gap-2 rounded-full bg-qr-ink/70 px-3 py-1.5 text-caption font-medium text-qr-paper ring-1 ring-qr-paper/15 backdrop-blur">
                <span className={cn("size-1.5 rounded-full", chip.dot)} aria-hidden="true" />
                {chip.label}
              </span>

              <div
                id={READER_ID}
                className="relative z-0 [&_video]:w-full [&_video]:object-cover"
              />

              {cameraStatus !== "running" ? (
                <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 p-6 text-center">
                  {cameraStatus === "starting" ? (
                    <>
                      <span className="size-8 animate-spin rounded-full border-2 border-qr-paper/30 border-t-qr-paper" />
                      <p className="text-meta text-qr-paper/80">Đang mở camera…</p>
                    </>
                  ) : cameraStatus === "error" ? (
                    <>
                      <AlertIcon className="size-7 text-qr-paper/80" />
                      <p className="max-w-xs text-meta text-qr-paper/90">{cameraError}</p>
                      {secureContext ? (
                        <Button
                          variant="secondary"
                          className="border-qr-paper/25 bg-qr-paper/10 text-qr-paper hover:bg-qr-paper/20"
                          onClick={() => void startCamera()}
                        >
                          Thử lại
                        </Button>
                      ) : null}
                    </>
                  ) : (
                    <>
                      <span className="relative flex size-20 items-center justify-center">
                        <span
                          aria-hidden="true"
                          className="absolute left-0 top-0 size-6 rounded-tl-md border-l-2 border-t-2 border-qr-paper/50"
                        />
                        <span
                          aria-hidden="true"
                          className="absolute right-0 top-0 size-6 rounded-tr-md border-r-2 border-t-2 border-qr-paper/50"
                        />
                        <span
                          aria-hidden="true"
                          className="absolute bottom-0 left-0 size-6 rounded-bl-md border-b-2 border-l-2 border-qr-paper/50"
                        />
                        <span
                          aria-hidden="true"
                          className="absolute bottom-0 right-0 size-6 rounded-br-md border-b-2 border-r-2 border-qr-paper/50"
                        />
                        <ScanIcon className="size-8 text-qr-paper/60" />
                      </span>
                      <p className="max-w-xs text-meta text-qr-paper/80">
                        Đưa mã QR vào khung hình. Camera sau được ưu tiên.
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

            <p className="text-meta text-muted-foreground">
              {cameraStatus === "running"
                ? "Giữ mã QR trong khung. Hệ thống tự gửi khi đọc được."
                : "Camera chỉ đọc mã, không lưu hình ảnh. Bạn cũng có thể nhập mã bằng tay bên dưới."}
            </p>
          </section>

          <section
            aria-labelledby="manual-entry-title"
            className="border-t border-border pt-5"
          >
            <h2
              id="manual-entry-title"
              className="text-caption font-semibold uppercase tracking-[0.18em] text-muted-foreground"
            >
              Nhập mã bằng tay
            </h2>
            <p className="mt-1 text-meta text-muted-foreground">
              Dùng khi camera không mở được hoặc vé bị nhoè.
            </p>

            <form onSubmit={handleManualSubmit} className="mt-3 flex flex-col gap-2 sm:flex-row">
              <Input
                name="qrToken"
                aria-label="Mã QR trên vé"
                placeholder="Dán mã QR trên vé"
                value={manualToken}
                onChange={(event) => setManualToken(event.target.value)}
                disabled={submitting}
                autoComplete="off"
                spellCheck={false}
              />
              <Button
                type="submit"
                className="shrink-0"
                disabled={submitting || manualToken.trim().length === 0}
              >
                {submitting ? "Đang kiểm tra…" : "Điểm danh"}
              </Button>
            </form>
          </section>
        </>
      )}

      {recent.length > 0 ? (
        <section aria-labelledby="recent-scans-title" className="space-y-3">
          <div className="flex items-baseline justify-between gap-3 border-b border-border pb-2">
            <h2
              id="recent-scans-title"
              className="text-caption font-semibold uppercase tracking-[0.18em] text-muted-foreground"
            >
              Quét gần đây
            </h2>
            <span className="text-meta tabular-nums text-muted-foreground">{recent.length}</span>
          </div>
          <ul className="divide-y divide-border border-b border-border">
            {recent.map((scan) => (
              <li
                key={scan.id}
                className="grid grid-cols-[auto_1fr_auto] items-center gap-3 py-3"
              >
                <span className="text-meta tabular-nums text-muted-foreground">
                  {formatTime(scan.at)}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-meta font-medium text-foreground">
                    {scan.title}
                  </span>
                  <span className="block truncate text-caption text-muted-foreground">
                    {scan.detail}
                  </span>
                </span>
                <span
                  className={cn(
                    "shrink-0 text-meta font-semibold tabular-nums",
                    scan.ok ? "text-success" : "text-destructive",
                  )}
                >
                  {scan.ok ? `+${scan.points}` : "Lỗi"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
