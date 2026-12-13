import { useState, type ReactNode } from "react";
import { Pressable, ScrollView, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { CheckCircleIcon } from "@solar-icons/react-native/bold/check-circle";
import { UndoLeftIcon } from "@solar-icons/react-native/linear/undo-left";
import { UndoRightIcon } from "@solar-icons/react-native/linear/undo-right";
import { INK_PALETTE, INK_SIZE_MAX, INK_SIZE_MIN, INK_TOOL_ORDER } from "@mentor/core/notebook-pen";
import { haptics } from "../../lib/haptics.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { SnugText } from "./desk-scene.js";
import { PenArt } from "./pen-art.js";
import type { Pens } from "./use-pens.js";

/** Web `NotebookInkToolbar`: the one dark surface of the notebook, day and night, so a white pen still shows on it. */
const TRAY = { bg: "#0f2233", line: "rgba(255,255,255,0.09)", ink: "#e7e9ee", on: "rgba(85,172,238,0.24)", track: "rgba(255,255,255,0.18)", fill: "#55acee" } as const;
const WHEEL = ["#e0342a", "#f5a623", "#ffd600", "#8bc34a", "#14b8a6", "#2563eb", "#5b3df5", "#ec4899"];
type Strip = "pens" | "nib" | "colors";

function TrayButton({ label, onPress, disabled, on, children }: { label: string; onPress: () => void; disabled?: boolean; on?: boolean; children: ReactNode }) {
  const { touchTargets } = useThemeTokens();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled, expanded: on }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => ({ width: touchTargets.min, height: touchTargets.min, borderRadius: 999, alignItems: "center", justifyContent: "center",
        backgroundColor: on ? TRAY.on : "transparent", opacity: disabled ? 0.35 : pressed ? 0.7 : 1 })}>
      {children}
    </Pressable>
  );
}

const THUMB = 22;
/** A finger's slider for one of the pen's two numbers; a screen reader steps through it. */
function NibSlider({ label, value, min, max, step, percent, onChange }: {
  label: string; value: number; min: number; max: number; step: number; percent?: boolean; onChange: (value: number) => void;
}) {
  const [width, setWidth] = useState(0);
  const at = (value - min) / (max - min);
  const set = (next: number) => {
    const snapped = Math.round(Math.min(max, Math.max(min, next)) / step) * step;
    if (snapped !== value) onChange(Number(snapped.toFixed(2)));
  };
  const drag = (x: number) => set(min + ((x - THUMB / 2) / Math.max(1, width - THUMB)) * (max - min));
  return (
    <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 8 }}>
      <SnugText importantForAccessibility="no" accessibilityElementsHidden numberOfLines={1} style={{ width: 68, fontSize: 12, fontWeight: "700", color: TRAY.ink }}>{label}</SnugText>
      <View accessible accessibilityRole="adjustable" accessibilityLabel={label}
        accessibilityValue={percent ? { text: `%${Math.round(value * 100)}` } : { min, max, now: value }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={({ nativeEvent: { actionName } }) => set(value + ((max - min) / 10) * (actionName === "increment" ? 1 : -1))}
        onLayout={event => setWidth(event.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true} onResponderTerminationRequest={() => false}
        onResponderGrant={event => drag(event.nativeEvent.locationX)} onResponderMove={event => drag(event.nativeEvent.locationX)}
        style={{ flex: 1, height: 32, justifyContent: "center" }}>
        {/* The finger's place is read against the slider, so nothing inside it may take the touch. */}
        <View pointerEvents="none" style={{ height: 4, borderRadius: 2, backgroundColor: TRAY.track }}>
          <View style={{ width: `${at * 100}%`, height: 4, borderRadius: 2, backgroundColor: TRAY.fill }} />
        </View>
        <View pointerEvents="none" style={{ position: "absolute", left: at * Math.max(0, width - THUMB), width: THUMB, height: THUMB, borderRadius: THUMB / 2, backgroundColor: "#fff" }} />
      </View>
    </View>
  );
}

/** Brightness, as the web weighs it: which tick shows on this colour. */
function isLight(hex: string) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  return (0.299 * r! + 0.587 * g! + 0.114 * b!) / 255 > 0.6;
}

/** Stands where the dock and the pager were while a pen is in hand: the same height, so the page does not move. */
export function PenTray({ pens: { pen, setTool, setColor, setNib }, canUndo, canRedo, onUndo, onRedo, onDone }: {
  pens: Pens; canUndo: boolean; canRedo: boolean; onUndo: () => void; onRedo: () => void; onDone: () => void;
}) {
  const t = useTranslations("notebooks");
  const { radii, space } = useThemeTokens();
  const [strip, setStrip] = useState<Strip>("pens");
  const toggle = (next: Strip) => () => setStrip(old => old === next ? "pens" : next);
  const eraser = pen.tool === "eraser";
  const dot = eraser ? 12 : Math.max(8, Math.min(26, pen.size));
  return (
    <View accessibilityLabel={t("pens")} style={{ marginHorizontal: space.md, padding: space.xs, borderRadius: radii.card + 4, backgroundColor: TRAY.bg, borderWidth: 1, borderColor: TRAY.line, boxShadow: "0px 6px 14px rgba(0,0,0,0.28)" }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
        <TrayButton label={t("undo")} disabled={!canUndo} onPress={onUndo}><UndoLeftIcon size={20} color={TRAY.ink} /></TrayButton>
        <TrayButton label={t("redo")} disabled={!canRedo} onPress={onRedo}><UndoRightIcon size={20} color={TRAY.ink} /></TrayButton>
        <View style={{ flex: 1 }} />
        <TrayButton label={t("penNib")} disabled={eraser} on={strip === "nib"} onPress={toggle("nib")}>
          <View style={{ width: dot, height: dot, borderRadius: dot / 2, backgroundColor: pen.color, opacity: pen.opacity, borderWidth: 1.5, borderColor: "rgba(255,255,255,0.7)" }} />
        </TrayButton>
        <TrayButton label={t("penColors")} disabled={eraser} on={strip === "colors"} onPress={toggle("colors")}>
          <Svg width={24} height={24} viewBox="-12 -12 24 24">
            {WHEEL.map((fill, i) => <Path key={fill} fill={fill} transform={`rotate(${i * 45})`} d="M0 0V-12A12 12 0 0 1 8.6 -8.4Z" />)}
          </Svg>
        </TrayButton>
        <Pressable accessibilityRole="button" accessibilityLabel={t("penDone")} onPress={onDone} hitSlop={8}
          style={({ pressed }) => ({ minHeight: 36, marginHorizontal: space.xs, paddingHorizontal: space.md, justifyContent: "center", borderRadius: 999, backgroundColor: "#fff", opacity: pressed ? 0.8 : 1 })}>
          <SnugText style={{ fontSize: 14, fontWeight: "800", color: TRAY.bg }}>{t("penDone")}</SnugText>
        </Pressable>
      </View>
      <View style={{ height: 64 }}>
        {strip === "pens" ? <View style={{ flex: 1, flexDirection: "row" }}>
          {INK_TOOL_ORDER.map(id => {
            const on = id === pen.tool;
            return (
              <Pressable key={id} accessibilityRole="button" accessibilityLabel={t(`pen_${id}`)} accessibilityState={{ selected: on }}
                onPress={() => { haptics.selection(); setTool(id); }}
                style={{ flex: 1, alignItems: "center", justifyContent: "center", borderRadius: radii.inner, backgroundColor: on ? TRAY.on : "transparent" }}>
                <View style={{ opacity: on ? 1 : 0.72, transform: [{ scaleY: on ? 1.12 : 1 }] }}><PenArt tool={id} color={pen.color} size={50} /></View>
              </Pressable>
            );
          })}
        </View> : strip === "nib" ? <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: space.sm, paddingHorizontal: space.sm }}>
          <View style={{ flex: 1 }}>
            <NibSlider label={t("penSize")} value={pen.size} min={INK_SIZE_MIN} max={INK_SIZE_MAX} step={1} onChange={size => setNib({ size })} />
            <NibSlider label={t("penOpacity")} value={pen.opacity} min={0.1} max={1} step={0.05} percent onChange={opacity => setNib({ opacity })} />
          </View>
        </View> : <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ alignItems: "center" }}>
          {INK_PALETTE.map(color => {
            const on = color === pen.color;
            return (
              <Pressable key={color} accessibilityRole="button" accessibilityLabel={t(`ink_${color.slice(1) as "111111"}`)} accessibilityState={{ selected: on }}
                onPress={() => { haptics.selection(); setColor(color); setStrip("pens"); }}
                style={{ width: 44, height: 56, alignItems: "center", justifyContent: "center" }}>
                <View style={{ width: 30, height: 30, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: color,
                  borderWidth: on ? 2 : 1, borderColor: on ? "#fff" : TRAY.track }}>
                  {on ? <CheckCircleIcon size={16} color={isLight(color) ? "#111318" : "#fff"} /> : null}
                </View>
              </Pressable>
            );
          })}
        </ScrollView>}
      </View>
    </View>
  );
}
