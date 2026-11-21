/**
 * Deterministic tint for missing images. The palette lives in `index.css`
 * (`--color-cover-*`) so the fallback is recolored in one place.
 */
const TINTS = [
  { bg: "bg-cover-1", text: "text-cover-1-foreground" },
  { bg: "bg-cover-2", text: "text-cover-2-foreground" },
  { bg: "bg-cover-3", text: "text-cover-3-foreground" },
  { bg: "bg-cover-4", text: "text-cover-4-foreground" },
] as const;

export function coverTint(seed: string) {
  let hash = 0;
  for (const char of seed) {
    hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 9973;
  }
  return TINTS[hash % TINTS.length] ?? TINTS[0];
}
