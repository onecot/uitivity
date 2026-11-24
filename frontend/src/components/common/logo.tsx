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
  const transparent = /\.(png|svg|webp)(\?|#|$)/i.test(src);

  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      className={cn(
        "shrink-0 rounded-control object-contain",
        tile || transparent ? "bg-white p-0.5" : "",
        className,
      )}
    />
  );
}
