import { Link } from "react-router-dom";
import { PageBackdrop } from "@/components/layout/page-backdrop.tsx";
import StarBorder from "@/components/reactbits/StarBorder/StarBorder.tsx";
import { useDocumentTitle } from "@/lib/use-document-title.ts";
import { useDarkMode } from "@/lib/use-dark-mode.ts";

export default function NotFoundPage() {
  useDocumentTitle("Không tìm thấy trang");
  const dark = useDarkMode();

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
      <StarBorder
        as={Link}
        to="/"
        theme={dark ? "dark" : "light"}
        color={dark ? "#6f9bff" : "#155eef"}
        trailColor={dark ? "#a78bfa" : "#7c3aed"}
        backgroundColor={dark ? "#6f9bff" : "#155eef"}
        textColor={dark ? "#0b0f17" : "#ffffff"}
        borderColor={dark ? "#6f9bff" : "#155eef"}
        radius={8}
        thickness={1}
        duration={7}
        glow={0.5}
        hover="brighten"
        className="mt-7 px-4 text-sm"
      >
        Về trang chủ
      </StarBorder>
    </div>
  );
}
