import { Pressable, StyleSheet, View } from "react-native";
import { AltArrowRightIcon } from "@solar-icons/react-native/linear/alt-arrow-right";
import { ChatRoundDotsIcon } from "@solar-icons/react-native/linear/chat-round-dots";
import { useQuery } from "@tanstack/react-query";
import type { ForumFeedItem } from "@mentor/types";
import { feedItemToPostModel, type CommunityPostModel } from "../../lib/community-view.js";
import { getForumFeed } from "../../lib/forum-api.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { PanelCard } from "../panel/primitives.js";
import { AppText } from "../ui/index.js";
import { CommunityTextLink } from "./community-surface.js";

export function CommunityHubWaitingQuestions({
  snapshotItems,
  onOpenFeed,
  onOpenThread,
}: {
  snapshotItems?: ForumFeedItem[];
  onOpenFeed: () => void;
  onOpenThread: (post: CommunityPostModel) => void;
}) {
  const { palette, space, touchTargets } = useThemeTokens();
  const t = useTranslations("community");
  const query = useQuery({
    queryKey: ["forum", "feed", "hub-waiting-questions"],
    queryFn: () => getForumFeed({ scope: "relevant", sort: "recent", unanswered: true, limit: 4 }),
    enabled: snapshotItems === undefined,
  });
  const items = (snapshotItems ?? query.data?.items)?.slice(0, 3);
  if (!items?.length) return null;

  return (
    <PanelCard style={{ padding: space.xl }}>
      <View style={[styles.row, { gap: space.sm }]}>
        <AppText accessibilityRole="header" variant="cardTitle" style={styles.fill}>
          {t("hub_waiting_title")}
        </AppText>
        <CommunityTextLink label={t("hub_lend_hand")} onPress={onOpenFeed} />
      </View>
      {items.map((item) => (
        <Pressable key={item.id} accessibilityRole="link"
          onPress={() => onOpenThread(feedItemToPostModel(item))}
          style={[styles.row, { borderTopWidth: StyleSheet.hairlineWidth, borderColor: palette.border, minHeight: touchTargets.min, gap: space.sm, paddingVertical: space.md }]}>
          <ChatRoundDotsIcon size={20} color={palette.secondary} />
          <View style={styles.fill}>
            <AppText variant="cardTitle" numberOfLines={2}>{item.title ?? item.body}</AppText>
            <AppText variant="caption" tone="secondary" numberOfLines={1}>
              {item.zone.title} · {item.author.displayName || t("unknown_author")}
            </AppText>
          </View>
          <AltArrowRightIcon size={17} color={palette.secondary} />
        </Pressable>
      ))}
    </PanelCard>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  fill: { flex: 1, minWidth: 0 },
});
