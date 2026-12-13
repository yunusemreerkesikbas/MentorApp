import { memo } from "react";
import { Pressable, View } from "react-native";
import { Image } from "expo-image";
import { CheckIcon } from "@solar-icons/react-native/linear/check";
import { NotesIcon } from "@solar-icons/react-native/linear/notes";
import type { NotebookEntryDto } from "@mentor/types";
import { useAuth } from "../../providers/auth-provider.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText } from "../ui/index.js";
import { useCardTitle } from "./entry-card.js";

/** The lilac of an error type, as on a card's label. */
const REASON_INK = { light: "#6b5a93", dark: "#c4b5f0" } as const;

/** One mistake in a list. `onPick` makes its picture a checkbox. */
export const EntryRow = memo(function EntryRow({ entry, badge, strong, picked = false, disabled, onPick, onOpen }: {
  entry: NotebookEntryDto; badge: string | null; /** The badge calls to something, rather than only telling. */ strong?: boolean;
  picked?: boolean; disabled?: boolean; onPick?: (id: string) => void; onOpen: (entry: NotebookEntryDto) => void;
}) {
  const t = useTranslations("notebooks");
  const { mediaImageSource } = useAuth();
  const { mode, palette, space, touchTargets } = useThemeTokens();
  const title = useCardTitle()(entry);
  const reason = t(`reason_${entry.errorType}`);
  const thumb = (
    <View style={{ width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center", overflow: "hidden", borderWidth: 1, borderColor: palette.border, backgroundColor: palette.surfaceAlt }}>
      {entry.url ? <Image cachePolicy="none" source={mediaImageSource(entry.url)} contentFit="cover" style={{ width: 44, height: 44 }} />
        : <NotesIcon size={20} color={palette.secondary} />}
    </View>
  );
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.md, borderBottomWidth: 1, borderColor: palette.border, opacity: disabled ? 0.55 : 1 }}>
      {onPick ? (
        <Pressable accessibilityRole="checkbox" accessibilityLabel={t("listPick", { card: title })} accessibilityState={{ checked: picked }}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 4 }} onPress={() => onPick(entry.id)} style={{ width: 48, height: 48 }}>
          {thumb}
          <View style={{ position: "absolute", right: 0, bottom: 0, width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center",
            borderWidth: 2, borderColor: picked ? palette.ctaPlayBg : palette.muted, backgroundColor: picked ? palette.ctaPlayBg : palette.surface }}>
            {picked ? <CheckIcon size={14} color={palette.ctaPlayInk} /> : null}
          </View>
        </Pressable>
      ) : thumb}
      <Pressable accessibilityRole="button" accessibilityLabel={[title, entry.note, reason, badge].filter(Boolean).join(", ")} accessibilityState={{ disabled }}
        disabled={disabled} onPress={() => onOpen(entry)}
        style={({ pressed }) => ({ flex: 1, minHeight: touchTargets.min, flexDirection: "row", alignItems: "center", gap: space.sm, paddingVertical: space.md, opacity: pressed ? 0.6 : 1 })}>
        <View style={{ flex: 1 }}>
          <AppText numberOfLines={2} style={{ fontSize: 15, lineHeight: 21, fontWeight: "800" }}>{title}</AppText>
          {entry.note ? <AppText tone="secondary" numberOfLines={1} style={{ fontSize: 13, lineHeight: 19 }}>{entry.note}</AppText> : null}
          <AppText style={{ fontSize: 12, lineHeight: 18, fontWeight: "700", color: REASON_INK[mode === "dark" ? "dark" : "light"] }}>{reason}</AppText>
        </View>
        {badge ? <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: strong ? palette.playSelected : palette.surfaceAlt }}>
          <AppText numberOfLines={1} style={{ fontSize: 12, lineHeight: 16, fontWeight: "800", color: strong ? palette.playSelectedInk : palette.secondary }}>{badge}</AppText>
        </View> : null}
      </Pressable>
    </View>
  );
});
