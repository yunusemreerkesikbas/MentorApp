import base from "@mentor/config/eslint/base";

export default [
  ...base,
  {
    ignores: [".expo/**", "dist/**", "node_modules/**", "metro.config.js"],
  },
  {
    // Node scripts (release and asset baking), not app code.
    files: ["scripts/**/*.mjs"],
    languageOptions: { globals: { process: "readonly", console: "readonly", URL: "readonly", Buffer: "readonly", document: "readonly", Image: "readonly" } },
  },
];
