// `extra` (API URL, ad units, app env) is read in JS only and every update ships its own copy, so it
// must not move the runtime version: an env change would otherwise cut installed apps off from updates.
const { DEFAULT_SOURCE_SKIPS, SourceSkips } = require("expo/fingerprint");

/** @type {import('expo/fingerprint').Config} */
module.exports = { sourceSkips: DEFAULT_SOURCE_SKIPS | SourceSkips.ExpoConfigExtraSection };
