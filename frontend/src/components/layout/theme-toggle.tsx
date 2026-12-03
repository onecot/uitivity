import { useEffect, useState } from "react";
import { MonitorIcon, MoonIcon, SunIcon } from "@/components/icons.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Tooltip } from "@/components/ui/tooltip.tsx";
import {
  THEME_STORAGE_KEY,
  nextTheme,
  parseTheme,
  resolveTheme,
  themeLabel,
  type ThemePreference,
} from "@/lib/theme.ts";

function applyTheme(preference: ThemePreference): void {
  const systemPrefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const dark = resolveTheme(preference, systemPrefersDark) === "dark";

  document.documentElement.classList.toggle("dark", dark);
  document.documentElement.dataset.theme = preference;
}

/** One button, three states: light, dark and follow the operating system. */
export function ThemeToggle() {
  const [preference, setPreference] = useState<ThemePreference>(() => {
    try {
      return parseTheme(localStorage.getItem(THEME_STORAGE_KEY));
    } catch {
      return "light";
    }
  });

  useEffect(() => {
    applyTheme(preference);

    if (preference !== "system") {
      return;
    }

    // "System" keeps following the OS while the tab stays open.
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = () => applyTheme("system");
    query.addEventListener("change", handler);
    return () => query.removeEventListener("change", handler);
  }, [preference]);

  function cycle() {
    const next = nextTheme(preference);
    setPreference(next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Private mode can block storage; the choice still applies for this tab.
    }
  }

  const label = themeLabel(preference);
  const Icon = preference === "dark" ? MoonIcon : preference === "system" ? MonitorIcon : SunIcon;

  return (
    <Tooltip content={`Giao diện: ${label}`} side="bottom">
      <span className="inline-flex">
        <Button
          variant="ghost"
          size="icon"
          className="size-11 md:size-9"
          onClick={cycle}
          aria-label={`Giao diện: ${label}. Nhấn để đổi.`}
        >
          <Icon />
        </Button>
      </span>
    </Tooltip>
  );
}
