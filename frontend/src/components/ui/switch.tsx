import SquishSwitch, {
  type SquishSwitchProps,
} from "@/components/reactbits/SquishSwitch/SquishSwitch.tsx";
import { useControlTheme } from "@/lib/use-control-theme.ts";

type SwitchProps = Omit<
  SquishSwitchProps,
  "trackColor" | "trackOnColor" | "thumbColor" | "thumbOnColor"
>;

/** 52×30 switch; the component extends its own hit area to 46px. */
export function Switch(props: SwitchProps) {
  const theme = useControlTheme();

  return (
    <SquishSwitch
      width={52}
      height={30}
      radius={15}
      trackColor={theme.track}
      trackOnColor={theme.primaryFill}
      thumbColor={theme.surface}
      thumbOnColor={theme.surface}
      {...props}
    />
  );
}
