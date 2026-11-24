import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button.tsx";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog.tsx";
import { Input } from "@/components/ui/input.tsx";
import { useToast } from "@/components/ui/toast.tsx";
import { api } from "@/lib/api.ts";
import { messageForError } from "@/lib/error-messages.ts";
import { fromVietnamInput, toVietnamInputValue } from "@/lib/format.ts";

export type RescheduleTarget = {
  id: number;
  name: string;
  startTime: string;
  endTime: string | null;
  location: string;
};

/** The one form that moves a published event; tickets and seats stay as they are. */
export function RescheduleDialog({
  event,
  onOpenChange,
  onDone,
}: {
  event: RescheduleTarget | null;
  onOpenChange: (open: boolean) => void;
  onDone: () => void;
}) {
  const { toast } = useToast();
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [location, setLocation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!event) {
      return;
    }
    setStartTime(toVietnamInputValue(event.startTime));
    setEndTime(event.endTime ? toVietnamInputValue(event.endTime) : "");
    setLocation(event.location);
    setError(null);
  }, [event]);

  async function submit() {
    if (!event || busy) {
      return;
    }

    const start = fromVietnamInput(startTime);
    const end = fromVietnamInput(endTime);

    if (!start) {
      setError("Chọn thời gian bắt đầu mới.");
      return;
    }
    if (end && new Date(end) <= new Date(start)) {
      setError("Thời gian kết thúc phải sau thời gian bắt đầu.");
      return;
    }

    setBusy(true);
    setError(null);

    try {
      await api(`/events/${event.id}/reschedule`, {
        method: "POST",
        body: {
          startTime: start,
          endTime: end,
          location: location.trim() || undefined,
        },
      });
      toast({
        title: "Đã dời lịch sự kiện",
        description: "Người đã đăng ký sẽ thấy thông báo trong chuông.",
        variant: "success",
      });
      onOpenChange(false);
      onDone();
    } catch (submitError) {
      setError(messageForError(submitError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={event !== null} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Dời lịch sự kiện</DialogTitle>
          <DialogDescription>
            {event?.name} — vé và đăng ký được giữ nguyên; người đăng ký nhận thông báo.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 space-y-3">
          <div className="space-y-1.5">
            <label htmlFor="reschedule-start" className="text-sm font-medium text-foreground">
              Bắt đầu (giờ Việt Nam)
            </label>
            <Input
              id="reschedule-start"
              type="datetime-local"
              value={startTime}
              onChange={(input) => setStartTime(input.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="reschedule-end" className="text-sm font-medium text-foreground">
              Kết thúc (để trống nếu chưa biết)
            </label>
            <Input
              id="reschedule-end"
              type="datetime-local"
              value={endTime}
              onChange={(input) => setEndTime(input.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="reschedule-location" className="text-sm font-medium text-foreground">
              Địa điểm
            </label>
            <Input
              id="reschedule-location"
              value={location}
              maxLength={191}
              onChange={(input) => setLocation(input.target.value)}
            />
          </div>

          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
        </div>

        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={busy}>
            Giữ nguyên
          </Button>
          <Button onClick={submit} disabled={busy}>
            {busy ? "Đang lưu…" : "Dời lịch"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
