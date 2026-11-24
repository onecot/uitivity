import type { ReactNode } from "react";
import GradientASCII from "@/components/reactbits/GradientASCII/GradientASCII.tsx";
import { useDarkMode } from "@/lib/use-dark-mode.ts";

/**
 * Auth layout: a quiet ASCII field fills the viewport, the copy sits on it and
 * the form lives in one plain card. Content starts near the top of the page;
 * nothing is vertically centred. Both auth screens share this shell.
 */
export function AuthShell({ aside, children }: { aside: ReactNode; children: ReactNode }) {
  const dark = useDarkMode();

  return (
    <div className="relative min-h-[calc(100dvh-4rem)]">
      <div className="pointer-events-none fixed inset-0 -z-10" aria-hidden="true">
        <GradientASCII
          key={dark ? "dark" : "light"}
          lightMode={!dark}
          colors={dark ? ["#6f9bff", "#a78bfa", "#47cd89"] : ["#155eef", "#7c3aed", "#47cd89"]}
          shape="horizon"
          cellSize={18}
          glyphOpacity={dark ? 0.16 : 0.1}
          glow={dark ? 0.22 : 0.12}
          gradientOpacity={dark ? 0.16 : 0.1}
          speed={0.2}
          mouseInteraction
          intro
        />
        <div className="absolute inset-0 bg-gradient-to-b from-background/90 via-background/75 to-background/95" />
      </div>

      <div className="relative mx-auto grid w-full max-w-5xl gap-10 pt-10 pb-16 sm:px-6 lg:grid-cols-[1fr_minmax(392px,430px)] lg:items-start lg:gap-16 lg:pt-16">
        <aside className="mx-auto hidden max-w-md space-y-6 lg:block">{aside}</aside>

        <div className="mx-auto w-full max-w-md rounded-card border border-border bg-card p-6 sm:p-8 lg:max-w-none">
          {children}
        </div>
      </div>
    </div>
  );
}
