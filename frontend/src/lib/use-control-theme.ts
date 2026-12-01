import { useDarkMode } from "@/lib/use-dark-mode.ts";

export type ControlTheme = {
  dark: boolean;
  surface: string;
  ink: string;
  muted: string;
  track: string;
  primary: string;
  primaryFill: string;
  primaryForeground: string;
  border: string;
};

/**
 * React Bits controls take literal colours, not CSS variables. One palette keeps
 * every switch, radio and select on the same theme tokens as the rest of the UI.
 */
export function useControlTheme(): ControlTheme {
  const dark = useDarkMode();

  return dark
    ? {
        dark,
        surface: "#121826",
        ink: "#e6e9ef",
        muted: "#9aa4b2",
        track: "#1a2030",
        primary: "#6f9bff",
        primaryFill: "#2563eb",
        primaryForeground: "#ffffff",
        border: "#232a3a",
      }
    : {
        dark,
        surface: "#ffffff",
        ink: "#101828",
        muted: "#667085",
        track: "#f2f4f7",
        primary: "#155eef",
        primaryFill: "#155eef",
        primaryForeground: "#ffffff",
        border: "#eaecf0",
      };
}
