import { Link } from "react-router-dom";
import { ThemeToggle } from "@/components/layout/theme-toggle.tsx";
import { Button } from "@/components/ui/button.tsx";
import { useDocumentTitle } from "@/lib/use-document-title.ts";

const DIRECTIONS = [
  {
    path: "/lab/a",
    name: "A · Bản tin giấy",
    note: "Biên tập, nhiều khoảng trắng, danh sách có số thứ tự, nền chấm nhẹ. Gần với sản phẩm thật nhất.",
    swatches: ["bg-[#f7f8fa]", "bg-[#155eef]", "bg-[#101828]"],
  },
  {
    path: "/lab/b",
    name: "B · Sân chơi số",
    note: "Nền tối, bento grid, tile lớn cho sự kiện kế tiếp, điểm nhấn xanh/tím. Nhiều năng lượng cho demo.",
    swatches: ["bg-[#0b0f17]", "bg-[#6f9bff]", "bg-[#7c3aed]"],
  },
  {
    path: "/lab/c",
    name: "C · Kính & ánh sáng",
    note: "Aurora toàn màn hình, panel kính mờ, hero giữa, sự kiện dạng carousel. Đẹp nhưng nặng và dễ chìm chữ.",
    swatches: ["bg-[#070b14]", "bg-[#155eef]", "bg-[#47cd89]"],
  },
] as const;

/** Dev-only switcher for the three landing prototypes. */
export default function LabIndexPage() {
  useDocumentTitle("Lab · Landing prototypes");

  return (
    <div className="min-h-dvh bg-background">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-5 sm:px-6">
        <div>
          <p className="text-caption font-semibold uppercase tracking-wide text-primary">Lab</p>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">
            Ba hướng landing UITivity
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Button asChild variant="secondary" size="sm">
            <Link to="/">Về trang chính</Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-5xl gap-4 px-4 pb-16 sm:px-6 lg:grid-cols-3">
        {DIRECTIONS.map((direction) => (
          <article
            key={direction.path}
            className="flex flex-col rounded-card border border-border bg-card p-5"
          >
            <div className="flex gap-1.5" aria-hidden="true">
              {direction.swatches.map((swatch) => (
                <span key={swatch} className={`size-5 rounded-full border border-black/10 ${swatch}`} />
              ))}
            </div>
            <h2 className="mt-4 text-base font-semibold text-foreground">{direction.name}</h2>
            <p className="mt-2 flex-1 text-sm text-muted-foreground">{direction.note}</p>
            <Button asChild className="mt-4">
              <Link to={direction.path}>Mở bản thử</Link>
            </Button>
          </article>
        ))}
      </main>

      <footer className="mx-auto w-full max-w-5xl px-4 pb-10 text-meta text-muted-foreground sm:px-6">
        Ba trang dùng chung dữ liệu thật (`/events`, `/tags`, `/departments`, `/clubs`). Chỉ có
        trong môi trường dev, không xuất hiện trên bản build.
      </footer>
    </div>
  );
}
