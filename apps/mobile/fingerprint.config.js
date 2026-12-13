const { relative } = require("node:path");
const { DEFAULT_SOURCE_SKIPS, SourceSkips } = require("expo/fingerprint");

// Firebase's Android file exists only on EAS (a file environment variable), so a build on EAS and
// `eas update` or `eas build` on a developer machine would compute different runtime versions: the
// build stops, and updates never reach Android. It only configures push, so the hash leaves it out.
const googleServices = process.env.GOOGLE_SERVICES_JSON;
const googleServicesPaths = [
  "google-services.json",
  ...(googleServices ? [relative(__dirname, googleServices).replaceAll("\\", "/")] : []),
];

/** @type {import('expo/fingerprint').Config} */
module.exports = {
  ignorePaths: googleServicesPaths,
  // `extra` (API URL, ad units, app env) is read in JS only and every update ships its own copy, so it
  // must not move the runtime version: an env change would otherwise cut installed apps off from updates.
  sourceSkips: DEFAULT_SOURCE_SKIPS | SourceSkips.ExpoConfigExtraSection,
};
