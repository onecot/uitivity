import { Link } from "react-router-dom";
import { useDocumentTitle } from "@/lib/use-document-title.ts";
import { Button } from "@/components/ui/button.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";

export default function NotFoundPage() {
  useDocumentTitle("Không tìm thấy trang");
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <Card>
        <CardContent className="space-y-3 p-6">
          <p className="text-sm font-medium text-primary">404</p>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">
            Không tìm thấy trang
          </h1>
          <p className="text-sm text-muted-foreground">
            Đường dẫn này không tồn tại hoặc đã được thay đổi.
          </p>
          <div className="pt-2">
            <Button asChild>
              <Link to="/">Về trang sự kiện</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
