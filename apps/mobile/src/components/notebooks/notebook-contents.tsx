import { FlatList, Pressable, Text, View, type TextStyle } from "react-native";
import Svg, { Line } from "react-native-svg";
import type { NotebookContentsPageDto } from "@mentor/types";
import { contentsRow } from "../../lib/notebooks-view.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { DeskChip, useDeskRoom } from "./desk-scene.js";
import { NotebookPaper, SHEET } from "./notebook-paper.js";

const HAND = "Caveat_700Bold";

/**
 * Web `NotebookContentsPage`: İçindekiler written on the notebook's first sheet, one ruled line per
 * written page. It is part of the drawing, so it keeps its size when the system text grows; a line
 * still answers to a 44 dp touch. `pages` is undefined while they are on their way.
 */
export function NotebookContents({ width, height, pages, failed, onOpen, onRetry }: {
  width: number; height: number; pages: NotebookContentsPageDto[] | undefined; failed: boolean;
  onOpen: (pageIndex: number) => void; onRetry: () => void;
}) {
  const t = useTranslations("notebooks");
  const { touchTargets } = useThemeTokens();
  const room = useDeskRoom();
  const u = width / 100;
  const rowHeight = Math.max(touchTargets.min, 8.7 * u);
  // Android measures Caveat narrower than it draws it and cuts the last letter's tail: a closing
  // no-break space gives it the room, taken back from the gap.
  const line: TextStyle = { fontFamily: HAND, fontSize: 5.4 * u, color: SHEET.ink, marginRight: -1.2 * u };
  const message = (text: string) =>
    <Text allowFontScaling={false} style={{ marginTop: 1.5 * u, fontFamily: HAND, fontSize: 6.2 * u, lineHeight: 7.6 * u, color: SHEET.soft }}>{text}</Text>;
  return (
    <NotebookPaper width={width} height={height}>
      <View style={{ position: "absolute", top: 0, bottom: 0, left: 12 * u, width: 1, backgroundColor: SHEET.margin }} />
      <View style={{ flex: 1, paddingTop: 12 * u, paddingLeft: 16 * u, paddingRight: 7.4 * u }}>
        <Text allowFontScaling={false} accessibilityRole="header" style={{ fontFamily: "Fraunces_Notebook", fontSize: 7.7 * u, color: SHEET.heading }}>{t("contents")}</Text>
        <View style={{ height: 1.5, marginTop: 2 * u, marginBottom: 2 * u, backgroundColor: "rgba(31,36,51,0.18)" }} />
        {failed ? (
          <View accessibilityRole="alert" style={{ gap: 5 * u }}>
            {message(t("contentsError"))}
            <View style={{ flexDirection: "row" }}><DeskChip room={room} label={t("retry")} onPress={onRetry} /></View>
          </View>
        ) : !pages ? (
          <View accessible accessibilityLabel={t("loading")} accessibilityState={{ busy: true }}>
            {[72, 54, 64, 46].map(share => (
              <View key={share} style={{ height: rowHeight, justifyContent: "center", borderBottomWidth: 1, borderBottomColor: SHEET.rule }}>
                <View style={{ width: `${share}%`, height: 2.6 * u, borderRadius: 999, backgroundColor: "rgba(38,48,74,0.1)" }} />
              </View>
            ))}
          </View>
        ) : !pages.length ? message(t("contentsEmpty")) : (
          <FlatList data={pages} keyExtractor={page => String(page.pageIndex)} style={{ marginLeft: -1.2 * u, marginRight: -7.4 * u }}
            // Runs to the sheet's edges: its scroll mark stays off the numbers and the last line slides under the foot of the page.
            contentContainerStyle={{ paddingRight: 6.2 * u, paddingBottom: 7.4 * u }}
            getItemLayout={(_, index) => ({ length: rowHeight, offset: rowHeight * index, index })}
            renderItem={({ item }) => {
              const row = contentsRow(item, t);
              const due = row.due > 0 ? t("contentsDue", { count: row.due }) : null;
              return (
                <Pressable accessibilityRole="button" onPress={() => onOpen(item.pageIndex)}
                  accessibilityLabel={[t("contentsLine", { title: row.title, n: row.number }), due].filter(Boolean).join(", ")}
                  style={({ pressed }) => ({ height: rowHeight, flexDirection: "row", alignItems: "center", gap: 1.9 * u, paddingHorizontal: 1.2 * u,
                    borderBottomWidth: 1, borderBottomColor: SHEET.rule, backgroundColor: pressed ? "rgba(85,172,238,0.12)" : "transparent" })}>
                  <View style={{ width: 2.3 * u, height: 2.3 * u, borderRadius: 999, backgroundColor: row.dot }} />
                  <Text allowFontScaling={false} numberOfLines={1} style={[line, { flexShrink: 1 }]}>{row.title + "\u00a0"}</Text>
                  {due ? (
                    <View style={{ paddingHorizontal: 1.8 * u, paddingVertical: 0.5 * u, borderRadius: 999, backgroundColor: "rgba(85,172,238,0.18)" }}>
                      <Text allowFontScaling={false} style={{ fontFamily: "Nunito_800ExtraBold", fontSize: Math.max(11, 2.9 * u), color: "#1d5f93" }}>{due}</Text>
                    </View>
                  ) : null}
                  {/* A dotted border on one side draws nothing on Android, so the leader is a line as long as the sheet, cut to its place. */}
                  <View style={{ flex: 1, minWidth: 3.8 * u, height: 2, marginTop: 3 * u, overflow: "hidden" }}>
                    <Svg width={width} height={2}><Line x1={1} y1={1} x2={width} y2={1} stroke={SHEET.ink} strokeOpacity={0.3} strokeWidth={2} strokeDasharray="2 2" /></Svg>
                  </View>
                  <Text allowFontScaling={false} style={line}>{row.number + "\u00a0"}</Text>
                </Pressable>
              );
            }} />
        )}
      </View>
    </NotebookPaper>
  );
}
