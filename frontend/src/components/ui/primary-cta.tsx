import type { ElementType } from "react";
import StarBorder, { type StarBorderProps } from "@/components/reactbits/StarBorder/StarBorder.tsx";
import { useDarkMode } from "@/lib/use-dark-mode.ts";
import { cn } from "@/lib/utils.ts";

/**
 * Single source of truth for the primary animated CTA (ReactBits StarBorder).
 * Uses --color-primary-fill + --color-primary-foreground so dark/light contrast
 * stays consistent across every screen.
 */
export function PrimaryCta<T extends ElementType = "button">({
  className,
  ...props
}: StarBorderProps<T>) {
  const dark = useDarkMode();

  return (
    <StarBorder
      radius={8}
      thickness={1}
      duration={7}
      hover="brighten"
      backgroundColor="var(--color-primary-fill)"
      textColor="var(--color-primary-foreground)"
      color={dark ? "#6f9bff" : "#155eef"}
      trailColor={dark ? "#a78bfa" : "#7c3aed"}
      borderColor="rgba(255,255,255,0.28)"
      className={cn(
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        className,
      )}
      {...(props as StarBorderProps<T>)}
    />
  );
}
