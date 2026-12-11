import { StyleSheet, View } from "react-native";
import { showShortfallAd } from "../../lib/rewarded-ad.js";
import { useRewardedAd } from "../../lib/use-rewarded-ad.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { Button } from "../ui/index.js";
import { AppText } from "../ui/text.js";

/** "Reklam izle · +25 Coin" under a Coin price the student cannot cover yet; nothing otherwise. */
export function WatchAdButton({
  balance,
  price,
  onRewarded,
}: {
  balance: number;
  price: number;
  onRewarded: () => void;
}) {
  const t = useTranslations("ads");
  const { offer, busy, watch } = useRewardedAd({ onRewarded });

  if (!offer || !showShortfallAd(offer, balance, price)) return null;

  return (
    <View style={styles.wrap}>
      <Button
        variant="secondary"
        label={busy ? t("watching") : t("watch_button", { coin: offer.rewardCoin })}
        accessibilityLabel={`${t("label")}: ${t("watch_button", { coin: offer.rewardCoin })}`}
        disabled={busy}
        onPress={() => void watch()}
      />
      <AppText variant="caption" tone="secondary" style={styles.hint}>
        {t("watch_button_hint", { count: offer.dailyRemaining })}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 4 },
  hint: { textAlign: "center", fontWeight: "600" },
});
