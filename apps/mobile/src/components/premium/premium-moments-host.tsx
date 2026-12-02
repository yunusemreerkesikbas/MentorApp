import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { usePathname } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import * as SecureStore from "expo-secure-store";
import { isCoach } from "@mentor/core";
import type { SubscriptionView } from "@mentor/types";
import { formatMessage } from "../../i18n/index.js";
import { premiumEn } from "../../i18n/premium-en.js";
import { premiumTr } from "../../i18n/premium-tr.js";
import { formatDisplayDate } from "../../lib/display-date.js";
import { useSubscriptionView } from "../../lib/premium.js";
import { nextPremiumMoment, type PremiumMemory, type PremiumMoment } from "../../lib/premium-moments.js";
import { syncStoreSubscription } from "../../lib/store-purchases.js";
import { useAuth } from "../../providers/auth-provider.js";
import { useToast } from "../../providers/toast-provider.js";
import { useLocale } from "../../providers/i18n-provider.js";
import { PremiumCancelScene, PremiumEndScene, PremiumStartScene } from "../celebrations/premium-scenes.js";
import { usePaywall } from "./use-paywall.js";

// SecureStore keys allow only [A-Za-z0-9._-]; one small record per account on this phone.
const key = (userId: string) => `mentor.premium-moment.v1.${userId}`;

function readMemory(userId: string): PremiumMemory | null {
  try {
    const raw = SecureStore.getItem(key(userId));
    return raw ? (JSON.parse(raw) as PremiumMemory) : null;
  } catch {
    return null;
  }
}

function writeMemory(userId: string, memory: PremiumMemory): void {
  try {
    SecureStore.setItem(key(userId), JSON.stringify(memory));
  } catch {
    // A lost record only means the next change is learned, not shown.
  }
}

/** How long the Premium sheet takes to slide away before a scene may open. */
const SHEET_EXIT_MS = 450;

/** The calm place a late moment waits for: the Panel, where the app opens. */
const CALM_PATH = "/dashboard";

interface Pending {
  moment: PremiumMoment;
  memory: PremiumMemory;
  /** Found while the Premium sheet was up: it plays as soon as the sheet has gone. */
  fromSheet: boolean;
}

/**
 * Watches the subscription view and plays a Premium moment once: opened, renewal switched off,
 * ended. The record is written when the scene shows, so a moment still waiting is found again on
 * the next look (or the next launch) and never shows twice.
 *
 * iOS cannot present a Modal over the Premium sheet (also a modal), so a moment waits until that
 * sheet has closed and finished sliding away. A moment that arrives later (the store's word comes
 * seconds after its sheet, an end found on resume) never cuts into whatever the student is doing:
 * it waits for the Panel. A cancel the store confirms after the student left the sheet is only a short
 * note wherever they are (owner, 2026-12-01): they chose to leave, so no full-screen scene later.
 * Coming back to the app re-reads the subscription.
 */
export function PremiumMomentsHost() {
  const { user } = useAuth();
  const view = useSubscriptionView();
  const { locale } = useLocale();
  const paywall = usePaywall();
  const [pending, setPending] = useState<Pending | null>(null);
  const [clear, setClear] = useState(true);
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const toast = useToast();
  const onSheet = pathname === "/premium";
  const copy = locale === "en" ? premiumEn : premiumTr;
  const t = (k: string, params?: Record<string, string | number>) =>
    formatMessage(copy[k as keyof typeof premiumTr], params);

  useEffect(() => {
    if (!user || !view || isCoach(user)) return;
    const step = nextPremiumMoment(view, readMemory(user.id));
    if (!step.moment) {
      writeMemory(user.id, step.memory);
      setPending(null);
      return;
    }
    const moment = step.moment;
    const fromSheet = onSheet || !clear;
    if (moment === "cancel" && !fromSheet) {
      writeMemory(user.id, step.memory);
      setPending(null);
      const ends = view.entitlement.validUntil ?? view.subscription?.currentPeriodEnd ?? null;
      toast.show(ends ? t("cancelNote", { date: formatDisplayDate(ends, locale) }) : t("cancelNoteNoDate"));
      return;
    }
    setPending((prev) => ({
      moment,
      memory: step.memory,
      fromSheet: fromSheet || (prev?.moment === moment && prev.fromSheet),
    }));
    // `onSheet`/`clear` are read at the moment the view changes, on purpose: they are not deps.
  }, [user, view]);

  const showing = Boolean(pending && clear && (pending.fromSheet || pathname === CALM_PATH));
  useEffect(() => {
    if (showing && pending && user) writeMemory(user.id, pending.memory);
  }, [showing, pending, user]);

  useEffect(() => {
    if (onSheet) {
      setClear(false);
      return;
    }
    const timer = setTimeout(() => setClear(true), SHEET_EXIT_MS);
    return () => clearTimeout(timer);
  }, [onSheet]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") return;
      // A store subscriber may have changed it in the store: the server re-reads RevenueCat.
      const cached = queryClient.getQueryData<SubscriptionView | null>(["subscription"]);
      if (cached?.subscription?.store) {
        void syncStoreSubscription()
          .then((next) => queryClient.setQueryData(["subscription"], next))
          .catch(() => queryClient.invalidateQueries({ queryKey: ["subscription"] }));
      } else {
        void queryClient.invalidateQueries({ queryKey: ["subscription"] });
      }
    });
    return () => sub.remove();
  }, [queryClient]);

  const close = () => setPending(null);
  if (!showing || !pending) return null;
  const moment = pending.moment;
  if (moment === "start") return <PremiumStartScene t={t} onClose={close} />;
  if (moment === "cancel") {
    const ends = view?.entitlement.validUntil ?? view?.subscription?.currentPeriodEnd ?? null;
    return <PremiumCancelScene t={t} until={ends ? formatDisplayDate(ends, locale) : null} onClose={close} />;
  }
  if (moment === "end") {
    return (
      <PremiumEndScene
        t={t}
        canSell={paywall.canSell}
        onClose={close}
        onBack={() => {
          close();
          paywall.open();
        }}
      />
    );
  }
  return null;
}
