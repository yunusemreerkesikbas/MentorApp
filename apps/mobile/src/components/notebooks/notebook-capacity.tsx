import { useRef, useState } from "react";
import { Platform } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchNotebookSlotQuote, purchaseNotebookSlot } from "../../lib/coaching-api.js";
import type { PaywallLimit } from "../../lib/paywall.js";
import { createDismissQueue } from "../../lib/plan-puhu.js";
import { newRequestId } from "../../lib/request-id.js";
import { premiumEn } from "../../i18n/premium-en.js";
import { premiumTr } from "../../i18n/premium-tr.js";
import { usePaywall } from "../premium/use-paywall.js";
import { useLocale, useTranslations } from "../../providers/i18n-provider.js";
import { WatchAdButton } from "../ads/watch-ad-button.js";
import { FormSheet } from "../panel/primitives.js";
import { AppText, Button, Skeleton } from "../ui/index.js";

/** The web's capacity dialog: a Coin slot, and "See Premium options" while the store sells it. */
export function NotebookCapacity({ count, limit, close }: { count: number; limit: PaywallLimit | null; close: () => void }) {
  const t = useTranslations("notebooks");
  const { locale } = useLocale();
  const copy = locale === "en" ? premiumEn : premiumTr;
  const paywall = usePaywall();
  // The paywall is a screen: the sheet slides away first (on iOS the next modal waits for it).
  const [dismiss] = useState(() => createDismissQueue(Platform.OS));
  const [leaving, setLeaving] = useState(false);
  const client = useQueryClient();
  const pending = useRef<{ expectedCost: number; expectedPurchasedSlots: number; idempotencyKey: string } | null>(null);
  const quote = useQuery({ queryKey: ["notebook-slots"], queryFn: fetchNotebookSlotQuote });
  const buy = useMutation({ mutationFn: purchaseNotebookSlot, onSuccess: async result => {
    client.setQueryData(["notebook-slots"], result);
    await Promise.all([client.invalidateQueries({ queryKey: ["notebook"] }), client.invalidateQueries({ queryKey: ["economy"] })]); close();
  } });
  const offer = quote.data;
  return <FormSheet title={t("capacity")} visible={!leaving} onDismiss={dismiss.flush} onClose={close} closeDisabled={buy.isPending} closeLabel={t("close")}>
    <AppText>{t("capacityBody", { n: count })}</AppText>
    {quote.isPending ? <Skeleton height={48} /> : !offer ? <Button label={t("retry")} onPress={() => void quote.refetch()} /> :
      offer.canPurchase ? <Button label={t("buy", { cost: offer.cost })} loading={buy.isPending} onPress={() => {
        pending.current ??= { expectedCost: offer.cost, expectedPurchasedSlots: offer.purchasedSlots, idempotencyKey: newRequestId() };
        buy.mutate(pending.current);
      }} /> : offer.status === "INSUFFICIENT_COIN" ? <>
        <AppText tone="secondary">{t("balance", { n: offer.coinConfirmed, cost: offer.cost })}</AppText>
        <WatchAdButton balance={offer.coinConfirmed} price={offer.cost} onRewarded={() => void quote.refetch()} />
      </> : null}
    {buy.isError && <AppText tone="danger">{buy.error.message || t("error")}</AppText>}
    {paywall.canSell && <>
      {!offer?.canPurchase && !quote.isPending && <AppText tone="secondary">{copy.notebookPremiumBody}</AppText>}
      <Button label={copy.notebookPremium} variant="secondary" disabled={buy.isPending}
        onPress={() => {
          setLeaving(true);
          dismiss.queue(() => { close(); paywall.open(undefined, limit ?? undefined); });
        }} />
    </>}
  </FormSheet>;
}
