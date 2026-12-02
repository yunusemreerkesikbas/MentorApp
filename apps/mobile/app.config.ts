import { existsSync } from "node:fs";
import type { ExpoConfig, ConfigContext } from "expo/config";
import { AndroidConfig, withStringsXml } from "expo/config-plugins";

/** The blue behind Puhu in the store icon (the social avatar's own background). */
const BRAND_BLUE = "#2A4ECB";

/**
 * Firebase's Android config for FCM. Not committed: EAS Build injects it as the file environment
 * variable `GOOGLE_SERVICES_JSON`; a local build reads `./google-services.json` when present.
 * Without it the app builds and runs, only remote push on Android stays off.
 */
const googleServicesFile =
  process.env["GOOGLE_SERVICES_JSON"] ?? (existsSync("./google-services.json") ? "./google-services.json" : undefined);

export default ({ config }: ConfigContext): ExpoConfig => {
  const appEnv = process.env["APP_ENV"] ?? "development";
  const isProd = appEnv === "production";
  // `name` names the native Xcode target, and prebuild and EAS strip "ç" differently
  // (PuhuKocstaging vs PuhuKostaging), so iOS signing fails. Keep it ASCII; the
  // home-screen label still says "PuhuKoç" through the two overrides below.
  const displayName = isProd ? "PuhuKoç" : `PuhuKoç (${appEnv})`;

  const expoConfig: ExpoConfig = {
    ...config,
    name: isProd ? "PuhuKoc" : `PuhuKoc (${appEnv})`,
    slug: "puhukoc",
    owner: "yemredevs-team",
    version: "0.1.0",
    orientation: "portrait",
    scheme: "puhukoc",
    userInterfaceStyle: "automatic",
    icon: "./assets/icon.png",
    ios: {
      supportsTablet: false,
      bundleIdentifier: isProd ? "com.puhukoc.app" : `com.puhukoc.app.${appEnv}`,
      // App Store rule 4.8: Google sign-in on iOS needs Sign in with Apple next to it.
      usesAppleSignIn: true,
      infoPlist: {
        ITSAppUsesNonExemptEncryption: false,
        CFBundleDisplayName: displayName,
      },
      // Invite links (puhukoc.com/davet/KOD) open the app; the web serves the matching
      // /.well-known files for the production app only.
      ...(isProd ? { associatedDomains: ["applinks:puhukoc.com"] } : {}),
    },
    android: {
      package: isProd ? "com.puhukoc.app" : `com.puhukoc.app.${appEnv}`,
      adaptiveIcon: {
        foregroundImage: "./assets/adaptive-icon.png",
        backgroundColor: BRAND_BLUE,
      },
      ...(googleServicesFile ? { googleServicesFile } : {}),
      ...(isProd
        ? {
            intentFilters: [
              {
                action: "VIEW",
                autoVerify: true,
                data: [
                  { scheme: "https", host: "puhukoc.com", pathPrefix: "/davet/" },
                  { scheme: "https", host: "puhukoc.com", pathPrefix: "/en/invite/" },
                ],
                category: ["BROWSABLE", "DEFAULT"],
              },
            ],
          }
        : {}),
    },
    plugins: [
      [
        "expo-router",
        {
          root: "./src/app",
        },
      ],
      "expo-secure-store",
      ["expo-splash-screen", {
        image: "./assets/splash-icon.png",
        imageWidth: 200,
        backgroundColor: BRAND_BLUE,
      }],
      "expo-font",
      ["expo-notifications", {
        icon: "./assets/notification-icon.png",
        color: BRAND_BLUE,
      }],
      "expo-web-browser",
      "expo-apple-authentication",
      // Playback only (session room sounds): no microphone prompt, no RECORD_AUDIO.
      ["expo-audio", { microphonePermission: false, recordAudioAndroid: false }],
      ["expo-image-picker", {
        photosPermission: "Defterine veya hedef panona ekleyeceğin fotoğrafı seç.",
        cameraPermission: "Defterine veya hedef panona eklemek için fotoğraf çek.",
        microphonePermission: false,
      }],
    ],
    experiments: {
      typedRoutes: false,
    },
    extra: {
      appEnv,
      apiUrl: process.env["EXPO_PUBLIC_API_URL"] ?? "http://localhost:3001",
      // EAS project `@yemredevs-team/puhukoc`; the id is public, not a credential.
      eas: { projectId: process.env["EXPO_PUBLIC_EAS_PROJECT_ID"] ?? "3f80d24f-79fd-44cc-a9ab-4e84b0dc6e40" },
    },
  };

  // Android's launcher label, the counterpart of CFBundleDisplayName above.
  return withStringsXml(expoConfig, (mod) => {
    mod.modResults = AndroidConfig.Strings.setStringItem(
      [AndroidConfig.Resources.buildResourceItem({ name: "app_name", value: displayName })],
      mod.modResults,
    );
    return mod;
  });
};
