import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

const customTwMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      // Custom --text-* tokens in index.css are font sizes, not text colors.
      "font-size": [{ text: ["brand", "body", "meta", "caption"] }],
    },
  },
});

/** Merges conditional classes and resolves Tailwind conflicts. */
export function cn(...inputs: ClassValue[]) {
  return customTwMerge(clsx(inputs));
}
