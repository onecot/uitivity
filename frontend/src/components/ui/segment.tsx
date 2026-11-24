import RubberSegment, {
  type RubberSegmentProps,
} from "@/components/reactbits/RubberSegment/RubberSegment.tsx";
import { useControlTheme } from "@/lib/use-control-theme.ts";

type SegmentProps = Omit<
  RubberSegmentProps,
  "trackColor" | "thumbColor" | "textColor" | "activeTextColor"
>;

/** Filter strip with the house size: 36px visual, 44px minimum slot. */
export function Segment(props: SegmentProps) {
  const theme = useControlTheme();

  return (
    <RubberSegment
      size="lg"
      radius={8}
      trackColor={theme.track}
      thumbColor={theme.surface}
      textColor={theme.muted}
      activeTextColor={theme.ink}
      {...props}
    />
  );
}
