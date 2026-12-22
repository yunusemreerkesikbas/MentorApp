import base from "@mentor/config/eslint/base";

export default [
  ...base,
  {
    languageOptions: {
      parserOptions: {
        sourceType: "module",
      },
    },
    rules: {
      // Scoped API CI builds only API dependencies, so another app's source may not even resolve.
      "no-restricted-imports": ["error", {
        patterns: [{ regex: "^(\\.\\./)+(web|admin|mobile)/src/", message: "Test another app's code inside that app." }],
      }],
    },
  },
];
