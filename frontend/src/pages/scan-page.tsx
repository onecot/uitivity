import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { AlertIcon, CheckIcon } from "@/components/icons.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";
import { Input } from "@/components/ui/input.tsx";
import { school } from "@/config/school.ts";
import { useDocumentTitle } from "@/lib/use-document-title.ts";
import { api } from "@/lib/api.ts";
import { messageForError } from "@/lib/error-messages.ts";
import { cn } from "@/lib/utils.ts";
import type { CheckInResponse, CheckInResult } from "@/types/api.ts";

const READER_ID = "uitivity-qr-reader";

type CameraStatus = "idle" | "starting" | "running" | "error";

type Outcome =
  | { kind: "success"; result: CheckInResult }
  | { kind: "error"; message: string };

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

export default function ScanPage() {
  useDocumentTitle("Quét QR");
  const [cameraStatus, setCameraStatus] = useState<CameraStatus>("idle");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [manualToken, setManualToken] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [restartToken, setRestartToken] = useState(0);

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
      setOutcome({ kind: "success", result: response.data });
    } catch (error) {
      setOutcome({ kind: "error", message: messageForError(error) });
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
    if (handledRef.current) {
      return;
    }
    handledRef.current = true;
    void runCheckIn(manualToken);
  }

  return (
    <div className="mx-auto w-full max-w-lg space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          Quét QR
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Điểm danh vé của sinh viên tại cửa sự kiện.
        </p>
      </div>

      {outcome ? (
        <div className="space-y-4">
          {outcome.kind === "success" ? (
            <div
              role="status"
              className="rounded-card border border-success/30 bg-success-soft p-5 text-center"
            >
              <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-success text-white">
                <CheckIcon className="size-6" />
              </span>
              <p className="mt-3 text-lg font-semibold text-success">Điểm danh thành công</p>

              <p className="mt-4 text-xl font-semibold tracking-tight text-foreground">
                {outcome.result.attendee.name}
              </p>
              <p className="mt-1 text-sm text-foreground">
                {school.labels.studentId} {outcome.result.attendee.studentId}
                {outcome.result.attendee.className
                  ? ` ·  `
                  : ""}
              </p>

              <p className="mt-3 text-sm text-muted-foreground">{outcome.result.event.name}</p>
              <p className="mt-1 text-lg font-semibold text-primary">
                +{outcome.result.pointsAwarded} điểm
              </p>
            </div>
          ) : (
            <div
              role="alert"
              className="rounded-card border border-destructive/30 bg-destructive-soft p-5 text-center"
            >
              <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-destructive text-white">
                <AlertIcon className="size-6" />
              </span>
              <p className="mt-3 text-lg font-semibold text-destructive">Không điểm danh được</p>
              <p className="mt-2 text-sm text-foreground">{outcome.message}</p>
            </div>
          )}

          <Button type="button" className="w-full" onClick={() => void scanAgain()}>
            Quét tiếp
          </Button>
        </div>
      ) : (
        <>
          <Card>
            <CardContent className="space-y-4 p-4">
              {!secureContext ? (
                <div className="rounded-control bg-warning-soft p-3 text-sm text-warning">
                  Camera chỉ hoạt động trên <strong>HTTPS</strong> hoặc <strong>localhost</strong>.
                  Trang này đang mở bằng địa chỉ không bảo mật, hãy dùng ô nhập mã bên dưới.
                </div>
              ) : null}

              <div className="relative min-h-64 overflow-hidden rounded-card border border-border bg-foreground">
                <div id={READER_ID} className="[&_video]:w-full" />

                {cameraStatus !== "running" ? (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
                    {cameraStatus === "starting" ? (
                      <>
                        <span className="size-8 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                        <p className="text-sm text-white/80">Đang mở camera…</p>
                      </>
                    ) : cameraStatus === "error" ? (
                      <>
                        <AlertIcon className="size-6 text-white/80" />
                        <p className="text-sm text-white/90">{cameraError}</p>
                        {secureContext ? (
                          <Button type="button" variant="secondary" onClick={() => void startCamera()}>
                            Thử lại
                          </Button>
                        ) : null}
                      </>
                    ) : (
                      <>
                        <p className="text-sm text-white/80">
                          Đưa mã QR vào khung hình. Camera sau được ưu tiên.
                        </p>
                        {secureContext ? (
                          <Button type="button" onClick={() => void startCamera()}>
                            Bật camera
                          </Button>
                        ) : null}
                      </>
                    )}
                  </div>
                ) : null}
              </div>

              {cameraStatus === "running" ? (
                <p className={cn("text-center text-xs text-muted-foreground")}>
                  Giữ mã QR trong khung. Hệ thống tự gửi khi đọc được.
                </p>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-3 p-4">
              <div>
                <p className="text-sm font-medium text-foreground">Nhập mã QR bằng tay</p>
                <p className="text-xs text-muted-foreground">
                  Dùng khi camera không mở được hoặc vé bị nhoè.
                </p>
              </div>

              <form onSubmit={handleManualSubmit} className="flex flex-col gap-2 sm:flex-row">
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
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
