import { useState } from "react";
import { cn } from "@/lib/utils.ts";

/**
 * Club and faculty logos. A transparent mark (png/svg/webp) gets a white tile so
 * it stays readable in both themes; an opaque image (jpg) keeps its own
 * background and fills the tile, so no white frame shows around it.
 */
export function Logo({
  src,
  className,
  tile = false,
}: {
  src: string;
  className?: string;
  /** Force the white square used in unit lists so every cell is identical. */
  tile?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const transparent = /\.(png|svg|webp)(\?|#|$)/i.test(src);

  if (failed) {
    return (
      <span
        aria-hidden="true"
        className={cn(
          "inline-block shrink-0 rounded-control bg-muted",
          className,
        )}
      />
    );
  }

  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      onError={() => setFailed(true)}
      className={cn(
        "shrink-0 rounded-control object-contain",
        tile || transparent ? "bg-white p-0.5" : "",
        className,
      )}
    />
  );
}
