import { useState } from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";
import { ApiClientError } from "@mentor/api-client";
import { ChatRoundDotsIcon } from "@solar-icons/react-native/linear/chat-round-dots";
import { AltArrowRightIcon } from "@solar-icons/react-native/linear/alt-arrow-right";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { art } from "../../lib/art.js";
import { fetchFocusingNow } from "../../lib/community-api.js";
import { feedItemToPostModel, type CommunityPostModel } from "../../lib/community-view.js";
import { getForumHub, isForumDisabled, joinZone } from "../../lib/forum-api.js";
import { haptics } from "../../lib/haptics.js";
import { useAppAvailability } from "../../providers/availability-provider.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { useToast } from "../../providers/toast-provider.js";
import { PanelCard } from "../panel/primitives.js";
import { AppText, Button, Chip, ScreenLoadingSkeleton, StateView } from "../ui/index.js";
import { CommunityAvatar } from "./community-avatar.js";
import { useCommunityCopy } from "./community-copy.js";
import { CommunityHubWaitingQuestions } from "./community-hub-waiting-questions.js";
import type { ComposerMode } from "./community-composer-sheet.js";
import { CommunityPuhuNote, CommunityTextLink } from "./community-surface.js";

export function CommunityHubView({
  onCompose,
  onOpenFeed,
  onOpenWaitingFeed,
  onOpenFeedWithTag,
  onOpenTables,
  onOpenZone,
  onOpenThread,
  onOpenMember,
}: {
  onCompose: (mode: ComposerMode) => void;
  onOpenFeed: () => void;
  onOpenWaitingFeed: () => void;
  onOpenFeedWithTag: (slug: string) => void;
  onOpenTables: () => void;
  onOpenZone: (slug: string) => void;
  onOpenThread: (post: CommunityPostModel) => void;
  onOpenMember: (username: string) => void;
}) {
  const queryClient = useQueryClient();
  const { availability } = useAppAvailability();
  const { palette, radii, space, touchTargets } = useThemeTokens();
  const t = useTranslations("community");
  const copy = useCommunityCopy();
  const toast = useToast();
  const [joiningZoneId, setJoiningZoneId] = useState<string | null>(null);

  const hubQuery = useQuery({
    queryKey: ["forum", "hub"],
    queryFn: getForumHub,
    enabled: Boolean(availability?.forum),
  });

  const focusingQuery = useQuery({
    queryKey: ["coaching", "focusing"],
    queryFn: fetchFocusingNow,
    staleTime: 30_000,
  });

  async function handleQuickJoin(zoneId: string) {
    setJoiningZoneId(zoneId);
    haptics.selection();
    try {
      await joinZone(zoneId);
      await queryClient.invalidateQueries({ queryKey: ["forum"] });
    } catch (err) {
      toast.show(err instanceof ApiClientError ? err.message : t("error_title"));
    } finally {
      setJoiningZoneId(null);
    }
  }

  if (!availability?.forum || isForumDisabled(hubQuery.error)) {
    return (
      <PanelCard style={styles.disabledCard}>
        <Image source={art.puhuDefault} style={styles.disabledMascot} resizeMode="contain" />
        <AppText variant="cardTitle">{t("soon_title")}</AppText>
        <AppText variant="body" tone="secondary" style={styles.centeredText}>
          {t("soon_desc")}
        </AppText>
      </PanelCard>
    );
  }

  if (hubQuery.isLoading) {
    return <ScreenLoadingSkeleton />;
  }

  if (hubQuery.isError || !hubQuery.data) {
    return (
      <StateView
        tone="error"
        title={t("error_title")}
        body={hubQuery.error instanceof ApiClientError ? hubQuery.error.message : t("soon_desc")}
        actionLabel={t("retry")}
        onAction={() => void hubQuery.refetch()}
      />
    );
  }

  const hub = hubQuery.data;
  const focusingNow = focusingQuery.data ?? 0;
  const discussions = [
    ...(hub.featured ? [hub.featured] : []),
    ...hub.continueDiscussions.filter((item) => item.id !== hub.featured?.id),
  ].slice(0, 4);

  return (
    <View style={{ gap: space.xl }}>
      <PanelCard style={{ gap: space.md, padding: space.xl }}>
        <CommunityPuhuNote text={discussions.length ? t("hub_bubble") : copy("hub_bubble_quiet")} />
        <AppText variant="sectionHeading" accessibilityRole="header">{t("hub_prompt")}</AppText>
        <Button label={t("hub_share")} onPress={() => onCompose("CHAT")} />
        <CommunityTextLink label={t("hub_ask")} onPress={() => onCompose("QA")} />

        {focusingNow > 0 ? (
          <Pressable
            accessibilityRole="button"
            onPress={onOpenTables}
            style={[
              styles.focusStrip,
              {
                backgroundColor: palette.playSelected,
                borderColor: palette.ctaPlayEdge,
                borderRadius: radii.inner,
              },
            ]}
          >
            <AppText
              variant="caption"
              style={{ color: palette.playSelectedInk, fontWeight: "800", flex: 1 }}
            >
              {t("hub_focusing_now", { count: focusingNow })}
            </AppText>
            <AppText variant="caption" style={{ color: palette.playSelectedInk, fontWeight: "800" }}>
              {t("hub_join_table")}
            </AppText>
          </Pressable>
        ) : null}
      </PanelCard>

      <CommunityHubWaitingQuestions
        snapshotItems={hub.adContext?.waitingQuestions}
        onOpenFeed={onOpenWaitingFeed}
        onOpenThread={onOpenThread}
      />

      {discussions.length > 0 ? (
        <PanelCard style={{ padding: space.xl }}>
          <View style={[styles.sectionHeader, { gap: space.sm }]}>
            <AppText variant="cardTitle" accessibilityRole="header" style={styles.rowText}>{t("hub_continue")}</AppText>
            <CommunityTextLink label={t("hub_open_feed")} onPress={onOpenFeed} />
          </View>
          {discussions.map((item) => (
            <Pressable key={item.id} accessibilityRole="link" onPress={() => onOpenThread(feedItemToPostModel(item))}
              style={[styles.discussion, { borderColor: palette.border, minHeight: touchTargets.min, gap: space.sm, paddingVertical: space.md }]}>
              <ChatRoundDotsIcon size={20} color={palette.secondary} />
              <View style={styles.rowText}>
                {item.id === hub.featured?.id ? <AppText variant="caption" tone="secondary">{t("hub_featured_eyebrow")}</AppText> : null}
                <AppText variant="cardTitle" numberOfLines={2}>{item.title ?? item.body}</AppText>
                <AppText variant="caption" tone="secondary">{item.zone.title}</AppText>
              </View>
              <AltArrowRightIcon size={17} color={palette.secondary} />
            </Pressable>
          ))}
        </PanelCard>
      ) : null}

      {hub.recommendedZones.length > 0 ? (
        <PanelCard style={styles.section}>
          <AppText variant="cardTitle">{t("hub_rooms")}</AppText>
          {hub.recommendedZones.map((zone) => (
            <View key={zone.id} style={[styles.zoneRow, { borderColor: palette.playLine, borderRadius: radii.inner }]}>
              <Pressable accessibilityRole="link" onPress={() => onOpenZone(zone.slug)} style={[styles.zoneInfo, { minHeight: touchTargets.min }]}>
                <AppText style={styles.zoneTitle} numberOfLines={1}>
                  {zone.title}
                </AppText>
                {zone.description ? <AppText variant="caption" tone="secondary" numberOfLines={2}>{zone.description}</AppText> : null}
              </Pressable>
              {zone.myStatus !== "ACTIVE" ? (
                <Button
                  label={t("join_zone_cta")}
                  loading={joiningZoneId === zone.id}
                  onPress={() => void handleQuickJoin(zone.id)}
                  variant="secondary"
                />
              ) : null}
            </View>
          ))}
        </PanelCard>
      ) : null}

      {hub.supporters.length > 0 ? (
        <PanelCard style={styles.section}>
          <AppText variant="cardTitle">{t("hub_supporters")}</AppText>
          <View style={styles.chipsWrap}>
            {hub.supporters.map((person) => (
              <Pressable
                key={person.id}
                accessibilityRole="button"
                onPress={() => onOpenMember(person.username)}
                style={[
                  styles.supporterPill,
                  { backgroundColor: palette.surfaceAlt, borderColor: palette.border, borderRadius: radii.pill },
                ]}
              >
                <CommunityAvatar name={person.displayName} avatarUrl={person.avatarUrl} size={26} />
                <AppText variant="caption" style={{ fontWeight: "700" }} numberOfLines={1}>
                  {person.displayName}
                </AppText>
              </Pressable>
            ))}
          </View>
        </PanelCard>
      ) : null}

      {hub.trendingTags.length > 0 ? (
        <PanelCard style={styles.section}>
          <AppText variant="cardTitle">{t("hub_tags")}</AppText>
          <View style={styles.chipsWrap}>
            {hub.trendingTags.map((tag) => (
              <Chip
                key={tag.id}
                label={`#${tag.name} · ${tag.threadCount}`}
                onPress={() => onOpenFeedWithTag(tag.slug)}
              />
            ))}
          </View>
        </PanelCard>
      ) : null}

      {!discussions.length ? <CommunityTextLink label={t("hub_open_feed")} onPress={onOpenFeed} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 10 },
  disabledCard: { alignItems: "center", gap: 10, paddingVertical: 28 },
  disabledMascot: { width: 88, height: 88 },
  centeredText: { textAlign: "center" },
  sectionHeader: { flexDirection: "row", alignItems: "center", flexWrap: "wrap" },
  discussion: { flexDirection: "row", alignItems: "center", borderTopWidth: StyleSheet.hairlineWidth },
  rowText: { flex: 1, minWidth: 0 },
  focusStrip: {
    minHeight: 44,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  zoneRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 10,
  },
  zoneInfo: { flex: 1, justifyContent: "center" },
  zoneTitle: { fontSize: 15, fontWeight: "700" },
  chipsWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  supporterPill: {
    minHeight: 44,
    borderWidth: 1,
    paddingLeft: 6,
    paddingRight: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
});
