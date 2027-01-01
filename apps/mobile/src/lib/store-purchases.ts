import { Linking, Platform } from "react-native";
import Purchases, { type PurchasesPackage } from "react-native-purchases";
import { http } from "@mentor/api-client";
import type { SubscriptionView } from "@mentor/types";
import { confirmedTrialsOnly } from "./store-purchase-view.js";

/**
 * App Store / Google Play through RevenueCat. The store only sells: Premium is what the backend's
 * subscription view says, after it re-reads RevenueCat (`/v1/subscription/store/sync`, webhooks).
 * Expo Go runs the SDK in preview mode, so a real purchase needs a development build.
 */

// Expo inlines public variables only when referenced with static property access.
function apiKey(): string | null {
  const key =
    Platform.OS === "ios"
      ? process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY
      : Platform.OS === "android"
        ? process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY
        : undefined;
  return key?.trim() || null;
}

/** A build without a store key never shows a buy button. */
export const storePurchasesConfigured = apiKey() !== null;

let configured = false;

/**
 * The store buyer is always the signed-in account. `logIn` switches accounts without a `logOut`,
 * so a sign-out and another sign-in on the same phone never buys for the previous account.
 */
async function identify(userId: string): Promise<void> {
  const key = apiKey();
  if (!key) throw new Error("Store purchases are not configured in this build.");
  if (!configured) {
    Purchases.configure({ apiKey: key, appUserID: userId });
    configured = true;
    return;
  }
  if ((await Purchases.getAppUserID()) !== userId) await Purchases.logIn(userId);
}

export async function loadStorePackages(userId: string): Promise<PurchasesPackage[]> {
  await identify(userId);
  const offerings = await Purchases.getOfferings();
  const packages = offerings.current?.availablePackages ?? [];
  // Google Play already leaves out the offers this buyer cannot use; the eligibility check is iOS only.
  if (Platform.OS !== "ios" || packages.length === 0) return packages;
  const eligibility = await Purchases.checkTrialOrIntroductoryPriceEligibility(
    packages.map((pkg) => pkg.product.identifier),
  ).catch(() => ({}));
  return confirmedTrialsOnly(packages, eligibility);
}

export async function buyStorePackage(userId: string, pkg: PurchasesPackage): Promise<void> {
  await identify(userId);
  await Purchases.purchasePackage(pkg);
}

export async function restoreStorePurchases(userId: string): Promise<void> {
  await identify(userId);
  await Purchases.restorePurchases();
}

/** The server re-reads the buyer from RevenueCat now instead of waiting for the webhook. */
export async function syncStoreSubscription(): Promise<SubscriptionView> {
  return (await http<SubscriptionView>("/v1/subscription/store/sync", { method: "POST" })) as SubscriptionView;
}

const MANAGE_URL = {
  ios: "https://apps.apple.com/account/subscriptions",
  android: "https://play.google.com/store/account/subscriptions",
} as const;

/**
 * Cancelling happens in the store; the app only opens it. On this phone's own store RevenueCat
 * shows the store's subscription sheet over the app (iOS) or the Play subscriptions page, so the
 * user never leaves for a browser. The link covers the other store and a build without a key.
 */
export async function openStoreSubscriptions(store: "APP_STORE" | "PLAY_STORE", userId: string): Promise<void> {
  const thisStore = Platform.OS === "ios" ? "APP_STORE" : "PLAY_STORE";
  if (storePurchasesConfigured && store === thisStore) {
    try {
      await identify(userId);
      await Purchases.showManageSubscriptions();
      return;
    } catch {
      // Fall through to the store's web page.
    }
  }
  await Linking.openURL(store === "APP_STORE" ? MANAGE_URL.ios : MANAGE_URL.android);
}
