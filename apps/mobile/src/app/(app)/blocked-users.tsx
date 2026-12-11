import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiClientError } from "@mentor/api-client";
import type { BlockedUser } from "@mentor/types";
import { AltArrowLeftIcon } from "@solar-icons/react-native/linear/alt-arrow-left";
import { CommunityAvatar } from "../../components/community/community-avatar.js";
import { useBlocksCopy } from "../../components/community/moderation-sheets.js";
import { PanelCard } from "../../components/panel/primitives.js";
import { AppText, Button, ScreenLoadingSkeleton, StateView } from "../../components/ui/index.js";
import { listBlockedUsers, unblockForumUser } from "../../lib/forum-api.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { useToast } from "../../providers/toast-provider.js";

/** Ayarlar → Engellenen kullanıcılar: the community block list, one "Engeli kaldır" per member. */
export default function BlockedUsersScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { palette, space } = useThemeTokens();
  const t = useBlocksCopy();
  const query = useQuery({ queryKey: ["forum-blocks"], queryFn: listBlockedUsers });
  const unblock = useMutation({
    mutationFn: (member: BlockedUser) => unblockForumUser(member.userId),
    onSuccess: (_, member) => {
      toast.show(t("unblock_done", { name: member.displayName.trim() || t("unnamed") }));
      void queryClient.invalidateQueries({ queryKey: ["forum-blocks"] });
      void queryClient.invalidateQueries({ queryKey: ["forum"] });
    },
    onError: (err) => toast.show(err instanceof ApiClientError ? err.message : t("failed")),
  });

  return (
    <View style={[styles.screen, { backgroundColor: palette.bg }]}>
      <View style={[styles.topChrome, { paddingTop: insets.top, backgroundColor: palette.surface, borderBottomColor: palette.playLine }]}>
        <View style={styles.navBar}>
          <Pressable accessibilityRole="button" accessibilityLabel={t("back")} onPress={() => router.back()} style={styles.iconBtn}>
            <AltArrowLeftIcon size={22} color={palette.main} strokeWidth={1.75} />
          </Pressable>
          <AppText accessibilityRole="header" style={styles.navTitle} numberOfLines={1}>
            {t("list_title")}
          </AppText>
          <View style={styles.iconBtn} />
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: space.md, paddingBottom: insets.bottom + 24, gap: 12 }}>
        <AppText variant="caption" tone="secondary">{t("list_hint")}</AppText>
        {query.isLoading ? (
          <ScreenLoadingSkeleton />
        ) : query.isError ? (
          <StateView tone="error" title={t("load_failed")} body={t("failed")} actionLabel={t("retry")} onAction={() => void query.refetch()} />
        ) : !query.data?.length ? (
          <PanelCard style={styles.card}>
            <AppText variant="body" tone="secondary">{t("list_empty")}</AppText>
          </PanelCard>
        ) : (
          query.data.map((member) => {
            const name = member.displayName.trim() || t("unnamed");
            return (
              <PanelCard key={member.userId} style={[styles.card, styles.row]}>
                <CommunityAvatar name={name} avatarUrl={member.avatarUrl} size={36} />
                <View style={styles.meta}>
                  <AppText numberOfLines={1} style={styles.name}>{name}</AppText>
                  {member.username ? (
                    <AppText numberOfLines={1} variant="caption" tone="muted">@{member.username}</AppText>
                  ) : null}
                </View>
                <Button
                  variant="secondary"
                  label={t("unblock")}
                  accessibilityLabel={`${t("unblock")}: ${name}`}
                  loading={unblock.isPending && unblock.variables?.userId === member.userId}
                  disabled={unblock.isPending}
                  onPress={() => unblock.mutate(member)}
                />
              </PanelCard>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  topChrome: { borderBottomWidth: 1 },
  navBar: { flexDirection: "row", alignItems: "center", height: 52, paddingHorizontal: 8 },
  iconBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  navTitle: { flex: 1, textAlign: "center", fontSize: 17, fontWeight: "800" },
  card: { padding: 16 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  meta: { flex: 1, minWidth: 0 },
  name: { fontWeight: "700" },
});
