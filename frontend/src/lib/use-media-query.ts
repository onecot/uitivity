import { useEffect, useState } from "react";

/**
 * CSS-only breakpoints hide content but leave it mounted, which duplicates
 * form controls in the accessibility tree. Screens with two layouts (a mobile
 * panel and a desktop rail) use this to render exactly one.
 */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(
    () => typeof window !== "undefined" && window.matchMedia(query).matches,
  );

  useEffect(() => {
    const list = window.matchMedia(query);
    const update = () => setMatches(list.matches);
    update();
    list.addEventListener("change", update);
    return () => list.removeEventListener("change", update);
  }, [query]);

  return matches;
}
