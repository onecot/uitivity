import DotGrid from "@/components/reactbits/DotGrid/DotGrid.tsx";
import GradientASCII from "@/components/reactbits/GradientASCII/GradientASCII.tsx";
import { useControlTheme } from "@/lib/use-control-theme.ts";

/**
 * Fixed page texture that stays put while the list scrolls. The dot grid reacts
 * to the pointer but the layer ignores clicks, so it never sits between the
 * cursor and a control; the ASCII field is reserved for the error screen.
 */
export function PageBackdrop({ variant = "dots" }: { variant?: "dots" | "ascii" }) {
  const theme = useControlTheme();

  if (variant === "ascii") {
    return (
      <div className="pointer-events-none fixed inset-0 -z-10" aria-hidden="true">
        <GradientASCII
          key={theme.dark ? "dark" : "light"}
          lightMode={!theme.dark}
          colors={
            theme.dark ? ["#6f9bff", "#a78bfa", "#47cd89"] : ["#155eef", "#7c3aed", "#47cd89"]
          }
          shape="horizon"
          cellSize={18}
          glyphOpacity={theme.dark ? 0.18 : 0.12}
          glow={0.25}
          gradientOpacity={0.18}
          speed={0.2}
          mouseInteraction
          intro
        />
        <div className="absolute inset-0 bg-gradient-to-b from-background/80 via-background/55 to-background/85" />
      </div>
    );
  }

  return (
    <div
      className="pointer-events-none fixed inset-0 -z-10 [mask-image:radial-gradient(130%_100%_at_50%_0%,black,transparent)]"
      aria-hidden="true"
    >
      <DotGrid
        dotSize={2}
        gap={22}
        baseColor={theme.muted}
        activeColor={theme.primary}
        opacity={theme.dark ? 0.28 : 0.22}
        proximity={140}
        strength={0.7}
        glow={0.5}
        clickShock={false}
      />
    </div>
  );
}
