import { Link } from "react-router-dom";
import { UsersIcon } from "@/components/icons.tsx";
import { Card } from "@/components/ui/card.tsx";
import { cn } from "@/lib/utils.ts";
import type { ClubSummary } from "@/types/api.ts";

/** One club in the browse grid. The whole card is the tap target. */
export function ClubCard({ club }: { club: ClubSummary }) {
  return (
    <Link
      to={`/clubs/${club.id}`}
      className={cn(
        "group block rounded-card focus-visible:outline-none",
        "focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
      )}
    >
      <Card className="flex h-full flex-col gap-3 p-5 transition-colors group-hover:border-primary/40">
        <h2 className="text-base font-semibold tracking-tight text-foreground">{club.name}</h2>
        <p className="line-clamp-3 flex-1 text-sm text-muted-foreground">
          {club.description ?? "CLB này chưa có mô tả."}
        </p>
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <UsersIcon className="size-4" />
          {club.memberCount} thành viên
        </p>
      </Card>
    </Link>
  );
}
