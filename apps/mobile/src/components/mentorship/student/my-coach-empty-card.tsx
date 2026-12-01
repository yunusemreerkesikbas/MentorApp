import { Image } from "expo-image";
import { StyleSheet } from "react-native";
import { art } from "../../../lib/art.js";
import { useTranslations } from "../../../providers/i18n-provider.js";
import { useThemeTokens } from "../../../providers/theme-provider.js";
import { LedgeButton, PanelCard } from "../../panel/primitives.js";
import { AppText } from "../../ui/index.js";
import { useMentorshipParityTranslations } from "../mentorship-parity-copy.js";

export function MyCoachEmptyCard({ off, onInvite }: { off: boolean; onInvite: () => void }) {
  const t = useTranslations("students");
  const copy = useMentorshipParityTranslations();
  const { space } = useThemeTokens();
  return (
    <PanelCard style={[styles.card, { gap: space.md, padding: space.xl }]}>
      <Image source={art.puhuEncouraging} style={styles.puhu} contentFit="contain" accessible={false} />
      <AppText accessibilityRole="header" variant="sectionHeading" style={styles.centered}>
        {off ? t("my_coach_off_title") : copy("my_coach_empty_title")}
      </AppText>
      <AppText variant="body" tone="secondary" style={styles.centered}>
        {off ? t("my_coach_off_body") : copy("my_coach_empty_body")}
      </AppText>
      {off ? null : (
        <LedgeButton accessibilityLabel={copy("my_coach_empty_cta")} onPress={onInvite}>
          {(ink) => <AppText variant="cardTitle" style={[styles.centered, { color: ink }]}>{copy("my_coach_empty_cta")}</AppText>}
        </LedgeButton>
      )}
    </PanelCard>
  );
}

const styles = StyleSheet.create({
  card: { alignItems: "center" },
  puhu: { width: 120, height: 120 },
  centered: { textAlign: "center" },
});
