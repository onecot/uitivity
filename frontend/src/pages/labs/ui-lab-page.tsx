import { useState } from "react";
import { Link } from "react-router-dom";
import { ThemeToggle } from "@/components/layout/theme-toggle.tsx";
import GlideSelect from "@/components/reactbits/GlideSelect/GlideSelect.tsx";
import JellyRadio from "@/components/reactbits/JellyRadio/JellyRadio.tsx";
import RubberSegment from "@/components/reactbits/RubberSegment/RubberSegment.tsx";
import SpringCheck from "@/components/reactbits/SpringCheck/SpringCheck.tsx";
import SquishSwitch from "@/components/reactbits/SquishSwitch/SquishSwitch.tsx";
import WarmTooltip from "@/components/reactbits/WarmTooltip/WarmTooltip.tsx";
import { BellIcon } from "@/components/icons.tsx";
import { Button } from "@/components/ui/button.tsx";
import { useDocumentTitle } from "@/lib/use-document-title.ts";
import { useDarkMode } from "@/lib/use-landing-data.ts";

/**
 * Dev-only gallery for the React Bits controls we plan to adopt. It exists to
 * check keyboard, 375px, dark mode and reduced motion before a rollout.
 */
export default function UiLabPage() {
  useDocumentTitle("Lab · React Bits controls");
  const dark = useDarkMode();
  const p = dark
    ? { surface: "#121826", ink: "#e6e9ef", muted: "#9aa4b2", track: "#1a2030", primary: "#6f9bff", border: "#232a3a" }
    : { surface: "#ffffff", ink: "#101828", muted: "#667085", track: "#f2f4f7", primary: "#155eef", border: "#eaecf0" };

  const [view, setView] = useState("list");
  const [hours, setHours] = useState("24");
  const [newEvents, setNewEvents] = useState(true);
  const [changes, setChanges] = useState(true);
  const [semester, setSemester] = useState("hk1");

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="mx-auto flex w-full max-w-4xl items-center justify-between gap-3 px-4 py-5 sm:px-6">
        <div>
          <p className="text-caption font-semibold uppercase tracking-[0.18em] text-primary">Lab</p>
          <h1 className="text-xl font-semibold tracking-tight">React Bits controls</h1>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Button asChild variant="secondary" size="sm">
            <Link to="/">Về trang chính</Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl space-y-4 px-4 pb-16 sm:px-6">
        <p className="text-sm text-muted-foreground">
          Kiểm tra keyboard (Tab, mũi tên, Space, Enter, Escape), 375px, light/dark và
          <code className="mx-1 rounded bg-muted px-1">prefers-reduced-motion</code>. Trang này chỉ tồn tại ở dev.
        </p>

        <section className="rounded-card border border-border bg-card p-5">
          <h2 className="text-sm font-semibold">RubberSegment — thay filter strip</h2>
          <p className="mt-1 text-meta text-muted-foreground">Danh sách / Lịch, chọn một, mũi tên trái phải.</p>
          <div className="mt-4">
            <RubberSegment
              aria-label="Chế độ xem sự kiện"
              items={[
                { value: "list", label: "Danh sách" },
                { value: "calendar", label: "Lịch" },
              ]}
              value={view}
              onChange={(value) => setView(value)}
              trackColor={p.track}
              thumbColor={p.surface}
              textColor={p.muted}
              activeTextColor={p.ink}
              radius={8}
            />
          </div>
          <p className="mt-2 text-meta text-muted-foreground">Giá trị: {view}</p>
        </section>

        <section className="rounded-card border border-border bg-card p-5">
          <h2 className="text-sm font-semibold">GlideSelect — select ngoài form</h2>
          <p className="mt-1 text-meta text-muted-foreground">Mở bằng Enter/Space, điều hướng mũi tên, Escape đóng.</p>
          <div className="mt-4 max-w-xs">
            <GlideSelect
              ariaLabel="Nhắc trước khi sự kiện bắt đầu"
              options={[
                { value: "24", label: "24 giờ (1 ngày)" },
                { value: "12", label: "12 giờ" },
                { value: "6", label: "6 giờ" },
                { value: "3", label: "3 giờ" },
                { value: "1", label: "1 giờ" },
              ]}
              value={hours}
              onChange={(value) => setHours(value)}
              accentColor={p.primary}
              surfaceColor={p.surface}
              highlightColor={p.track}
              textColor={p.ink}
              radius={8}
            />
          </div>
          <p className="mt-2 text-meta text-muted-foreground">Giá trị: {hours} giờ</p>
        </section>

        <section className="rounded-card border border-border bg-card p-5">
          <h2 className="text-sm font-semibold">SpringCheck + SquishSwitch</h2>
          <p className="mt-1 text-meta text-muted-foreground">Space để đổi, focus ring hiện rõ.</p>
          <div className="mt-4 flex flex-col items-start gap-3">
            <SpringCheck
              ariaLabel="Sự kiện mới"
              label="Sự kiện mới từ chủ đề, câu lạc bộ hoặc khoa tôi theo dõi"
              checked={newEvents}
              onChange={setNewEvents}
              color={p.ink}
              fillColor={p.primary}
              checkColor={p.surface}
              fontSize={14}
            />
            <SquishSwitch
              ariaLabel="Thông báo huỷ hoặc dời lịch"
              label="Thay đổi từ ban tổ chức"
              checked={changes}
              onChange={setChanges}
              trackColor={p.track}
              trackOnColor={p.primary}
              thumbColor={p.surface}
              width={52}
              height={30}
              radius={15}
            />
          </div>
          <p className="mt-2 text-meta text-muted-foreground">
            newEvents={String(newEvents)} · changes={String(changes)}
          </p>
        </section>

        <section className="rounded-card border border-border bg-card p-5">
          <h2 className="text-sm font-semibold">JellyRadio — chọn học kỳ</h2>
          <p className="mt-1 text-meta text-muted-foreground">Radiogroup, mũi tên chuyển lựa chọn.</p>
          <div className="mt-4">
            <JellyRadio
              ariaLabel="Học kỳ"
              items={[
                { value: "hk1", label: "HK1 2026–2027" },
                { value: "hk2", label: "HK2 2026–2027" },
                { value: "hk3", label: "HK hè 2026" },
              ]}
              value={semester}
              onChange={(value) => setSemester(value)}
              chipColor={p.track}
              activeColor={p.primary}
              textColor={p.ink}
              activeTextColor={p.surface}
              radius={8}
              size="sm"
              swell={0.12}
              barge={4}
              className="[&>button]:min-h-11"
            />
          </div>
          <p className="mt-2 text-meta text-muted-foreground">Giá trị: {semester}</p>
        </section>

        <section className="rounded-card border border-border bg-card p-5">
          <h2 className="text-sm font-semibold">WarmTooltip — icon button</h2>
          <p className="mt-1 text-meta text-muted-foreground">Hover hoặc focus bằng Tab, Escape đóng.</p>
          <div className="mt-4">
            <WarmTooltip
              content="Thông báo"
              shortcut="N"
              side="bottom"
              surfaceColor={p.surface}
              inkColor={p.ink}
              radius={8}
            >
              <Button variant="secondary" size="icon" aria-label="Thông báo">
                <BellIcon className="size-5" />
              </Button>
            </WarmTooltip>
          </div>
        </section>

        <section className="rounded-card border border-dashed border-border p-5 text-sm">
          <h2 className="font-semibold">Checklist trước khi roll-out</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
            <li>Tab vào từng control: focus ring thấy rõ, thứ tự hợp lý.</li>
            <li>RubberSegment/JellyRadio: mũi tên trái/phải đổi lựa chọn.</li>
            <li>GlideSelect: Enter mở, mũi tên di chuyển, Escape đóng và trả focus.</li>
            <li>SpringCheck/SquishSwitch: Space đổi, trạng thái đọc được qua aria-checked.</li>
            <li>WarmTooltip: hiện khi focus, không che control khác ở 375px.</li>
            <li>Bật Reduce Motion trong OS: không còn chuyển động lò xo.</li>
          </ul>
          <p className="mt-3 text-meta text-muted-foreground">
            Màu đang dùng: {dark ? "dark" : "light"} · primary {p.primary}
          </p>
        </section>
      </main>
    </div>
  );
}
