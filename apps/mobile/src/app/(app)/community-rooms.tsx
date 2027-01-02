import { useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { ApiClientError } from "@mentor/api-client";
import type { ZoneView } from "@mentor/types";
import { AltArrowRightIcon } from "@solar-icons/react-native/linear/alt-arrow-right";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCommunityCopy } from "../../components/community/community-copy.js";
import { DetailBar } from "../../components/community/detail-bar.js";
import { useCommunityNav } from "../../components/community/use-community-nav.js";
import { useRoomMembership } from "../../components/community/use-room-membership.js";
import { ZoneIcon } from "../../components/community/zone-icon.js";
import { AppText, Skeleton, StateView } from "../../components/ui/index.js";
import { groupZonesByMembership, roomAccess } from "../../lib/community-view.js";
import { isForumDisabled, listForumZones } from "../../lib/forum-api.js";
import { useAppAvailability } from "../../providers/availability-provider.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";

/** Every room in one list: the student's own first, then the ones they can join. */
export default function CommunityRoomsScreen() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { availability } = useAppAvailability();
  const { palette, space } = useThemeTokens();
  const t = useTranslations("community");
  const common = useTranslations("common");
  const copy = useCommunityCopy();
  const [refreshing, setRefreshing] = useState(false);
  const zones = useQuery({ queryKey: ["forum", "zones"], queryFn: listForumZones, enabled: Boolean(availability?.forum) });
  const { mine, others } = groupZonesByMembership(zones.data ?? []);

  async function refresh() {
    setRefreshing(true);
    try {
      await queryClient.invalidateQueries({ queryKey: ["forum", "zones"] });
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <View style={[styles.screen, { backgroundColor: palette.bg }]}>
      <DetailBar title={copy("rooms_title")} />
      <ScrollView style={styles.screen} contentContainerStyle={{ paddingBottom: insets.bottom + space.xl }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={palette.playSelectedInk} />}>
        {!availability?.forum || isForumDisabled(zones.error) ? (
          <View style={{ padding: space.lg }}><StateView title={t("soon_title")} body={t("soon_desc")} /></View>
        ) : zones.isPending ? (
          <View accessibilityRole="progressbar">
            {[0, 1, 2, 3].map((row) => (
              <View key={row} style={[styles.row, { borderBottomColor: palette.border }]}>
                <Skeleton width={24} height={24} />
                <View style={[styles.text, styles.skeleton]}><Skeleton width="54%" height={15} /><Skeleton width="38%" height={12} /></View>
              </View>
            ))}
          </View>
        ) : zones.isError ? (
          <View style={{ padding: space.lg }}>
            <StateView tone="error" title={t("error_title")}
              body={zones.error instanceof ApiClientError ? zones.error.message : common("error_body")}
              actionLabel={t("retry")} onAction={() => void zones.refetch()} />
          </View>
        ) : zones.data.length === 0 ? (
          <View style={{ padding: space.lg }}><StateView title={copy("rooms_title")} body={t("zones_empty")} /></View>
        ) : (
          <>
            <RoomGroup title={t("group_mine")} zones={mine} />
            <RoomGroup title={copy("rooms_joinable")} zones={others} />
          </>
        )}
      </ScrollView>
    </View>
  );
}

function RoomGroup({ title, zones }: { title: string; zones: readonly ZoneView[] }) {
  if (zones.length === 0) return null;
  return (
    <>
      <AppText accessibilityRole="header" tone="muted" style={styles.heading}>{title}</AppText>
      {zones.map((zone) => <RoomRow key={zone.id} zone={zone} />)}
    </>
  );
}

function RoomRow({ zone }: { zone: ZoneView }) {
  const { palette } = useThemeTokens();
  const t = useTranslations("community");
  const copy = useCommunityCopy();
  const { openRoom } = useCommunityNav();
  const { busy, join } = useRoomMembership(zone);
  const { bar } = roomAccess(zone);
  const open = () => openRoom(zone.slug);
  // Asking needs the room's own page, where the bar explains what happens next.
  const action = bar === "join" ? { label: copy("room_join_short"), onPress: () => void join() }
    : bar === "request" ? { label: copy("room_request_short"), onPress: open }
      : bar === "pending" ? { label: copy("room_pending_short"), onPress: open } : null;

  return (
    <Pressable accessibilityRole="button" onPress={open}
      style={({ pressed }) => [styles.row, { borderBottomColor: palette.border, backgroundColor: pressed ? palette.surfaceAlt : undefined }]}>
      <ZoneIcon type={zone.type} size={24} color={palette.main} />
      <View style={styles.text}>
        <AppText numberOfLines={2} style={styles.name}>{zone.title}</AppText>
        <AppText numberOfLines={1} tone="muted" tabularNums style={styles.sub}>
          {`${copy("room_posts", { count: zone.threadCount })} · ${t("members_count", { count: zone.memberCount })}`}
        </AppText>
      </View>
      {action ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`${action.label}, ${zone.title}`} disabled={busy}
          accessibilityState={{ disabled: busy, busy }} onPress={action.onPress} hitSlop={4}
          style={({ pressed }) => [styles.join, { borderColor: palette.border, backgroundColor: pressed ? palette.surfaceAlt : palette.bg, opacity: busy ? 0.5 : 1 }]}>
          <AppText style={styles.joinLabel}>{action.label}</AppText>
        </Pressable>
      ) : <AltArrowRightIcon size={18} color={palette.muted} strokeWidth={2} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  heading: { fontSize: 13, lineHeight: 18, fontWeight: "800", paddingHorizontal: 16, paddingTop: 18, paddingBottom: 6 },
  row: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 62, paddingHorizontal: 16, paddingVertical: 11, borderBottomWidth: StyleSheet.hairlineWidth },
  text: { flex: 1, minWidth: 0 },
  skeleton: { gap: 8 },
  name: { fontSize: 15.5, lineHeight: 21, fontWeight: "800" },
  sub: { fontSize: 13, lineHeight: 18, fontWeight: "600" },
  join: { minHeight: 36, justifyContent: "center", paddingHorizontal: 14, borderRadius: 12, borderWidth: 1.5 },
  joinLabel: { fontSize: 14, lineHeight: 19, fontWeight: "800" },
});
