import { Link } from "react-router-dom";
import { useDocumentTitle } from "@/lib/use-document-title.ts";
import { ShieldIcon } from "@/components/icons.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";

export default function AccessDeniedPage() {
  useDocumentTitle("Không có quyền truy cập");
  return (
    <div className="mx-auto max-w-md py-10">
      <Card>
        <CardContent className="space-y-3 p-6 text-center">
          <span className="mx-auto flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <ShieldIcon className="size-5" />
          </span>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">
            Bạn không có quyền truy cập
          </h1>
          <p className="text-sm text-muted-foreground">
            Chỉ quản lý câu lạc bộ hoặc nhân sự khoa phụ trách sự kiện mới truy cập được trang
            này.
          </p>
          <div className="pt-2">
            <Button asChild variant="secondary">
              <Link to="/events">Về danh sách sự kiện</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
