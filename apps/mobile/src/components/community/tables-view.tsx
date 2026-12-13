import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { ApiClientError } from "@mentor/api-client";
import type { StudyRoomDto } from "@mentor/types";
import { AltArrowRightIcon } from "@solar-icons/react-native/linear/alt-arrow-right";
import { useQuery } from "@tanstack/react-query";
import { fetchFocusingNow, listStudyRooms } from "../../lib/community-api.js";
import { haptics } from "../../lib/haptics.js";
import { useAppAvailability } from "../../providers/availability-provider.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { RoomCreateSheet, RoomJoinSheet } from "../session/room-sheets.js";
import { ROOM_BACKDROP } from "../session/session-stage.js";
import { AppText, Button, Skeleton, StateView } from "../ui/index.js";
import { useCommunityCopy } from "./community-copy.js";
import { CommunityEmpty } from "./community-empty.js";

/** Topluluk → Masalar: the student's tables in one flat list. Shares its data with the session screen's card. */
export function TablesView() {
  const router = useRouter();
  const { availability } = useAppAvailability();
  const { palette, space } = useThemeTokens();
  const t = useTranslations("community");
  const tRoom = useTranslations("sessionRoom");
  const copy = useCommunityCopy();
  const [sheet, setSheet] = useState<"create" | "join" | null>(null);
  const enabled = Boolean(availability?.studyRooms);
  const tables = useQuery({ queryKey: ["study-rooms", "list"], queryFn: listStudyRooms, enabled, refetchInterval: 30_000 });
  const live = useQuery({ queryKey: ["coaching", "focusing"], queryFn: fetchFocusingNow, enabled }).data ?? 0;

  if (!enabled) return <View style={{ padding: space.lg }}><StateView title={t("soon_title")} body={t("soon_desc")} /></View>;

  const open = (id: string) => {
    setSheet(null);
    router.push({ pathname: "/(app)/study-room", params: { id } });
  };
  const list = tables.data ?? [];

  return (
    <>
      <View style={styles.head}>
        <AppText accessibilityRole="header" style={styles.title}>{tRoom("section_title")}</AppText>
        <AppText tone="secondary" tabularNums style={styles.lead}>{live > 0 ? copy("tables_live", { count: live }) : copy("tables_quiet")}</AppText>
      </View>

      {tables.isPending ? (
        <View accessibilityRole="progressbar">
          {[0, 1, 2].map((row) => (
            <View key={row} style={[styles.row, { borderBottomColor: palette.border }]}>
              <Skeleton width={64} height={64} borderRadius={14} />
              <View style={[styles.text, styles.skeleton]}><Skeleton width="56%" height={16} /><Skeleton width="44%" height={12} /></View>
            </View>
          ))}
        </View>
      ) : tables.isError && !tables.data ? (
        <View style={{ padding: space.lg }}>
          <StateView tone="error" title={t("error_title")}
            body={tables.error instanceof ApiClientError ? tables.error.message : t("room_action_error")}
            actionLabel={t("retry")} onAction={() => void tables.refetch()} />
        </View>
      ) : list.length === 0 ? (
        <CommunityEmpty text={tRoom("empty")} />
      ) : list.map((table) => <TableRow key={table.id} table={table} onPress={() => open(table.id)} />)}

      <View style={styles.actions}>
        <View style={styles.action}><Button label={tRoom("create_action")} onPress={() => setSheet("create")} /></View>
        <View style={styles.action}><Button label={tRoom("join_action")} variant="secondary" onPress={() => setSheet("join")} /></View>
      </View>
      {sheet === "create" ? <RoomCreateSheet onClose={() => setSheet(null)} onCreated={(table) => open(table.id)} /> : null}
      {sheet === "join" ? <RoomJoinSheet onClose={() => setSheet(null)} onJoined={open} /> : null}
    </>
  );
}

function TableRow({ table, onPress }: { table: StudyRoomDto; onPress: () => void }) {
  const { palette } = useThemeTokens();
  const t = useTranslations("sessionRoom");
  const copy = useCommunityCopy();
  return (
    <Pressable accessibilityRole="button" onPress={() => { haptics.selection(); onPress(); }}
      style={({ pressed }) => [styles.row, { borderBottomColor: palette.border, backgroundColor: pressed ? palette.surfaceAlt : undefined }]}>
      <Image source={ROOM_BACKDROP[table.theme]} contentFit="cover" accessible={false} style={[styles.photo, { opacity: table.isActive ? 1 : 0.5 }]} />
      <View style={styles.text}>
        <AppText numberOfLines={1} style={styles.name}>{table.name}</AppText>
        <AppText numberOfLines={1} tone="muted" tabularNums style={styles.sub}>
          {t("row_meta", { theme: t(`theme_${table.theme}`), filled: table.memberCount, capacity: table.capacity })}
        </AppText>
        {table.activeCount > 0 ? (
          <View style={styles.live}>
            <View style={[styles.dot, { backgroundColor: palette.success }]} />
            <AppText tabularNums style={[styles.sub, styles.strong, { color: palette.success }]}>{t("active_now", { count: table.activeCount })}</AppText>
          </View>
        ) : (
          <AppText tone="muted" style={styles.sub}>{copy(table.isActive ? "table_quiet" : "table_dormant")}</AppText>
        )}
      </View>
      <AltArrowRightIcon size={18} color={palette.muted} strokeWidth={2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  head: { gap: 2, paddingHorizontal: 16, paddingTop: 20, paddingBottom: 6 },
  title: { fontSize: 20, lineHeight: 27, fontWeight: "800" },
  lead: { fontSize: 14, lineHeight: 20, fontWeight: "600" },
  row: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  photo: { width: 64, height: 64, borderRadius: 14 },
  text: { flex: 1, minWidth: 0, gap: 1 },
  skeleton: { gap: 8 },
  name: { fontSize: 16, lineHeight: 21, fontWeight: "800" },
  sub: { fontSize: 13, lineHeight: 18, fontWeight: "600" },
  strong: { fontWeight: "800" },
  live: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  actions: { flexDirection: "row", gap: 12, paddingHorizontal: 16, paddingVertical: 20 },
  action: { flex: 1 },
});
