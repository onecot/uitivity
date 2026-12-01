import { Link } from "react-router-dom";
import { PageBackdrop } from "@/components/layout/page-backdrop.tsx";
import { PrimaryCta } from "@/components/ui/primary-cta.tsx";
import { useDocumentTitle } from "@/lib/use-document-title.ts";

export default function NotFoundPage() {
  useDocumentTitle("Không tìm thấy trang");

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col items-center px-2 py-16 text-center sm:py-24">
      <PageBackdrop variant="ascii" />
      <p className="text-caption font-semibold uppercase tracking-[0.18em] text-primary">Lỗi 404</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
        Không tìm thấy trang
      </h1>
      <p className="mt-3 max-w-md text-body text-muted-foreground">
        Đường dẫn này không tồn tại hoặc đã được thay đổi. Kiểm tra lại liên kết, hoặc quay về
        trang chủ để xem sự kiện đang mở.
      </p>
      <PrimaryCta as={Link} to="/" glow={0.5} className="mt-7 px-4 text-sm">
        Về trang chủ
      </PrimaryCta>
    </div>
  );
}
