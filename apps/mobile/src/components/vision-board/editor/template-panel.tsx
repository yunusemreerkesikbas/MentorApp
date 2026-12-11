import { Pressable, View } from "react-native";
import { BOARD_TEMPLATE_IDS, TEMPLATE_HEADLINES, templateSlots, type BoardTemplateId } from "@mentor/core/board-templates";
import { VISION_BOARD_CANVAS } from "@mentor/types";
import { AppText } from "../../ui/index.js";
import { useTranslations } from "../../../providers/i18n-provider.js";
import { useThemeTokens } from "../../../providers/theme-provider.js";

const { width: W, height: H } = VISION_BOARD_CANVAS;

/** A 3:2 sketch of the layout: grey photo slots and the headline as a bar. */
function TemplateSketch({ id }: { id: BoardTemplateId }) {
  const { palette, radii } = useThemeTokens();
  const headline = TEMPLATE_HEADLINES[id];
  const pct = (value: number, of: number) => `${(value / of) * 100}%` as const;
  return <View style={{ aspectRatio: W / H, borderRadius: radii.inner - 4, overflow: "hidden", backgroundColor: palette.surfaceAlt }}>
    {templateSlots(id).map((slot, index) => <View key={index} style={{
      position: "absolute", left: pct(slot.x, W), top: pct(slot.y, H), width: pct(slot.width, W), height: pct(slot.height, H),
      borderRadius: 3, backgroundColor: palette.border, transform: [{ rotate: `${slot.rotation}deg` }],
    }} />)}
    <View style={{
      position: "absolute", left: "25%", width: "50%", top: pct(headline.y, H), height: pct(headline.size * 0.9, H),
      borderRadius: 2, backgroundColor: palette.secondary,
    }} />
  </View>;
}

/** Six starting layouts; applying one keeps every photo and the goal line, it only rearranges. */
export function TemplatePanel({ active, onPick }: { active: BoardTemplateId | null; onPick: (id: BoardTemplateId) => void }) {
  const t = useTranslations("visionBoard");
  const { palette, radii, space } = useThemeTokens();
  return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.md }}>
    {BOARD_TEMPLATE_IDS.map(id => {
      const selected = active === id;
      return <Pressable key={id} accessibilityRole="button" accessibilityState={{ selected }} accessibilityLabel={t(`template_${id}`)}
        onPress={() => onPick(id)}
        style={({ pressed }) => ({
          width: "30%", flexGrow: 1, gap: space.xs, padding: space.xs, borderRadius: radii.inner,
          borderWidth: 2, borderColor: selected ? palette.ctaPlayBg : "transparent", opacity: pressed ? 0.75 : 1,
        })}>
        <TemplateSketch id={id} />
        <AppText variant="caption" numberOfLines={1} style={{ textAlign: "center" }}>{t(`template_${id}`)}</AppText>
      </Pressable>;
    })}
  </View>;
}
