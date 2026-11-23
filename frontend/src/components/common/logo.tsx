import { cn } from "@/lib/utils.ts";

/**
 * Club and faculty logos always sit on white. Many official marks are dark or
 * transparent, and white keeps them readable on both the light and dark theme.
 */
export function Logo({
  src,
  className,
}: {
  src: string;
  className?: string;
}) {
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      className={cn("shrink-0 rounded-control bg-white object-contain p-0.5", className)}
    />
  );
}
