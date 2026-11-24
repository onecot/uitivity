import LatticeLoader from "@/components/reactbits/LatticeLoader/LatticeLoader.tsx";
import { useControlTheme } from "@/lib/use-control-theme.ts";

/** Route-boot / "server waking" indicator; list skeletons stay in place. */
export function Lattice({ label = "Đang tải…" }: { label?: string }) {
  const theme = useControlTheme();

  return (
    <LatticeLoader
      label={label}
      status="working"
      color={theme.primary}
      doneColor={theme.dark ? "#47cd89" : "#067647"}
      errorColor={theme.dark ? "#f97066" : "#d92d20"}
      cellSize={5}
      gap={2}
      fontSize={13}
      glow={false}
    />
  );
}
