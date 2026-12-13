import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SortIcon } from "@solar-icons/react-native/linear/sort";
import { WidgetIcon } from "@solar-icons/react-native/linear/widget";
import { useQuery } from "@tanstack/react-query";
import { groupZonesByMembership } from "../../lib/community-view.js";
import { listForumZones } from "../../lib/forum-api.js";
import { haptics } from "../../lib/haptics.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { useCommunityCopy } from "./community-copy.js";
import { Pill } from "./pill.js";
import { useCommunityNav } from "./use-community-nav.js";
import { ZoneIcon } from "./zone-icon.js";

/** The feed's one row of choices: its settings, every room, then the student's own rooms. */
export function FeedStrip({ filtered, onOpenFilter }: { filtered: boolean; onOpenFilter: () => void }) {
  const { palette } = useThemeTokens();
  const copy = useCommunityCopy();
  const nav = useCommunityNav();
  const zones = useQuery({ queryKey: ["forum", "zones"], queryFn: listForumZones }).data ?? [];
  const { mine } = groupZonesByMembership(zones);

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
      <Pressable accessibilityRole="button" accessibilityLabel={copy("feed_filters")} accessibilityState={{ selected: filtered }}
        onPress={() => { haptics.selection(); onOpenFilter(); }} style={({ pressed }) => [styles.touch, { opacity: pressed ? 0.7 : 1 }]}>
        <View style={[styles.filter, { backgroundColor: filtered ? palette.main : palette.bg, borderColor: filtered ? palette.main : palette.border }]}>
          <SortIcon size={18} color={filtered ? palette.bg : palette.main} strokeWidth={2} />
        </View>
      </Pressable>
      <Pill label={copy("feed_all_rooms")} icon={(color) => <WidgetIcon size={16} color={color} strokeWidth={2} />} onPress={nav.openRooms} />
      {(mine.length > 0 ? mine : zones).map((zone) => (
        <Pill key={zone.id} label={zone.title} icon={(color) => <ZoneIcon type={zone.type} size={16} color={color} />} onPress={() => nav.openRoom(zone.slug)} />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  strip: { alignItems: "center", gap: 8, paddingLeft: 12, paddingRight: 16, paddingVertical: 6 },
  touch: { width: 44, height: 44, alignItems: "center", justifyContent: "center", marginRight: -4 },
  filter: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, alignItems: "center", justifyContent: "center" },
});
