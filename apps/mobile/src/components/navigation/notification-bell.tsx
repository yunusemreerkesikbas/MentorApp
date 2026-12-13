import { Pressable, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { BellIcon } from "@solar-icons/react-native/linear/bell";
import { listNotifications } from "../../lib/notifications-api.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText } from "../ui/text.js";

export const BELL_SIZE = 44;

/** The bell with its unread badge, for any top bar. `ground` is the bar's colour, so the badge's ring blends in. */
export function NotificationBell({ ground }: { ground: string }) {
  const router = useRouter();
  const { palette } = useThemeTokens();
  const t = useTranslations("nav");
  const unread = useQuery({
    queryKey: ["notifications", "unread"],
    queryFn: async () => (await listNotifications()).unreadCount,
  }).data ?? 0;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={unread > 0 ? t("notifications_unread_label", { count: unread }) : t("notifications_label")}
      onPress={() => router.push("/(app)/notifications" as never)}
      style={styles.bell}
    >
      <BellIcon size={24} color={palette.main} strokeWidth={1.75} />
      {unread > 0 ? (
        <View style={[styles.badge, { backgroundColor: palette.ctaPlayBg, borderColor: ground }]}>
          <AppText variant="micro" tabularNums style={{ color: palette.ctaPlayInk, fontWeight: "800" }}>
            {unread > 9 ? "9+" : String(unread)}
          </AppText>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bell: { width: BELL_SIZE, height: BELL_SIZE, alignItems: "center", justifyContent: "center" },
  badge: {
    position: "absolute",
    top: 4,
    right: 2,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    paddingHorizontal: 3,
    alignItems: "center",
    justifyContent: "center",
  },
});
