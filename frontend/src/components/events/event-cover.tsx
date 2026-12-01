import { useState } from "react";
import { coverTint } from "@/lib/cover-tint.ts";
import { cn } from "@/lib/utils.ts";

type EventCoverProps = {
  coverUrl: string | null;
  name: string;
  organizerName: string;
  className?: string;
};

/** Real cover when available, otherwise a soft block keyed by the organizer. */
export function EventCover({ coverUrl, name, organizerName, className }: EventCoverProps) {
  const [failed, setFailed] = useState(false);

  if (coverUrl && !failed) {
    return (
      <img
        src={coverUrl}
        alt={`Ảnh bìa ${name}`}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
        className={cn("size-full object-cover", className)}
      />
    );
  }

  const tint = coverTint(organizerName);
  const initial = organizerName.trim().charAt(0).toUpperCase();

  return (
    <div
      aria-hidden="true"
      className={cn(
        "flex size-full flex-col items-center justify-center gap-3 px-4 text-center",
        tint.bg,
        className,
      )}
    >
      <span className={cn("text-4xl font-semibold leading-none", tint.text)}>{initial}</span>
      <span
        className={cn(
          "line-clamp-2 text-caption font-medium uppercase tracking-[0.14em]",
          tint.text,
        )}
      >
        {organizerName}
      </span>
    </div>
  );
}
