const { getSentryExpoConfig } = require("@sentry/react-native/metro");

// Expo's default config plus Sentry's debug ids, which tie each bundle (build or OTA) to its source map.
/** @type {import('expo/metro-config').MetroConfig} */
const config = getSentryExpoConfig(__dirname);

// ponytail: the monorepo writes NodeNext-style relative imports ("./x.js") that point at
// .ts/.tsx sources. Metro has no TS-aware extension mapping, so retry without the ".js".
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName.startsWith(".") && moduleName.endsWith(".js")) {
    try {
      return context.resolveRequest(context, moduleName.slice(0, -3), platform);
    } catch {
      // fall through: a real .js file
    }
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
