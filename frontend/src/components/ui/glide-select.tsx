import GlideSelectPrimitive, {
  type GlideSelectProps,
} from "@/components/reactbits/GlideSelect/GlideSelect.tsx";
import { useControlTheme } from "@/lib/use-control-theme.ts";
import { cn } from "@/lib/utils.ts";

type GlideSelectFieldProps = Omit<
  GlideSelectProps,
  "accentColor" | "surfaceColor" | "highlightColor" | "textColor"
>;

/** Select for filters and settings; forms keep the Radix select for semantics. */
export function GlideSelect({ className, ...props }: GlideSelectFieldProps) {
  const theme = useControlTheme();

  return (
    <GlideSelectPrimitive
      className={cn("[&>button]:h-9! [&>button]:ring-1 [&>button]:ring-input [&>button]:ring-inset", className)}
      size="md"
      radius={12}
      accentColor={theme.primary}
      surfaceColor={theme.surface}
      highlightColor={theme.track}
      textColor={theme.ink}
      {...props}
    />
  );
}
