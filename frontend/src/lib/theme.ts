/**
 * Theme preference, stored per browser (not per account): a guest can choose a
 * theme too, and the choice has to apply before the first paint. `system` is a
 * third choice, not the default; the default is light.
 */
export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "uitivity.theme";
export const DEFAULT_THEME: ThemePreference = "light";

const ORDER: ThemePreference[] = ["light", "dark", "system"];

/** Cycles light → dark → system → light. */
export function nextTheme(current: ThemePreference): ThemePreference {
  const index = ORDER.indexOf(current);
  return ORDER[(index + 1) % ORDER.length] ?? DEFAULT_THEME;
}

/** A preference plus the operating system setting decide the painted class. */
export function resolveTheme(preference: ThemePreference, systemPrefersDark: boolean): ResolvedTheme {
  if (preference === "system") {
    return systemPrefersDark ? "dark" : "light";
  }
  return preference;
}

/** Ignores anything unknown, so a stale value can never break the page. */
export function parseTheme(value: string | null | undefined): ThemePreference {
  return value === "light" || value === "dark" || value === "system" ? value : DEFAULT_THEME;
}

export function themeLabel(preference: ThemePreference): string {
  if (preference === "dark") {
    return "Tối";
  }
  if (preference === "system") {
    return "Theo hệ thống";
  }
  return "Sáng";
}
