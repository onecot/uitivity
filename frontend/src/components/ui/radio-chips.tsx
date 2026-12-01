import JellyRadio, {
  type JellyRadioProps,
} from "@/components/reactbits/JellyRadio/JellyRadio.tsx";
import { useControlTheme } from "@/lib/use-control-theme.ts";
import { cn } from "@/lib/utils.ts";

type RadioChipsProps = Omit<JellyRadioProps, "chipColor" | "activeColor" | "textColor" | "activeTextColor">;

/** Chip radio group: 28px chip, 12% swell, 44px hit area. */
export function RadioChips({ className, ...props }: RadioChipsProps) {
  const theme = useControlTheme();

  return (
    <JellyRadio
      size="sm"
      radius={8}
      swell={0.12}
      barge={4}
      chipColor={theme.track}
      activeColor={theme.primaryFill}
      textColor={theme.ink}
      activeTextColor={theme.primaryForeground}
      className={cn("flex-wrap [&>button]:min-h-11", className)}
      {...props}
    />
  );
}
