import { StyleSheet, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { ApiClientError } from "@mentor/api-client";
import { useQuery } from "@tanstack/react-query";
import { CommunityEmpty } from "../../../components/community/community-empty.js";
import { DetailBar } from "../../../components/community/detail-bar.js";
import { ForumManagementView } from "../../../components/community/forum-management-view.js";
import { PostRowSkeleton } from "../../../components/community/post-row.js";
import { StateView } from "../../../components/ui/index.js";
import { isForumDisabled } from "../../../lib/forum-api.js";
import { getForumZone } from "../../../lib/forum-moderation-api.js";
import { STUDENT_CORE_ONLY } from "../../../lib/release-scope.js";
import { useAppAvailability } from "../../../providers/availability-provider.js";
import { useTranslations } from "../../../providers/i18n-provider.js";
import { useThemeTokens } from "../../../providers/theme-provider.js";

/** Oda yönetimi: opened from a room's ⋯ or from a report notification, for its moderators only. */
export default function ForumManagementScreen() {
  const { slug, queue } = useLocalSearchParams<{ slug?: string; queue?: string }>();
  const roomSlug = typeof slug === "string" ? slug : "";
  const { availability } = useAppAvailability();
  const { palette, space } = useThemeTokens();
  const t = useTranslations("community");
  const enabled = !STUDENT_CORE_ONLY && Boolean(availability?.forum);
  const zone = useQuery({
    queryKey: ["forum", "zone", roomSlug],
    queryFn: () => getForumZone(roomSlug),
    enabled: Boolean(roomSlug) && enabled,
    refetchOnMount: "always",
  });
  // The right to manage is read fresh each time, never from a cached room.
  const fresh = zone.isSuccess && zone.isFetchedAfterMount;

  return (
    <View style={[styles.screen, { backgroundColor: palette.bg }]}>
      <DetailBar title={t("manage_title")} />
      {enabled && fresh && zone.data.canModerate && !isForumDisabled(zone.error) ? (
        <ForumManagementView key={zone.data.id} zone={zone.data} reportsFirst={queue === "reports"} />
      ) : !enabled || isForumDisabled(zone.error) ? <CommunityEmpty puhu={false} text={t("soon_desc")} /> : zone.isError ? (
        <View style={{ padding: space.lg }}>
          <StateView tone="error" title={t("error_title")}
            body={zone.error instanceof ApiClientError ? zone.error.message : t("manage_load_error")}
            actionLabel={t("retry")} onAction={() => void zone.refetch()} />
        </View>
      ) : roomSlug && !fresh ? <PostRowSkeleton /> : <CommunityEmpty puhu={false} text={t("manage_denied")} />}
    </View>
  );
}

const styles = StyleSheet.create({ screen: { flex: 1 } });
