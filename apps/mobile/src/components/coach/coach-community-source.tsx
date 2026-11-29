import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import type { ForumCoachBridgeView } from "@mentor/types";
import { cardShadow } from "../../lib/layout.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText } from "../ui/index.js";

/** Web "Topluluktan" card: where this conversation came from, with a way back to the discussion. */
export function CoachCommunitySource({ source }: { source: ForumCoachBridgeView | null }) {
  const t = useTranslations("puhu");
  const router = useRouter();
  const { palette, radii, space, touchTargets } = useThemeTokens();
  return (
    <View style={[cardShadow, { backgroundColor: palette.surface, borderRadius: radii.card, padding: space.md, gap: space.xs }]}>
      <AppText variant="micro" tone="muted">{source ? `${t("communitySource")} · ${source.zone.title}` : t("communitySource")}</AppText>
      {source ? <>
        <AppText variant="body" numberOfLines={2}>{source.threadTitle ?? source.tag.name}</AppText>
        <Pressable accessibilityRole="link" accessibilityLabel={t("returnToDiscussion")}
          style={{ minHeight: touchTargets.min, justifyContent: "center", alignSelf: "flex-start" }}
          onPress={() => router.push({ pathname: "/(app)/community-thread",
            params: { id: source.threadId, kind: source.zone.type === "QA" ? "question" : "thread" } } as never)}>
          <AppText variant="caption" style={{ color: palette.progress }}>{t("returnToDiscussion")}</AppText>
        </Pressable>
      </> : <AppText variant="caption" tone="secondary">{t("sourceUnavailable")}</AppText>}
    </View>
  );
}
