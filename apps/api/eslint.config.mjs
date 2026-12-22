import base from "@mentor/config/eslint/base";

// Scoped API CI builds only API dependencies, so another app's source may not even resolve.
// Matches `../web/src/…` and the repo-root spelling `../apps/web/src/…`.
const OTHER_APP = String.raw`^(\.\.\/)+(apps\/)?(web|admin|mobile)\/src\/`;
const MESSAGE = "Test another app's code inside that app.";

export default [
  ...base,
  {
    languageOptions: {
      parserOptions: {
        sourceType: "module",
      },
    },
    rules: {
      "no-restricted-imports": ["error", { patterns: [{ regex: OTHER_APP, message: MESSAGE }] }],
      // no-restricted-imports does not visit `import()`.
      "no-restricted-syntax": ["error", { selector: `ImportExpression[source.value=/${OTHER_APP}/]`, message: MESSAGE }],
    },
  },
];
