import { ApiClientError } from "@mentor/api-client";
import type { AdRewardSessionView } from "@mentor/types";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { AdEventType, RewardedAd, RewardedAdEventType } from "react-native-google-mobile-ads";
import { useTranslations } from "../providers/i18n-provider.js";
import { useAuth } from "../providers/auth-provider.js";
import { useToast } from "../providers/toast-provider.js";
import {
  closeRewardSession,
  completeRewardSession,
  createRewardSession,
  fetchRewardOffer,
  fetchRewardSession,
} from "./ads-api.js";
import { adUnitId, ensureMobileAds } from "./mobile-ads.js";
import { REWARD_POLL, closeOnUnmount, nextAfterClose, rewardedErrorKey, rewardedRow } from "./rewarded-ad.js";
import { newRequestId } from "./request-id.js";

const OFFER_KEY = ["ads", "reward-offer"] as const;

/** One ad at a time across every entry point (dashboard row, shortfall button, ...). */
let watching = false;

function errorReason(error: unknown): string | undefined {
  if (!(error instanceof ApiClientError)) return undefined;
  const details = error.body.details as { reason?: unknown } | undefined;
  return typeof details?.reason === "string" ? details.reason : undefined;
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function useRewardedAd(opts?: { onRewarded?: () => void }) {
  const t = useTranslations("ads");
  const toast = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const onRewardedRef = useRef(opts?.onRewarded);
  onRewardedRef.current = opts?.onRewarded;
  // Tears down the running watch (listeners, poll, `watching`) when the screen goes away.
  const cancelRef = useRef<(() => void) | null>(null);

  const { data: offer } = useQuery({
    queryKey: OFFER_KEY,
    queryFn: fetchRewardOffer,
    staleTime: 30_000,
    enabled: Boolean(user),
  });

  useEffect(() => () => cancelRef.current?.(), []);

  const watch = useCallback(async () => {
    if (watching) return;
    watching = true;
    setBusy(true);
    let session: AdRewardSessionView | null = null;
    let earned = false;
    let shown = false;
    let finished = false;
    const unsubscribers: Array<() => void> = [];
    let endFlow: (() => void) | null = null;
    let ad: RewardedAd | null = null;
    const finish = () => {
      if (finished) return;
      finished = true;
      for (const unsubscribe of unsubscribers) unsubscribe();
      unsubscribers.length = 0;
      // Frees the SDK's native subscription; never reached while the ad is still on screen.
      ad?.destroy();
      cancelRef.current = null;
      watching = false;
      setBusy(false);
    };
    cancelRef.current = () => {
      // Once the ad may be on screen it can still earn: the flow runs on to CLOSED, which completes or polls.
      if (shown) return;
      // Leaving before the ad was shown: release the session.
      if (!finished && session && closeOnUnmount({ hasSession: true, earned, shown })) {
        void closeRewardSession(session.id).catch(() => undefined);
      }
      finish();
      endFlow?.();
    };
    const closeQuietly = () => {
      if (session && !earned) void closeRewardSession(session.id).catch(() => undefined);
    };

    try {
      const current = offer ?? (await queryClient.fetchQuery({ queryKey: OFFER_KEY, queryFn: fetchRewardOffer }));
      const unitId = adUnitId("rewarded");
      if (!user || !unitId || !current) {
        toast.show(t("not_ready"));
        return;
      }
      // Unmounted during the offer fetch: nothing was created yet, so there is nothing to release.
      if (finished) return;

      try {
        session = await createRewardSession(newRequestId());
      } catch (error) {
        toast.show(t(rewardedErrorKey(errorReason(error))));
        void queryClient.invalidateQueries({ queryKey: OFFER_KEY });
        return;
      }
      if (finished) {
        // Unmounted while the session was being created: the ad was never shown, release the reservation.
        void closeRewardSession(session.id).catch(() => undefined);
        return;
      }
      const opened = session;

      try {
        await ensureMobileAds(current.audienceTreatment);
      } catch {
        closeQuietly();
        toast.show(t("not_ready"));
        return;
      }
      if (finished) return;

      const rewardedAd = RewardedAd.createForAdRequest(unitId, {
        requestNonPersonalizedAdsOnly: true,
        serverSideVerificationOptions: { userId: user.id, customData: opened.id },
      });
      ad = rewardedAd;

      await new Promise<void>((resolve) => {
        const end = () => resolve();
        endFlow = end;
        const rewarded = () => {
          toast.show(t("rewarded_toast", { coin: opened.rewardCoin }));
          void queryClient.invalidateQueries({ queryKey: ["ads"] });
          void queryClient.invalidateQueries({ queryKey: ["economy"] });
          onRewardedRef.current?.();
        };
        const poll = async () => {
          const deadline = Date.now() + REWARD_POLL.timeoutMs;
          while (!finished && Date.now() < deadline) {
            try {
              const status = await fetchRewardSession(opened.id);
              if (finished) return;
              if (status.status === "REWARDED") return rewarded();
              if (status.status !== "CREATED") return void toast.show(t("not_completed"));
            } catch {
              // A failed poll is retried until the deadline.
            }
            await wait(REWARD_POLL.intervalMs);
          }
          if (!finished) toast.show(t("pending"));
        };

        unsubscribers.push(
          rewardedAd.addAdEventListener(RewardedAdEventType.LOADED, () => {
            // Set before show(): from here the ad may reach the screen and still earn, so an unmount must not close.
            shown = true;
            void rewardedAd.show().catch(() => {
              closeQuietly();
              toast.show(t("not_ready"));
              end();
            });
          }),
          rewardedAd.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => {
            earned = true;
          }),
          rewardedAd.addAdEventListener(AdEventType.ERROR, () => {
            if (earned) return;
            closeQuietly();
            toast.show(t("not_ready"));
            end();
          }),
          rewardedAd.addAdEventListener(AdEventType.CLOSED, () => {
            const next = nextAfterClose(earned, current.verification);
            if (next === "close") {
              closeQuietly();
              toast.show(t("not_completed"));
              end();
            } else if (next === "complete") {
              void completeRewardSession(opened.id)
                .then(rewarded, () => toast.show(t("pending")))
                .finally(end);
            } else {
              void poll().finally(end);
            }
          }),
        );
        rewardedAd.load();
      });
    } catch {
      toast.show(t("not_ready"));
      closeQuietly();
    } finally {
      finish();
    }
  }, [offer, queryClient, t, toast, user]);

  return { offer, row: rewardedRow(offer), busy, watch };
}
