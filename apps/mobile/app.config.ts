import { existsSync } from "node:fs";
import { URL } from "node:url";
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

/**
 * AdMob. Production reads the real app ids from the build env and refuses to build without them;
 * every other env uses Google's public sample app ids (they only serve test ads).
 */
const ADMOB_SAMPLE_APP_ID_IOS = "ca-app-pub-3940256099942544~1458002511";
const ADMOB_SAMPLE_APP_ID_ANDROID = "ca-app-pub-3940256099942544~3347511713";

const ADMOB_SLOTS = [
  "rewarded",
  "article_end",
  "knowledge_index",
  "question_end",
  "announcement_end",
  "community_overview",
] as const;

/** Google's SKAdNetwork ids (react-native-google-mobile-ads Expo docs). */
const ADMOB_SKADNETWORK_IDS = [
  "cstr6suwn9",
  "4fzdc2evr5",
  "2fnua5tdw4",
  "ydx93a7ass",
  "p78axxw29g",
  "v72qych5uu",
  "ludvb6z3bs",
  "cp8zw746q7",
  "3sh42y64q3",
  "c6k4g5qg8m",
  "s39g8k73mm",
  "wg4vff78zm",
  "3qy4746246",
  "f38h382jlk",
  "hs6bdukanm",
  "mlmmfzh3r3",
  "v4nxqhlyqp",
  "wzmmz9fp6w",
  "su67r6k2v3",
  "yclnxrl5pm",
  "t38b2kh725",
  "7ug5zh24hu",
  "gta9lk7p23",
  "vutu7akeur",
  "y5ghdn5j9k",
  "v9wttpbfk9",
  "n38lu8286q",
  "47vhws6wlr",
  "kbd757ywx3",
  "9t245vhmpl",
  "a2p9lx4jpn",
  "22mmun2rn5",
  "44jx6755aq",
  "k674qkevps",
  "4468km3ulz",
  "2u9pt9hc89",
  "8s468mfl3y",
  "klf5c3l5u5",
  "ppxm28t8ap",
  "kbmxgpxpgc",
  "uw77j35x4d",
  "578prtvx9j",
  "4dzt52r2t5",
  "tl55sbb4fm",
  "c3frkrj4fj",
  "e5fvkxwrpn",
  "8c4e2ghe7u",
  "3rd42ekr43",
  "97r2b46745",
  "3qcr597p9d",
].map((id) => `${id}.skadnetwork`);

/** Ad unit ids per `${slot}_${os}`, from `EXPO_PUBLIC_ADMOB_<SLOT>_<OS>`; empty outside production. */
function admobUnits(isProd: boolean): Partial<Record<string, string>> {
  const units: Partial<Record<string, string>> = {};
  if (!isProd) return units;
  for (const slot of ADMOB_SLOTS) {
    for (const os of ["ios", "android"] as const) {
      const unit = process.env[`EXPO_PUBLIC_ADMOB_${slot.toUpperCase()}_${os.toUpperCase()}`];
      if (unit) units[`${slot}_${os}`] = unit;
    }
  }
  return units;
}

function admobAppIds(isProd: boolean): { ios: string; android: string } {
  if (!isProd) return { ios: ADMOB_SAMPLE_APP_ID_IOS, android: ADMOB_SAMPLE_APP_ID_ANDROID };
  const ios = process.env["ADMOB_APP_ID_IOS"];
  const android = process.env["ADMOB_APP_ID_ANDROID"];
  if (!ios || !android) {
    throw new Error("APP_ENV=production needs ADMOB_APP_ID_IOS and ADMOB_APP_ID_ANDROID (AdMob app ids).");
  }
  return { ios, android };
}

// EAS project `@yemredevs-team/puhukoc`; the id is public, not a credential.
const EAS_PROJECT_ID = process.env["EXPO_PUBLIC_EAS_PROJECT_ID"] ?? "3f80d24f-79fd-44cc-a9ab-4e84b0dc6e40";

// Why the app asks for the camera and photos. The iOS share sheet offers "Save Image" for every card we
// share (weekly story, session, vision board); iOS closes an app that saves without the "add" text.
const PERMISSION_TEXTS = {
  tr: {
    NSCameraUsageDescription: "Defterine, hedef panona veya topluluk gönderine eklemek için fotoğraf çek.",
    NSPhotoLibraryUsageDescription: "Defterine, hedef panona, profiline veya topluluk gönderine ekleyeceğin fotoğrafı seç.",
    NSPhotoLibraryAddUsageDescription: "Haftalık hikâyeni, seans kartını veya hedef panonu fotoğraflarına kaydet.",
  },
  en: {
    NSCameraUsageDescription: "Take a photo to add to your notebook, goal board or community post.",
    NSPhotoLibraryUsageDescription: "Choose a photo to add to your notebook, goal board, profile or community post.",
    NSPhotoLibraryAddUsageDescription: "Save your weekly story, session card or goal board to your photos.",
  },
};

export default ({ config }: ConfigContext): ExpoConfig => {
  const appEnv = process.env["APP_ENV"] ?? "development";
  const isProd = appEnv === "production";
  const appCheckEnabled = process.env.EXPO_PUBLIC_APP_CHECK_ENABLED === "true";
  const iosServicesFile = process.env.GOOGLE_SERVICES_PLIST ?? (existsSync("./GoogleService-Info.plist") ? "./GoogleService-Info.plist" : undefined);
  const apiUrl = process.env["EXPO_PUBLIC_API_URL"]?.replace(/\/$/, "");
  // The `pilot` build tries App Check against a staging API in `enforced` mode, never against production.
  if (appCheckEnabled && appEnv === "staging") {
    const origin = apiUrl && URL.canParse(apiUrl) ? new URL(apiUrl) : undefined;
    if (origin?.protocol !== "https:" ||
        origin.hostname === "api.puhukoc.com" ||
        origin.hostname === "api.puhukoc.com." ||
        origin.origin !== apiUrl) {
      throw new Error("Set EXPO_PUBLIC_API_URL to the staging HTTPS API origin for the pilot build.");
    }
  }
  // The internal store dev client uses the store identifier for sandbox billing against QA.
  const storeDevClient = process.env["EAS_BUILD_PROFILE"] === "development-store";
  if (isProd && !storeDevClient && apiUrl !== "https://api.puhukoc.com") {
    throw new Error("Set EXPO_PUBLIC_API_URL to https://api.puhukoc.com for a production build or update.");
  }
  // `name` names the native Xcode target, and prebuild and EAS strip "ç" differently
  // (PuhuKocstaging vs PuhuKostaging), so iOS signing fails. Keep it ASCII; the
  // home-screen label still says "PuhuKoç" through the two overrides below.
  const admobIds = admobAppIds(isProd);
  const displayName = isProd ? "PuhuKoç" : `PuhuKoç (${appEnv})`;

  const expoConfig: ExpoConfig = {
    ...config,
    name: isProd ? "PuhuKoc" : `PuhuKoc (${appEnv})`,
    slug: "puhukoc",
    owner: "yemredevs-team",
    version: "1.0.0",
    orientation: "portrait",
    scheme: "puhukoc",
    userInterfaceStyle: "automatic",
    // Permission texts in the phone's language. Without these iOS also counts the app as English only,
    // and the App Store page lists no Turkish.
    locales: { tr: { ios: PERMISSION_TEXTS.tr }, en: { ios: PERMISSION_TEXTS.en } },
    // OTA updates reach only builds with the same native layer (owner decision 2026-12-06); publish
    // with `pnpm --filter @mentor/mobile update:<channel>`, which sets APP_ENV (scripts/eas-update.mjs).
    runtimeVersion: { policy: "fingerprint" },
    updates: { url: `https://u.expo.dev/${EAS_PROJECT_ID}` },
    icon: "./assets/icon.png",
    ios: {
      supportsTablet: false,
      ...(appCheckEnabled ? {
        googleServicesFile: iosServicesFile,
        entitlements: { "com.apple.developer.devicecheck.appattest-environment": "production" },
      } : {}),
      bundleIdentifier: isProd ? "com.puhukoc.app" : `com.puhukoc.app.${appEnv}`,
      // App Store rule 4.8: Google sign-in on iOS needs Sign in with Apple next to it.
      usesAppleSignIn: true,
      infoPlist: {
        ITSAppUsesNonExemptEncryption: false,
        CFBundleDisplayName: displayName,
        NSPhotoLibraryAddUsageDescription: PERMISSION_TEXTS.tr.NSPhotoLibraryAddUsageDescription,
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
      // Drawing over other apps serves only React Native's dev menu; store builds must not ask for it.
      ...(isProd && !storeDevClient ? { blockedPermissions: ["android.permission.SYSTEM_ALERT_WINDOW"] } : {}),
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
      ...(appCheckEnabled ? [
        "@react-native-firebase/app", "@react-native-firebase/app-check",
        // Firebase for iOS comes only through Swift Package Manager; RNFirebase stops `pod install` on static linkage.
        ["expo-build-properties", { ios: { useFrameworks: "dynamic" } }] as [string, Record<string, unknown>],
      ] : []),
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
      // Session room sounds play only with the app open: no microphone, and no background playback, which
      // needs a foreground service declaration on Google Play and a real background feature on the App Store.
      ["expo-audio", { microphonePermission: false, recordAudioAndroid: false, enableBackgroundPlayback: false }],
      ["expo-image-picker", {
        photosPermission: PERMISSION_TEXTS.tr.NSPhotoLibraryUsageDescription,
        cameraPermission: PERMISSION_TEXTS.tr.NSCameraUsageDescription,
        microphonePermission: false,
      }],
      // No NSUserTrackingUsageDescription: ads are non-personalized, so no ATT prompt.
      ["react-native-google-mobile-ads", {
        androidAppId: admobIds.android,
        iosAppId: admobIds.ios,
        skAdNetworkItems: ADMOB_SKADNETWORK_IDS,
        // App measurement waits for the first ensureMobileAds() call, after the audience treatment.
        delayAppMeasurementInit: true,
      }],
      // Org, project and auth token come from SENTRY_ORG / SENTRY_PROJECT / SENTRY_AUTH_TOKEN in the EAS
      // production environment, so the config (and the runtime fingerprint) never depends on them.
      "@sentry/react-native/expo",
    ],
    experiments: {
      typedRoutes: false,
    },
    extra: {
      appEnv,
      admob: { units: admobUnits(isProd) },
      apiUrl: apiUrl ?? "http://localhost:3001",
      eas: { projectId: EAS_PROJECT_ID },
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
