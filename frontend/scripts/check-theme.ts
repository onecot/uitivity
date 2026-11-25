/**
 * Plain Node check for the theme preference helpers.
 * Run: `node frontend/scripts/check-theme.ts`.
 */
import assert from "node:assert/strict";
import {
  DEFAULT_THEME,
  nextTheme,
  parseTheme,
  resolveTheme,
  themeLabel,
} from "../src/lib/theme.ts";

const checks: Array<[string, () => void]> = [
  ["light is the default, never system", () => assert.equal(DEFAULT_THEME, "light")],
  [
    "the button cycles light, dark, system and back",
    () => {
      assert.equal(nextTheme("light"), "dark");
      assert.equal(nextTheme("dark"), "system");
      assert.equal(nextTheme("system"), "light");
    },
  ],
  [
    "system follows the operating system, the other choices do not",
    () => {
      assert.equal(resolveTheme("system", true), "dark");
      assert.equal(resolveTheme("system", false), "light");
      assert.equal(resolveTheme("light", true), "light");
      assert.equal(resolveTheme("dark", false), "dark");
    },
  ],
  [
    "a stored value that is not a known choice falls back to light",
    () => {
      assert.equal(parseTheme("sepia"), "light");
      assert.equal(parseTheme(null), "light");
      assert.equal(parseTheme("system"), "system");
    },
  ],
  [
    "labels are Vietnamese",
    () => {
      assert.equal(themeLabel("light"), "Sáng");
      assert.equal(themeLabel("dark"), "Tối");
      assert.equal(themeLabel("system"), "Theo hệ thống");
    },
  ],
];

let failed = 0;
for (const [name, run] of checks) {
  try {
    run();
    console.log(`ok   ${name}`);
  } catch (error) {
    failed += 1;
    console.log(`FAIL ${name}`);
    console.log(error instanceof Error ? error.message : error);
  }
}
console.log(`\n${checks.length - failed}/${checks.length} checks passed`);
if (failed > 0) {
  process.exit(1);
}
