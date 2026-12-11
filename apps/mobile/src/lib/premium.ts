import { useQuery } from "@tanstack/react-query";
import { http } from "@mentor/api-client";
import { isCoach } from "@mentor/core";
import type { DailyGreetingDto, MoodReflectionDto, SubscriptionView } from "@mentor/types";
import { useAuth } from "../providers/auth-provider.js";

/**
 * Premium on the phone follows this view, whichever channel sold it (web, App Store, Google Play,
 * a coach's seat): the hero mask by their name, Puhu in his mask, and the daily note. The app sells
 * only on `/premium` (`store-purchases.ts`), and only while the backend opens the student store
 * channel (`PlanDto.storePurchaseEnabled`) and the build carries a RevenueCat key.
 */
export const subscriptionKey = (userId?: string) => ["subscription", userId] as const;

export function useSubscriptionQuery() {
  const { user } = useAuth();
  return useQuery({
    queryKey: subscriptionKey(user?.id),
    queryFn: () => http<SubscriptionView>("/v1/subscription"),
    staleTime: 60_000,
    enabled: Boolean(user),
  });
}

/** The last known subscription view for surfaces that only need the user's Premium standing. */
export function useSubscriptionView(): SubscriptionView | null {
  const { data } = useSubscriptionQuery();
  return data ?? null;
}

/** A student's Premium standing. A coach's plan is not shown as a student's Premium. */
export function useIsPremium(): boolean {
  const { user } = useAuth();
  const view = useSubscriptionView();
  return Boolean(view?.entitlement.isPremium) && !isCoach(user);
}

/** The Premium daily note for the panel's bubble; null for free users and while it is written. */
export function useDailyGreeting(): string | null {
  const premium = useIsPremium();
  const { data } = useQuery({
    queryKey: ["coach", "daily-greeting"],
    queryFn: async () =>
      ((await http<DailyGreetingDto>("/v1/coach/daily-greeting", { method: "POST" })) as DailyGreetingDto)
        .greeting,
    // The server refuses a free user, so the request waits for the entitlement.
    enabled: premium,
    staleTime: 6 * 60 * 60_000,
    retry: false,
  });
  return data ?? null;
}

/**
 * Premium Puhu's own words about today's mood. Null when the server has none to give (a free
 * user, the AI coach switched off, a failure): the rule-based line is shown instead.
 */
export async function requestMoodReflection(): Promise<string | null> {
  try {
    const dto = (await http<MoodReflectionDto>("/v1/coach/mood-reflection", {
      method: "POST",
    })) as MoodReflectionDto;
    return dto.reflection || null;
  } catch {
    return null;
  }
}

/** Premium Puhu's hero mask on a 24 grid (the web's `premium-mask.ts`): outline, eye holes, rims. */
export const PREMIUM_MASK_OUTLINE =
  "M1.2 7Q1.25 5.6 2.1 6.25C3 7.1 4 7.7 5.3 7.7C7.2 7.6 8.7 7.3 10.2 8Q12 8.8 13.8 8C15.3 7.3 16.8 7.6 18.7 7.7C20 7.7 21 7.1 21.9 6.25Q22.75 5.6 22.8 7C22.9 9.6 22.4 12.6 21.2 14.8C20.2 16.6 18.6 17.7 16.6 17.7C15 17.7 14 16.9 13.3 15.8Q12 14.2 10.7 15.8C10 16.9 9 17.7 7.4 17.7C5.4 17.7 3.8 16.6 2.8 14.8C1.6 12.6 1.1 9.6 1.2 7Z";
export const PREMIUM_MASK_EYES =
  "M3.8 12.4a3.6 3.1 0 1 0 7.2 0a3.6 3.1 0 1 0-7.2 0ZM13 12.4a3.6 3.1 0 1 0 7.2 0a3.6 3.1 0 1 0-7.2 0Z";
