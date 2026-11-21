import { useEffect } from "react";
import { school } from "@/config/school.ts";

/** Keeps the browser tab title specific to the current screen. */
export function useDocumentTitle(title?: string): void {
  useEffect(() => {
    document.title = title
      ? `${title} · ${school.appName}`
      : `${school.appName} — CLB & sự kiện UIT`;
  }, [title]);
}
