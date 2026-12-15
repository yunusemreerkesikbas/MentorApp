import type { ReactNode } from "react";
import { View } from "react-native";
import type { SharedValue } from "react-native-reanimated";
import { CheckCircleIcon } from "@solar-icons/react-native/bold/check-circle";
import type { SaveStatus } from "../../lib/notebook-saver.js";
import { fitPage } from "../../lib/notebooks-view.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { BookSlot } from "./book-scene.js";
import { SnugText } from "./desk-scene.js";
import { TurningLeaf } from "./notebook-pager.js";

const SAVE_COPY = { saved: "saved", saving: "saving", error: "unsaved" } as const;
export const SAVE_INK = { saved: "#2e7d54", saving: "#5d5348", error: "#b42318" } as const;
/** The line under the notebook's name. Only a failure is read aloud by itself. */
export function SaveNote({ status }: { status: SaveStatus }) {
  const t = useTranslations("notebooks");
  return (
    <View accessibilityLiveRegion={status === "error" ? "assertive" : "none"} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
      {status === "saved" ? <CheckCircleIcon size={13} color={SAVE_INK.saved} /> : null}
      <SnugText numberOfLines={1} style={{ fontSize: 12, fontWeight: "700", color: SAVE_INK[status] }}>{t(SAVE_COPY[status])}</SnugText>
    </View>
  );
}

/** The sheet itself turns in; the bars around it stand still. */
export function Leaf({ turn, dir, children }: {
  turn: SharedValue<number>; dir: 1 | -1 | 0; children: (size: { width: number; height: number }) => ReactNode;
}) {
  const { space } = useThemeTokens();
  return (
    <TurningLeaf turn={turn} dir={dir} swipe={false} onTurn={() => undefined}>
      <View style={{ flex: 1, paddingTop: space.md, paddingHorizontal: space.md }}>
        {/* Hung from the top: while a panel comes up the sheet may outgrow the slot for a frame, and must not climb over the bar. */}
        <BookSlot>{size => <View style={{ flex: 1, alignItems: "center" }}>{children(fitPage(size))}</View>}</BookSlot>
      </View>
    </TurningLeaf>
  );
}
