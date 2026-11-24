import type { ComponentProps } from "react";
import { Link } from "react-router-dom";
import PillNav, {
  type PillNavItem,
} from "@/components/reactbits/PillNav/PillNav.tsx";
import { useControlTheme } from "@/lib/use-control-theme.ts";

type RouterLinkProps = {
  href?: string;
} & Omit<ComponentProps<typeof Link>, "to">;

function RouterLink({ href = "/", ...props }: RouterLinkProps) {
  return <Link to={href} {...props} />;
}

/** Desktop navigation only; the mobile bottom bar stays as it is. */
export function PillNavMenu({
  items,
  activeHref,
  ariaLabel,
}: {
  items: PillNavItem[];
  activeHref: string;
  ariaLabel: string;
}) {
  const theme = useControlTheme();

  return (
    <PillNav
      items={items}
      activeHref={activeHref}
      linkComponent={RouterLink}
      theme={theme.dark ? "dark" : "light"}
      surface="none"
      size="md"
      layout="joined"
      indicator="pill"
      hoverEffect="fill"
      highlightColor={theme.dark ? "#1b2a4a" : "#eff4ff"}
      highlightTextColor={theme.dark ? "#6f9bff" : "#155eef"}
      textColor={theme.muted}
      ariaLabel={ariaLabel}
      collapse="never"
    />
  );
}
