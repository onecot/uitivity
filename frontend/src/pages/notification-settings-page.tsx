import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ErrorState } from "@/components/common/error-state.tsx";
import { PageHeader } from "@/components/common/page-header.tsx";
import StarBorder from "@/components/reactbits/StarBorder/StarBorder.tsx";
import { Button } from "@/components/ui/button.tsx";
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
import { useDarkMode } from "@/lib/use-landing-data.ts";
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
  const dark = useDarkMode();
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

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void save();
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      <PageHeader
        eyebrow="Tuỳ chọn"
        title="Cài đặt nhắc lịch"
        description="Chọn khi nào bạn muốn được nhắc về sự kiện đã đăng ký. Thông báo chỉ hiện trong ứng dụng khi bạn mở UITivity."
      />

      {state.status === "loading" ? (
        <div className="space-y-5 rounded-card border border-border bg-card p-5" aria-hidden="true">
          <Skeleton className="h-5 w-44" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : null}

      {state.status === "error" ? (
        <ErrorState message={state.message} onRetry={() => setReloadToken((token) => token + 1)} />
      ) : null}

      {state.status === "ready" && settings ? (
        <form
          onSubmit={handleSubmit}
          className="rounded-card border border-border bg-card shadow-sm"
        >
          <div className="border-b border-border px-5 py-4">
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              Nhắc lịch sự kiện
            </h2>
            <p className="mt-1 text-meta text-muted-foreground">
              Áp dụng cho mọi sự kiện bạn đã đăng ký; thông báo hiện trong chuông ở header.
            </p>
          </div>

          <div className="space-y-8 px-5 py-5">
            <fieldset className="min-w-0 space-y-4">
              <legend className="text-caption font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                Thời điểm nhắc
              </legend>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label htmlFor="reminder-hours" className="text-sm font-medium text-foreground">
                    Nhắc trước khi sự kiện bắt đầu
                  </label>
                  <Select
                    value={String(settings.reminderHoursBefore)}
                    onValueChange={(value) => patch({ reminderHoursBefore: Number(value) })}
                  >
                    <SelectTrigger id="reminder-hours" className="w-full">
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
                    <SelectTrigger id="reminder-repeats" className="w-full">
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
              </div>
            </fieldset>

            <fieldset className="min-w-0 space-y-3 border-t border-border pt-6">
              <legend className="px-0 text-caption font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                Loại thông báo
              </legend>
              <p className="text-meta text-muted-foreground">
                Chọn loại thông báo bạn muốn thấy trong chuông.
              </p>

              <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-control border border-input bg-card px-3 py-2.5 text-sm text-foreground focus-within:ring-2 focus-within:ring-primary/20">
                <input
                  type="checkbox"
                  checked={settings.notifyNewEvents}
                  onChange={(event) => patch({ notifyNewEvents: event.target.checked })}
                  className="mt-0.5 size-4 shrink-0 accent-primary"
                />
                <span>
                  <span className="block">
                    Sự kiện mới từ chủ đề, câu lạc bộ hoặc khoa tôi theo dõi
                  </span>
                  <span className="mt-0.5 block text-meta text-muted-foreground">
                    Báo khi một mục bạn theo dõi công bố sự kiện mới.
                  </span>
                </span>
              </label>

              <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-control border border-input bg-card px-3 py-2.5 text-sm text-foreground focus-within:ring-2 focus-within:ring-primary/20">
                <input
                  type="checkbox"
                  checked={settings.notifyChanges}
                  onChange={(event) => patch({ notifyChanges: event.target.checked })}
                  className="mt-0.5 size-4 shrink-0 accent-primary"
                />
                <span>
                  <span className="block">Thay đổi từ ban tổ chức: huỷ hoặc dời lịch</span>
                  <span className="mt-0.5 block text-meta text-muted-foreground">
                    Áp dụng cho sự kiện bạn đã đăng ký, kể cả khi đổi địa điểm.
                  </span>
                </span>
              </label>
            </fieldset>
          </div>

          <div className="sticky bottom-20 z-20 mx-3 mb-3 flex flex-wrap items-center gap-2 rounded-card border border-border bg-card/95 p-3 shadow-lg backdrop-blur md:static md:m-0 md:rounded-none md:border-x-0 md:border-b-0 md:border-t md:border-border md:bg-transparent md:px-5 md:py-4 md:shadow-none md:backdrop-blur-none">
            <StarBorder
              type="submit"
              disabled={saving}
              radius={8}
              thickness={1}
              duration={7}
              hover="brighten"
              backgroundColor="var(--color-primary)"
              textColor="var(--color-primary-foreground)"
              color={dark ? "#6f9bff" : "#155eef"}
              trailColor={dark ? "#a78bfa" : "#7c3aed"}
              borderColor="rgba(255,255,255,0.28)"
              className="min-h-11 px-4 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background md:order-first"
            >
              {saving ? "Đang lưu…" : "Lưu cài đặt"}
            </StarBorder>
            <Button asChild variant="ghost" className="md:order-last md:ml-auto">
              <Link to="/topics">Chủ đề đang theo dõi</Link>
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
