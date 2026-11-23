import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ErrorState } from "@/components/common/error-state.tsx";
import { PageHeader } from "@/components/common/page-header.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { useToast } from "@/components/ui/toast.tsx";
import { api } from "@/lib/api.ts";
import { messageForError } from "@/lib/error-messages.ts";
import { useDocumentTitle } from "@/lib/use-document-title.ts";
import type { NotificationSettings, NotificationSettingsResponse } from "@/types/api.ts";

const HOUR_CHOICES = [24, 12, 6, 3, 1];
const REPEAT_CHOICES = [0, 1, 2, 3];

type LoadState =
  | { status: "loading" }
  | { status: "ready" }
  | { status: "error"; message: string };

export default function NotificationSettingsPage() {
  useDocumentTitle("Cài đặt nhắc lịch");
  const { toast } = useToast();
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [settings, setSettings] = useState<NotificationSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: "loading" });

    api<NotificationSettingsResponse>("/me/settings/notifications", { signal: controller.signal })
      .then((response) => {
        setSettings(response.data);
        setState({ status: "ready" });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setState({ status: "error", message: messageForError(error) });
      });

    return () => controller.abort();
  }, [reloadToken]);

  async function save() {
    if (!settings || saving) {
      return;
    }
    setSaving(true);

    try {
      const response = await api<NotificationSettingsResponse>("/me/settings/notifications", {
        method: "PATCH",
        body: {
          reminderHoursBefore: settings.reminderHoursBefore,
          reminderRepeats: settings.reminderRepeats,
          notifyNewEvents: settings.notifyNewEvents,
          notifyChanges: settings.notifyChanges,
        },
      });
      setSettings(response.data);
      toast({ title: "Đã lưu cài đặt", variant: "success" });
    } catch (error) {
      toast({ title: messageForError(error), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  function patch(next: Partial<NotificationSettings>) {
    setSettings((current) => (current ? { ...current, ...next } : current));
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-5">
      <PageHeader
        title="Cài đặt nhắc lịch"
        description="Chọn khi nào bạn muốn được nhắc về sự kiện đã đăng ký. Thông báo chỉ hiện trong ứng dụng khi bạn mở UITivity."
      />

      {state.status === "loading" ? (
        <Skeleton className="h-72 w-full rounded-card" />
      ) : null}

      {state.status === "error" ? (
        <ErrorState message={state.message} onRetry={() => setReloadToken((token) => token + 1)} />
      ) : null}

      {state.status === "ready" && settings ? (
        <Card>
          <CardContent className="space-y-5 p-5">
            <div className="space-y-2">
              <label htmlFor="reminder-hours" className="text-sm font-medium text-foreground">
                Nhắc trước khi sự kiện bắt đầu
              </label>
              <Select
                value={String(settings.reminderHoursBefore)}
                onValueChange={(value) => patch({ reminderHoursBefore: Number(value) })}
              >
                <SelectTrigger id="reminder-hours" className="w-full sm:w-56">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {HOUR_CHOICES.map((hours) => (
                    <SelectItem key={hours} value={String(hours)}>
                      {hours === 24 ? "24 giờ (1 ngày)" : `${hours} giờ`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-meta text-muted-foreground">
                Mặc định 24 giờ trước giờ bắt đầu.
              </p>
            </div>

            <div className="space-y-2">
              <label htmlFor="reminder-repeats" className="text-sm font-medium text-foreground">
                Nhắc lặp lại
              </label>
              <Select
                value={String(settings.reminderRepeats)}
                onValueChange={(value) => patch({ reminderRepeats: Number(value) })}
              >
                <SelectTrigger id="reminder-repeats" className="w-full sm:w-56">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {REPEAT_CHOICES.map((count) => (
                    <SelectItem key={count} value={String(count)}>
                      {count === 0 ? "Chỉ nhắc 1 lần" : `Thêm ${count} lần, cách 1 giờ`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-meta text-muted-foreground">
                Các lần nhắc lặp cách nhau 1 giờ và dừng khi sự kiện bắt đầu.
              </p>
            </div>

            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-foreground">Loại thông báo</legend>
              <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-control border border-input bg-card px-3 text-sm text-foreground focus-within:ring-2 focus-within:ring-primary/20">
                <input
                  type="checkbox"
                  checked={settings.notifyNewEvents}
                  onChange={(event) => patch({ notifyNewEvents: event.target.checked })}
                  className="size-4 accent-primary"
                />
                Sự kiện mới từ chủ đề, câu lạc bộ hoặc khoa tôi theo dõi
              </label>
              <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-control border border-input bg-card px-3 text-sm text-foreground focus-within:ring-2 focus-within:ring-primary/20">
                <input
                  type="checkbox"
                  checked={settings.notifyChanges}
                  onChange={(event) => patch({ notifyChanges: event.target.checked })}
                  className="size-4 accent-primary"
                />
                Thay đổi từ ban tổ chức: huỷ hoặc dời lịch
              </label>
            </fieldset>

            <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
              <Button onClick={save} disabled={saving}>
                {saving ? "Đang lưu…" : "Lưu cài đặt"}
              </Button>
              <Button asChild variant="ghost">
                <Link to="/topics">Chủ đề đang theo dõi</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
