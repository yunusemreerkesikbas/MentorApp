const { relative } = require("node:path");
const { DEFAULT_SOURCE_SKIPS, SourceSkips } = require("expo/fingerprint");

// Firebase's Android and iOS files exist only on EAS (file environment variables), so a build on EAS and
// `eas update` or `eas build` on a developer machine would compute different runtime versions: the build
// stops, and updates never reach the app. They only name the Firebase project, so the hash leaves them out.
const googleServicesPaths = [
  "google-services.json",
  "GoogleService-Info.plist",
  ...[process.env.GOOGLE_SERVICES_JSON, process.env.GOOGLE_SERVICES_PLIST]
    .filter(Boolean)
    .map((file) => relative(__dirname, file).replaceAll("\\", "/")),
];

/** @type {import('expo/fingerprint').Config} */
module.exports = {
  ignorePaths: googleServicesPaths,
  // `extra` (API URL, ad units, app env) is read in JS only and every update ships its own copy, so it
  // must not move the runtime version: an env change would otherwise cut installed apps off from updates.
  sourceSkips: DEFAULT_SOURCE_SKIPS | SourceSkips.ExpoConfigExtraSection,
};
