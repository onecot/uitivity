import CountUp from "@/components/reactbits/CountUp/CountUp.tsx";

/** Animated number; falls back to plain text with reduced motion inside. */
export function Counter({
  to,
  suffix = "",
  className,
}: {
  to: number;
  suffix?: string;
  className?: string;
}) {
  return (
    <CountUp
      to={to}
      suffix={suffix}
      duration={1.2}
      trigger="view"
      className={className}
    />
  );
}
