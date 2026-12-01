import SpringCheck, {
  type SpringCheckProps,
} from "@/components/reactbits/SpringCheck/SpringCheck.tsx";
import { useControlTheme } from "@/lib/use-control-theme.ts";

type CheckProps = Omit<SpringCheckProps, "color" | "fillColor" | "checkColor">;

/** Checkbox row; strike is opt-in because settings are not completed tasks. */
export function Check({ strike = "none", ...props }: CheckProps) {
  const theme = useControlTheme();

  return (
    <SpringCheck
      color={theme.ink}
      fillColor={theme.primaryFill}
      checkColor={theme.primaryForeground}
      boxSize={20}
      boxRadius={6}
      fontSize={14}
      strike={strike}
      {...props}
    />
  );
}
