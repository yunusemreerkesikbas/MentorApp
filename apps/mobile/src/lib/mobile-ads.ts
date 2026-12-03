import type { AdAudienceTreatment } from "@mentor/types";
import Constants from "expo-constants";
import mobileAds, { AgeRestrictedTreatment, MaxAdContentRating, TestIds } from "react-native-google-mobile-ads";
import { Platform } from "react-native";
import { resolveAdUnitId, type AdSlot } from "./ad-units.js";
import { adAudienceConfig } from "./rewarded-ad.js";

const SDK_AGE: Record<AdAudienceTreatment, AgeRestrictedTreatment> = {
  CHILD: AgeRestrictedTreatment.CHILD,
  TEEN: AgeRestrictedTreatment.TEEN,
  NONE: AgeRestrictedTreatment.UNSPECIFIED,
};

let initialized: Promise<void> | null = null;
let appliedTreatment: AdAudienceTreatment | null = null;

/** Initializes the SDK once per run; the request configuration is (re)applied before any request. */
export function ensureMobileAds(treatment: AdAudienceTreatment): Promise<void> {
  const run = async () => {
    if (appliedTreatment !== treatment) {
      const { maxAdContentRating } = adAudienceConfig(treatment);
      await mobileAds().setRequestConfiguration({
        maxAdContentRating: maxAdContentRating === "G" ? MaxAdContentRating.G : MaxAdContentRating.PG,
        ageRestrictedTreatment: SDK_AGE[treatment],
      });
      appliedTreatment = treatment;
    }
    await (initialized ??= mobileAds().initialize().then(() => undefined));
  };
  return run().catch((error: unknown) => {
    initialized = null;
    appliedTreatment = null;
    throw error;
  });
}

export function adUnitId(slot: AdSlot): string | null {
  const extra = Constants.expoConfig?.extra as
    | { appEnv?: string; admob?: { units?: Partial<Record<string, string>> } }
    | undefined;
  return resolveAdUnitId(
    slot,
    Platform.OS === "ios" ? "ios" : "android",
    extra?.appEnv ?? "development",
    extra?.admob?.units ?? {},
    { banner: TestIds.BANNER, rewarded: TestIds.REWARDED },
  );
}
