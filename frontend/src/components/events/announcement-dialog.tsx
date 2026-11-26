import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/button.tsx";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog.tsx";
import { useToast } from "@/components/ui/toast.tsx";
import { api } from "@/lib/api.ts";
import { messageForError } from "@/lib/error-messages.ts";

const MESSAGE_LIMIT = 500;

export type AnnouncementTarget = { id: number; name: string };

/** One message from the organizer to everyone holding a ticket of this event. */
export function AnnouncementDialog({
  event,
  onOpenChange,
  onSent,
}: {
  event: AnnouncementTarget | null;
  onOpenChange: (open: boolean) => void;
  onSent: () => void;
}) {
  const { toast } = useToast();
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (event) {
      setMessage("");
      setError(null);
    }
  }, [event]);

  async function submit(submitEvent: FormEvent) {
    submitEvent.preventDefault();
    const trimmed = message.trim();
    if (!event || busy) {
      return;
    }
    if (trimmed === "") {
      setError("Nhập nội dung thông báo trước khi gửi.");
      return;
    }

    setBusy(true);
    setError(null);
    try {
      await api(`/events/${event.id}/announcements`, {
        method: "POST",
        body: { message: trimmed },
      });
      toast({
        title: "Đã gửi thông báo",
        description: "Người giữ vé sẽ thấy thông báo trong chuông và trên trang sự kiện.",
        variant: "success",
      });
      onOpenChange(false);
      onSent();
    } catch (failure) {
      setError(messageForError(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={event !== null} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Gửi thông báo</DialogTitle>
          <DialogDescription>
            {event?.name} — thông báo hiện trên trang sự kiện và trong chuông của người đã
            đăng ký hoặc đang chờ.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="mt-4 space-y-3">
          <div className="space-y-1.5">
            <label htmlFor="announcement-message" className="text-sm font-medium text-foreground">
              Nội dung
            </label>
            <textarea
              id="announcement-message"
              value={message}
              rows={4}
              maxLength={MESSAGE_LIMIT}
              placeholder="Ví dụ: Sự kiện bắt đầu lúc 8:00, các bạn có mặt trước 15 phút."
              onChange={(input) => setMessage(input.target.value)}
              className="w-full resize-y rounded-control border border-input bg-card px-3 py-2 text-sm text-foreground transition-colors placeholder:text-muted-foreground/70 hover:border-strong focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
            />
            <p className="text-right text-xs text-muted-foreground">
              {message.length}/{MESSAGE_LIMIT} ký tự
            </p>
          </div>

          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}

          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              onClick={() => onOpenChange(false)}
              disabled={busy}
            >
              Đóng
            </Button>
            <Button type="submit" disabled={busy || message.trim() === ""}>
              {busy ? "Đang gửi…" : "Gửi thông báo"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
