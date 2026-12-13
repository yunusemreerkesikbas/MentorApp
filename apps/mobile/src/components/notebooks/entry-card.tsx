import { Text, View, type TextStyle } from "react-native";
import { Image } from "expo-image";
import { lightThemeTokens } from "@mentor/ui/tokens";
import type { NotebookEntryDto } from "@mentor/types";
import { ENTRY_CARD, entryCard } from "../../lib/notebooks-view.js";
import { useAuth } from "../../providers/auth-provider.js";
import { useTranslations } from "../../providers/i18n-provider.js";

/** Web `--notebook-print*`: the photo print and what is written on a card. Paper keeps its colours at night. */
const PRINT = { paper: "#fff", caption: "#6f6656", tape: "rgba(236,214,170,0.75)", ink: "#26304a",
  due: lightThemeTokens.progress, edge: "rgba(15,34,51,0.1)", chip: "#ece3ff", chipInk: "#5d4f86",
  soft: lightThemeTokens.secondary, answered: "#1d6fbf", healed: "#2e7d54" } as const;

/** The card's own name: its topic, its subject, or that it has neither. */
export function useCardTitle() {
  const t = useTranslations("notebooks");
  return (entry: NotebookEntryDto | undefined) => entry?.topicName ?? entry?.subjectName ?? t("unlabelled");
}

/** Web `restingTilt`: the same small lean for the same card, every time. */
function restingTilt(id: string) {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) | 0;
  return ((Math.abs(hash) % 31) - 15) / 10;
}

/**
 * Web `NotebookEntryCard`: one mistake on the page. A photographed one is a taped print, a written one
 * a paper card. `width` and `height` are the card's on the page, `scale` screen points per page unit.
 */
export function EntryCard({ entry, due, selected, width, height, scale }: {
  entry: NotebookEntryDto | undefined; due: boolean; selected: boolean; width: number; height: number; scale: number;
}) {
  const t = useTranslations("notebooks");
  const { mediaImageSource } = useAuth();
  const title = useCardTitle()(entry);
  const healed = entry?.status === "HEALED";
  if (entry && (entry.storageKey || entry.url)) {
    const u = (width * scale) / 100;
    return (
      <View style={{ flex: 1, opacity: healed ? 0.55 : 1, transform: [{ rotate: selected ? "0deg" : `${restingTilt(entry.id)}deg` }] }}>
        <View style={{ flex: 1, gap: 1.6 * u, padding: 3 * u, borderRadius: 0.8 * u, backgroundColor: PRINT.paper, boxShadow: "0px 6px 12px rgba(30,30,40,0.22)" }}>
          <Text allowFontScaling={false} numberOfLines={1} style={{ paddingHorizontal: 11 * u, textAlign: "center", fontFamily: "Nunito_800ExtraBold",
            fontSize: Math.max(8, 2.6 * u), color: PRINT.caption }}>{title}</Text>
          <Image source={mediaImageSource(entry.url)} cachePolicy="none" contentFit="contain" style={{ flex: 1 }} />
        </View>
        {due ? <View style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, borderWidth: 2, borderColor: PRINT.due, borderRadius: 0.8 * u }} /> : null}
        {[{ left: -3.6 * u, top: -2.4 * u, angle: "-32deg" }, { right: -3.6 * u, top: -2 * u, angle: "30deg" }].map(({ angle, ...at }) =>
          <View key={angle} style={{ position: "absolute", ...at, width: 17 * u, height: 5.6 * u, backgroundColor: PRINT.tape, transform: [{ rotate: angle }] }} />)}
      </View>
    );
  }
  const { unit, noteLines } = entryCard({ width, height });
  const u = unit * scale;
  const line = (part: number, share: number): TextStyle => ({ fontSize: part * share * u, lineHeight: part * u, includeFontPadding: false });
  return (
    <View style={{ flex: 1, gap: ENTRY_CARD.gap * u, padding: ENTRY_CARD.pad * u, borderRadius: Math.min(14, 40 * u), backgroundColor: PRINT.paper,
      borderWidth: due ? 2 : 1, borderColor: due ? PRINT.due : PRINT.edge, boxShadow: "0px 4px 10px rgba(30,30,40,0.14)", opacity: healed ? 0.55 : 1, overflow: "hidden" }}>
      {entry ? <>
        <View style={{ alignSelf: "flex-start", maxWidth: "100%", paddingHorizontal: 20 * u, borderRadius: 999, backgroundColor: PRINT.chip }}>
          <Text allowFontScaling={false} numberOfLines={1} style={[line(ENTRY_CARD.chip, 0.58), { fontFamily: "Nunito_800ExtraBold", color: PRINT.chipInk }]}>
            {t(`reason_${entry.errorType}`) + " "}
          </Text>
        </View>
        <Text allowFontScaling={false} numberOfLines={1} style={[line(ENTRY_CARD.topic, 0.76), { fontFamily: "Nunito_800ExtraBold", color: lightThemeTokens.main }]}>{title}</Text>
        {entry.note && noteLines > 0 ? <Text allowFontScaling={false} numberOfLines={noteLines}
          style={[line(ENTRY_CARD.note, 0.88), { fontFamily: "Caveat_700Bold", color: PRINT.ink }]}>{entry.note}</Text> : null}
        <Text allowFontScaling={false} numberOfLines={1} style={[line(ENTRY_CARD.foot, 0.74), { marginTop: "auto", fontFamily: "Nunito_700Bold",
          color: entry.communityAnsweredAt ? PRINT.answered : healed ? PRINT.healed : PRINT.soft }]}>
          {entry.communityAnsweredAt ? t("cardAnswered") : healed ? t("cardHealed") : entry.reviewCount > 0 ? t("cardReviews", { count: entry.reviewCount }) : t("cardNew")}
        </Text>
      </> : null}
    </View>
  );
}
