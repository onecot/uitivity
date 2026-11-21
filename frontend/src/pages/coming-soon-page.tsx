import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";

type ComingSoonPageProps = {
  title: string;
  description: string;
};

/** Route placeholder that proves guards work without pretending a feature exists. */
export default function ComingSoonPage({ title, description }: ComingSoonPageProps) {
  return (
    <div className="mx-auto max-w-lg py-10">
      <Card>
        <CardContent className="space-y-3 p-6 text-center">
          <h1 className="text-xl font-semibold tracking-tight text-foreground">{title}</h1>
          <p className="text-sm text-muted-foreground">{description}</p>
          <p className="text-sm text-muted-foreground">
            Màn hình này sẽ có trong bản tiếp theo.
          </p>
          <div className="pt-2">
            <Button asChild variant="secondary">
              <Link to="/">Về danh sách sự kiện</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
