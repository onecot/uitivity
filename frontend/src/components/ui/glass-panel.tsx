import type { ReactNode } from "react";
import GlassSurface, {
  type GlassSurfaceProps,
} from "@/components/reactbits/GlassSurface/GlassSurface.tsx";
import { cn } from "@/lib/utils.ts";

/**
 * One glass panel for the auth screens: the ReactBits surface gives the
 * refraction at the edges, a token scrim keeps the form readable in both
 * themes. Callers only pass layout classes.
 */
export function GlassPanel({
  className,
  children,
  ...props
}: GlassSurfaceProps & { children: ReactNode }) {
  return (
    <GlassSurface
      width="100%"
      height="auto"
      borderRadius={20}
      borderWidth={0.06}
      brightness={62}
      opacity={0.9}
      blur={10}
      backgroundOpacity={0.42}
      saturation={1.05}
      className={cn("mx-auto w-full max-w-md lg:max-w-none", className)}
      {...props}
    >
      <div className="relative w-full">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[18px] bg-background/70"
        />
        <div className="relative">{children}</div>
      </div>
    </GlassSurface>
  );
}
