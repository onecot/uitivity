import { useRef, useState } from "react";
import { Button } from "@/components/ui/button.tsx";
import { ApiError, uploadImage } from "@/lib/api.ts";
import { messageForError } from "@/lib/error-messages.ts";
import { cn } from "@/lib/utils.ts";

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 4 * 1024 * 1024;

const UPLOAD_MESSAGES: Record<string, string> = {
  UPLOAD_INVALID_TYPE: "Chỉ nhận ảnh JPG, PNG hoặc WebP.",
  UPLOAD_EMPTY: "Tệp rỗng. Chọn ảnh khác.",
  UPLOAD_TOO_LARGE: "Ảnh vượt quá 4 MB. Chọn ảnh nhỏ hơn.",
  UPLOAD_NOT_CONFIGURED: "Máy chủ chưa cấu hình lưu ảnh. Báo quản trị viên.",
};

type CoverUploadProps = {
  value: string;
  onChange: (url: string) => void;
  error?: string;
};

/**
 * Cover image control: pick or drop a file, preview it, remove it. The stored
 * URL is reported through `onChange`, so the form keeps a plain `coverUrl`.
 */
export function CoverUpload({ value, onChange, error }: CoverUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const shownError = message ?? error ?? null;

  async function accept(file: File | undefined) {
    if (!file || busy) {
      return;
    }

    setMessage(null);

    if (!ACCEPTED_TYPES.includes(file.type)) {
      setMessage(UPLOAD_MESSAGES.UPLOAD_INVALID_TYPE ?? null);
      return;
    }
    if (file.size > MAX_BYTES) {
      setMessage(UPLOAD_MESSAGES.UPLOAD_TOO_LARGE ?? null);
      return;
    }

    setBusy(true);
    try {
      const image = await uploadImage(file, "covers");
      onChange(image.url);
    } catch (thrown) {
      setMessage(
        thrown instanceof ApiError
          ? (UPLOAD_MESSAGES[thrown.code] ?? messageForError(thrown))
          : messageForError(thrown),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-1.5">
      <label htmlFor="coverUrl" className="block text-sm font-medium text-foreground">
        Ảnh bìa (không bắt buộc)
      </label>

      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          void accept(event.dataTransfer.files[0]);
        }}
        className={cn(
          "rounded-control border border-dashed border-input bg-card p-2 transition-colors",
          dragging && "border-primary bg-primary-soft",
        )}
      >
        {value ? (
          <img
            src={value}
            alt="Ảnh bìa sự kiện"
            className="h-28 w-full rounded-control object-cover"
          />
        ) : (
          <p className="flex h-28 items-center justify-center px-3 text-center text-meta text-muted-foreground">
            Kéo ảnh vào đây hoặc chọn từ máy. JPG, PNG, WebP · tối đa 4 MB.
          </p>
        )}

        <div className="mt-2 flex items-center gap-2">
          <input
            ref={inputRef}
            id="coverUrl"
            name="coverUrl"
            type="file"
            accept={ACCEPTED_TYPES.join(",")}
            className="sr-only"
            disabled={busy}
            aria-invalid={shownError ? true : undefined}
            aria-describedby={shownError ? "coverUrl-error" : undefined}
            onChange={(event) => {
              const file = event.target.files?.[0];
              // Reset so picking the same file twice still fires onChange.
              event.target.value = "";
              void accept(file);
            }}
          />
          <Button
            type="button"
            variant="secondary"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
          >
            {busy ? "Đang tải ảnh…" : value ? "Đổi ảnh" : "Chọn ảnh"}
          </Button>
          {value ? (
            <Button
              type="button"
              variant="destructive-ghost"
              disabled={busy}
              onClick={() => {
                setMessage(null);
                onChange("");
              }}
            >
              Xoá ảnh
            </Button>
          ) : null}
        </div>
      </div>

      {shownError ? (
        <p id="coverUrl-error" role="alert" className="text-xs text-destructive">
          {shownError}
        </p>
      ) : null}
    </div>
  );
}
