import { Pressable, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { AltArrowLeftIcon } from "@solar-icons/react-native/linear/alt-arrow-left";
import { ApiClientError } from "@mentor/api-client";
import { useQuery } from "@tanstack/react-query";
import { ForumManagementView } from "../../../components/community/forum-management-view.js";
import { AppText, ScreenLoadingSkeleton, StateView } from "../../../components/ui/index.js";
import { isForumDisabled } from "../../../lib/forum-api.js";
import { getForumZone } from "../../../lib/forum-moderation-api.js";
import { STUDENT_CORE_ONLY } from "../../../lib/release-scope.js";
import { useAppAvailability } from "../../../providers/availability-provider.js";
import { useTranslations } from "../../../providers/i18n-provider.js";
import { useThemeTokens } from "../../../providers/theme-provider.js";

export default function ForumManagementScreen() {
  const { slug } = useLocalSearchParams<{ slug?: string }>();
  const roomSlug = typeof slug === "string" ? slug : "";
  const router = useRouter();
  const { availability } = useAppAvailability();
  const { palette, space, touchTargets } = useThemeTokens();
  const t = useTranslations("community");
  const enabled = !STUDENT_CORE_ONLY && Boolean(availability?.forum);
  const zone = useQuery({
    queryKey: ["forum", "zone", roomSlug],
    queryFn: () => getForumZone(roomSlug),
    enabled: Boolean(roomSlug) && enabled,
    refetchOnMount: "always",
  });

  function backToRoom() {
    if (router.canGoBack()) router.back();
    else router.replace({
      pathname: "/(app)/(tabs)/community",
      params: roomSlug ? { zoneSlug: roomSlug } : {},
    });
  }

  let content;
  if (!enabled || isForumDisabled(zone.error)) {
    content = <StateView title={t("soon_title")} body={t("soon_desc")} />;
  } else if (!roomSlug || (zone.isSuccess && zone.isFetchedAfterMount && !zone.data.canModerate)) {
    content = <StateView title={t("manage_title")} body={t("manage_denied")} />;
  } else if (zone.isError) {
    content = (
      <StateView
        tone="error"
        title={t("error_title")}
        body={zone.error instanceof ApiClientError ? zone.error.message : t("manage_load_error")}
        actionLabel={t("retry")}
        onAction={() => void zone.refetch()}
      />
    );
  } else if (zone.isSuccess && zone.isFetchedAfterMount) {
    content = <ForumManagementView key={zone.data.id} zone={zone.data} />;
  } else {
    content = <ScreenLoadingSkeleton />;
  }

  const ready = enabled && zone.isSuccess && zone.isFetchedAfterMount && zone.data.canModerate;

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: palette.bg }]} edges={["top", "bottom"]}>
      <View style={[styles.header, { backgroundColor: palette.surface, borderBottomColor: palette.playLine, paddingHorizontal: space.sm }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("back_cta")}
          onPress={backToRoom}
          style={[styles.back, { width: touchTargets.comfortable, height: touchTargets.comfortable }]}
        >
          <AltArrowLeftIcon size={22} color={palette.main} strokeWidth={1.75} />
        </Pressable>
        <AppText accessibilityRole="header" variant="cardTitle" style={styles.title}>
          {t("manage_title")}
        </AppText>
        <View style={{ width: touchTargets.comfortable }} />
      </View>
      {ready ? content : <View style={{ padding: space.md }}>{content}</View>}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", borderBottomWidth: StyleSheet.hairlineWidth },
  back: { alignItems: "center", justifyContent: "center" },
  title: { flex: 1, textAlign: "center" },
});
