import { Link } from "react-router-dom";
import { PrimaryCta } from "@/components/ui/primary-cta.tsx";
import { useDocumentTitle } from "@/lib/use-document-title.ts";

export default function AccessDeniedPage() {
  useDocumentTitle("Không có quyền truy cập");

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col items-center px-2 py-16 text-center sm:py-24">
      <p className="text-caption font-semibold uppercase tracking-[0.18em] text-primary">
        Quyền truy cập
      </p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
        Bạn không có quyền truy cập
      </h1>
      <p className="mt-3 max-w-md text-body text-muted-foreground">
        Trang này dành cho quản lý câu lạc bộ hoặc nhân sự khoa phụ trách sự kiện. Nếu bạn cho rằng
        đây là nhầm lẫn, hãy liên hệ ban tổ chức.
      </p>
      <PrimaryCta as={Link} to="/events" glow={0.5} className="mt-7 px-4 text-sm">
        Về danh sách sự kiện
      </PrimaryCta>
    </div>
  );
}
