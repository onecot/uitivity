import type { ReactNode } from "react";
import GradientASCII from "@/components/reactbits/GradientASCII/GradientASCII.tsx";
import { GlassPanel } from "@/components/ui/glass-panel.tsx";
import { useDarkMode } from "@/lib/use-dark-mode.ts";

/**
 * Auth layout: the ASCII field fills the whole main area, the copy sits on top
 * of it and the form lives in one glass panel so the animation never swallows
 * the fields. Both auth screens share this shell.
 */
export function AuthShell({ aside, children }: { aside: ReactNode; children: ReactNode }) {
  const dark = useDarkMode();

  return (
    <div className="relative -mx-4 -mt-6 -mb-28 min-h-[calc(100dvh-4rem)] overflow-hidden sm:-mx-6 md:-mb-16">
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <GradientASCII
          key={dark ? "dark" : "light"}
          lightMode={!dark}
          colors={dark ? ["#6f9bff", "#a78bfa", "#47cd89"] : ["#155eef", "#7c3aed", "#47cd89"]}
          shape="horizon"
          cellSize={16}
          glyphOpacity={dark ? 0.32 : 0.28}
          glow={dark ? 0.4 : 0.22}
          gradientOpacity={dark ? 0.32 : 0.3}
          speed={0.28}
          mouseInteraction
          intro
        />
        <div className="absolute inset-0 bg-gradient-to-b from-background/70 via-background/35 to-background/80" />
      </div>

      <div className="relative mx-auto flex min-h-[calc(100dvh-4rem)] w-full max-w-5xl flex-col justify-center gap-8 px-4 py-10 sm:px-6 lg:grid lg:grid-cols-[1fr_minmax(392px,430px)] lg:items-center lg:gap-16 lg:py-14">
        <aside className="mx-auto hidden max-w-md space-y-6 lg:block">{aside}</aside>

        <GlassPanel>{children}</GlassPanel>
      </div>
    </div>
  );
}
