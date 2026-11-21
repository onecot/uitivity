import type { ComponentProps } from "react";
import { cn } from "@/lib/utils.ts";

function Skeleton({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("animate-pulse rounded-control bg-muted", className)}
      {...props}
    />
  );
}

export { Skeleton };
