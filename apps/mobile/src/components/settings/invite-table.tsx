import type { ReactNode } from "react";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { Image } from "expo-image";
import { AddIcon } from "@solar-icons/react-native/linear/add";
import seatArt from "../../../../web/public/img/seans-theme/room-home-seat.webp";
import tableArt from "../../../../web/public/img/seans-theme/room-home-table.webp";
import { puhuSpeakingArt } from "../../lib/art.js";
import { inviteSeats } from "../../lib/economy-sheets.js";
import { useIsPremium } from "../../lib/premium.js";
import { useAuth } from "../../providers/auth-provider.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText, SnugText } from "../ui/index.js";

/** The scene is drawn on a 390dp phone; narrower ones scale it, wider ones centre it. */
const SCENE_W = 390;
const SCENE_H = 212;
const CUSHION = 70;
const FACE = 52;
/** "Sen" first, then the three seats around the table. */
const SEATS = [{ x: 58, y: 150 }, { x: 112, y: 48 }, { x: 278, y: 48 }, { x: 332, y: 150 }] as const;
const TABLE = { left: 79, top: 50, size: 233 };

/** The study table from above: friends sit down as they join, an empty cushion calls the next one. */
export function InviteTable({ joined, onInvite }: { joined: readonly { displayName: string }[]; onInvite: () => void }) {
  const t = useTranslations("earned");
  const { user } = useAuth();
  const premium = useIsPremium();
  const { width } = useWindowDimensions();
  const { mode, palette } = useThemeTokens();
  const k = Math.min(1, width / SCENE_W);
  const dim = mode === "dark" ? 0.75 : 1;
  const wells = [palette.playWellPink, palette.playWellPeri, palette.playWellCoral];
  const face = [styles.face, { width: FACE * k, height: FACE * k, borderRadius: (FACE * k) / 2, borderColor: palette.surface }];
  const initial = (name: string) => (name.trim().charAt(0) || "P").toLocaleUpperCase("tr-TR");

  const place = (index: number, label: string, child: ReactNode) => {
    const { x, y } = SEATS[index]!;
    // A long name may use the room around its seat, up to the sheet's edge.
    const labelWidth = Math.min(160, 2 * Math.min(x, SCENE_W - x)) * k;
    return (
      <View key={index} accessible accessibilityLabel={label}
        style={[styles.seat, { width: labelWidth, left: x * k - labelWidth / 2, top: (y - CUSHION / 2) * k }]}>
        <View style={[styles.cushion, { width: CUSHION * k, height: CUSHION * k }]}>
          <Image source={seatArt} contentFit="contain" accessible={false} style={[StyleSheet.absoluteFill, { opacity: dim }]} />
          {child}
        </View>
        <View style={[styles.label, { backgroundColor: palette.surface }]}>
          <SnugText numberOfLines={1} maxFontSizeMultiplier={1.2} style={styles.labelText}>{label}</SnugText>
        </View>
      </View>
    );
  };

  return (
    <View style={[styles.ground, { backgroundColor: palette.surfaceAlt }]}>
      <View style={{ width: SCENE_W * k, height: SCENE_H * k }}>
        <Image source={tableArt} contentFit="contain" accessible={false}
          style={{ position: "absolute", left: TABLE.left * k, top: TABLE.top * k, width: TABLE.size * k, height: TABLE.size * k, opacity: dim }} />
        {place(0, t("seat_me"), user?.avatarUrl
          ? <Image source={{ uri: user.avatarUrl }} contentFit="cover" accessible={false} style={face} />
          : <View style={[face, { backgroundColor: palette.star }]}><AppText style={[styles.initial, { color: palette.ctaPlayInk }]}>{initial(user?.displayName ?? "")}</AppText></View>)}
        {inviteSeats(joined).map((seat, i) => {
          const index = i + 1;
          if (seat.kind === "friend") {
            return place(index, seat.name, <View style={[face, { backgroundColor: wells[i] }]}><AppText style={styles.initial}>{initial(seat.name)}</AppText></View>);
          }
          if (seat.kind === "puhu") {
            return place(index, t("seat_puhu"), (
              <View style={[face, { backgroundColor: palette.playWellBlue }]}>
                <Image source={puhuSpeakingArt[premium ? "premium" : "free"].rest} contentFit="contain" accessible={false} style={{ width: 46 * k, height: 46 * k }} />
              </View>
            ));
          }
          const { x, y } = SEATS[index]!;
          return (
            <Pressable key={index} accessibilityRole="button" accessibilityLabel={t("seat_empty")} onPress={onInvite}
              style={({ pressed }) => [styles.seat, styles.cushion, {
                width: CUSHION * k, height: CUSHION * k, left: (x - CUSHION / 2) * k, top: (y - CUSHION / 2) * k, opacity: pressed ? 0.7 : 1,
              }]}>
              <Image source={seatArt} contentFit="contain" accessible={false} style={[StyleSheet.absoluteFill, { opacity: dim }]} />
              <View style={[face, styles.empty, { backgroundColor: palette.surface, borderColor: palette.playSelectedInk }]}>
                <AddIcon size={22} color={palette.playSelectedInk} />
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Runs to the sheet's edges, out of the body's 16dp padding.
  ground: { marginHorizontal: -16, marginTop: -16, alignItems: "center", overflow: "hidden" },
  seat: { position: "absolute", alignItems: "center" },
  cushion: { alignItems: "center", justifyContent: "center" },
  face: { borderWidth: 2, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  empty: { borderStyle: "dashed" },
  initial: { fontSize: 19, lineHeight: 24, fontWeight: "900" },
  label: { marginTop: -15, borderRadius: 99, paddingHorizontal: 8, paddingVertical: 2, maxWidth: "100%" },
  labelText: { fontSize: 12, lineHeight: 16, fontWeight: "800" },
});
