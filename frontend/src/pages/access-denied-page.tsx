import { Link } from "react-router-dom";
import StarBorder from "@/components/reactbits/StarBorder/StarBorder.tsx";
import { useDocumentTitle } from "@/lib/use-document-title.ts";
import { useDarkMode } from "@/lib/use-landing-data.ts";

export default function AccessDeniedPage() {
  useDocumentTitle("Không có quyền truy cập");
  const dark = useDarkMode();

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
      <StarBorder
        as={Link}
        to="/events"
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
        className="mt-7 min-h-12 px-5 text-sm"
      >
        Về danh sách sự kiện
      </StarBorder>
    </div>
  );
}
