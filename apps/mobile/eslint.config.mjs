import base from "@mentor/config/eslint/base";

export default [
  ...base,
  {
    ignores: [".expo/**", "dist/**", "node_modules/**", "metro.config.js"],
  },
  {
    // Node release scripts (scripts/eas-update.mjs), not app code.
    files: ["scripts/**/*.mjs"],
    languageOptions: { globals: { process: "readonly", console: "readonly" } },
  },
];
