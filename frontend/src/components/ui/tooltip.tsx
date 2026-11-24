import WarmTooltip, {
  type WarmTooltipProps,
} from "@/components/reactbits/WarmTooltip/WarmTooltip.tsx";
import { useControlTheme } from "@/lib/use-control-theme.ts";

type TooltipProps = Omit<WarmTooltipProps, "surfaceColor" | "inkColor">;

/** Tooltip for icon-only controls; follows the same surface tokens. */
export function Tooltip(props: TooltipProps) {
  const theme = useControlTheme();

  return (
    <WarmTooltip
      surfaceColor={theme.surface}
      inkColor={theme.ink}
      radius={8}
      className="border border-border shadow-md"
      {...props}
    />
  );
}
