import { Link } from "react-router-dom";
import { Logo } from "@/components/common/logo.tsx";
import { UsersIcon } from "@/components/icons.tsx";
import { Card } from "@/components/ui/card.tsx";
import { coverTint } from "@/lib/cover-tint.ts";
import { cn } from "@/lib/utils.ts";
import type { ClubSummary } from "@/types/api.ts";

/** One club in the browse grid. The whole card is the tap target. */
export function ClubCard({ club }: { club: ClubSummary }) {
  const tint = coverTint(club.name);
  const initial = club.name.trim().charAt(0).toUpperCase();

  return (
    <Link
      to={`/clubs/${club.id}`}
      className={cn(
        "group block rounded-card transition-transform hover:-translate-y-0.5 focus-visible:outline-none",
        "focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
      )}
    >
      <Card className="flex h-full flex-col gap-3 p-5 transition-colors group-hover:border-primary/40">
        <div className="flex items-start gap-3">
          {club.logoUrl ? (
            <Logo src={club.logoUrl} className="size-11" />
          ) : (
            <span
              aria-hidden="true"
              className={cn(
                "flex size-11 shrink-0 items-center justify-center rounded-control text-base font-semibold",
                tint.bg,
                tint.text,
              )}
            >
              {initial}
            </span>
          )}
          <h2 className="min-w-0 text-base font-semibold tracking-tight text-foreground">
            {club.name}
          </h2>
        </div>
        <p className="line-clamp-3 flex-1 text-sm text-muted-foreground">
          {club.description ?? "CLB này chưa có mô tả."}
        </p>
        <p className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <UsersIcon className="size-4" />
            {club.memberCount} thành viên
          </span>
          <span aria-hidden="true" className="text-primary transition-transform group-hover:translate-x-1">
            →
          </span>
        </p>
      </Card>
    </Link>
  );
}
