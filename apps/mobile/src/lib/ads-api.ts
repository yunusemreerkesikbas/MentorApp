import { http } from "@mentor/api-client";
import type {
  AdPlacementId,
  AdPlacementView,
  AdRewardCompletionView,
  AdRewardOfferView,
  AdRewardSessionStatusView,
  AdRewardSessionView,
} from "@mentor/types";
import { Platform } from "react-native";

const REWARDED = "dashboard.rewarded.coin";

export const fetchAdPlacement = async (id: AdPlacementId, params: Record<string, string>) => {
  const query = new URLSearchParams(params).toString();
  return (await http<AdPlacementView>(`/v1/ads/placements/${id}${query ? `?${query}` : ""}`)) as AdPlacementView;
};

export const fetchRewardOffer = async () =>
  (await http<AdRewardOfferView>(`/v1/ads/reward-offers/${REWARDED}`)) as AdRewardOfferView;

export const createRewardSession = async (idempotencyKey: string) =>
  (await http<AdRewardSessionView>("/v1/ads/reward-sessions", {
    method: "POST",
    headers: { "Idempotency-Key": idempotencyKey },
    body: JSON.stringify({ placementId: REWARDED, platform: Platform.OS === "ios" ? "IOS" : "ANDROID" }),
  })) as AdRewardSessionView;

export const fetchRewardSession = async (id: string) =>
  (await http<AdRewardSessionStatusView>(`/v1/ads/reward-sessions/${id}`)) as AdRewardSessionStatusView;

export const closeRewardSession = async (id: string) =>
  (await http<AdRewardSessionView>(`/v1/ads/reward-sessions/${id}/close`, { method: "POST" })) as AdRewardSessionView;

/** CLIENT_EVENT verification only; SSV sessions are settled by Google's callback. */
export const completeRewardSession = async (id: string) =>
  (await http<AdRewardCompletionView>(`/v1/ads/reward-sessions/${id}/complete`, {
    method: "POST",
  })) as AdRewardCompletionView;
