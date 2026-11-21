import { cn } from "@/lib/utils.ts";

const TINTS = [
  { bg: "bg-primary-soft", text: "text-primary" },
  { bg: "bg-success-soft", text: "text-success" },
  { bg: "bg-warning-soft", text: "text-warning" },
  { bg: "bg-muted", text: "text-muted-foreground" },
] as const;

/** Deterministic tint so the same organizer always gets the same fallback. */
function tintFor(seed: string) {
  let hash = 0;
  for (const char of seed) {
    hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 9973;
  }
  return TINTS[hash % TINTS.length] ?? TINTS[0];
}

type EventCoverProps = {
  coverUrl: string | null;
  name: string;
  organizerName: string;
  className?: string;
};

/** Real cover when available, otherwise a soft block keyed by the organizer. */
export function EventCover({ coverUrl, name, organizerName, className }: EventCoverProps) {
  if (coverUrl) {
    return (
      <img
        src={coverUrl}
        alt={`Ảnh bìa ${name}`}
        loading="lazy"
        className={cn("size-full object-cover", className)}
      />
    );
  }

  const tint = tintFor(organizerName);
  const initial = organizerName.trim().charAt(0).toUpperCase();

  return (
    <div
      aria-hidden="true"
      className={cn(
        "flex size-full flex-col items-center justify-center gap-2 px-4 text-center",
        tint.bg,
        className,
      )}
    >
      <span className={cn("text-4xl font-semibold leading-none", tint.text)}>{initial}</span>
      <span className={cn("line-clamp-2 text-xs font-medium", tint.text)}>{organizerName}</span>
    </div>
  );
}
