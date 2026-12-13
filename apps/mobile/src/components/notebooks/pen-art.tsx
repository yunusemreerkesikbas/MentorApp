import { useId, type ReactElement } from "react";
import Svg, { Circle, Defs, Line, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import type { InkToolId } from "@mentor/core/notebook-pen";

/** Web `InkPenArt`, line for line: one barrel for the whole family, and a tip that wears the loaded ink. */
const TONE = {
  wood: { dark: "#a9793f", base: "#c9944f", light: "#f0c07a" },
  cream: { dark: "#c9c6bd", base: "#e9e6de", light: "#ffffff" },
  charcoal: { dark: "#1c1e22", base: "#33363c", light: "#53565f" },
} as const;
const GOLD = { dark: "#8a651c", base: "#c99a3a", light: "#f3d885" };

function Barrel({ uid, tone }: { uid: string; tone: keyof typeof TONE }) {
  const { dark, base, light } = TONE[tone];
  return <>
    <Defs><LinearGradient id={uid} x1={5} x2={25} y1={0} y2={0} gradientUnits="userSpaceOnUse">
      <Stop offset="0" stopColor={dark} /><Stop offset="0.42" stopColor={base} /><Stop offset="0.58" stopColor={light} /><Stop offset="1" stopColor={dark} />
    </LinearGradient></Defs>
    <Path d="M5 29a4 4 0 0 1 4-4h12a4 4 0 0 1 4 4V64H5Z" fill={`url(#${uid})`} />
    <Rect x={8.5} y={30} width={2.2} height={30} rx={1.1} fill="#fff" opacity={0.32} />
    <Rect x={5} y={25} width={20} height={3.5} fill={dark} opacity={0.85} />
  </>;
}

type Art = (props: { color: string; uid: string }) => ReactElement;
const PENS: Record<InkToolId, Art> = {
  pencil: ({ color, uid }) => <>
    <Barrel uid={uid} tone="wood" />
    <Path d="M5 25L15 4L12 25Z" fill={TONE.wood.dark} />
    <Path d="M12 25L15 4L18 25Z" fill={TONE.wood.light} />
    <Path d="M18 25L15 4L25 25Z" fill={TONE.wood.base} />
    <Path d="M13 9L15 1L17 9Z" fill={color} />
  </>,
  pen: ({ color, uid }) => <>
    <Barrel uid={uid} tone="cream" />
    <Path d="M5 25L15 6L25 25Z" fill={TONE.cream.base} />
    <Path d="M11 25L15 6L15 25Z" fill={TONE.cream.light} opacity={0.7} />
    <Circle cx={15} cy={7} r={2.3} fill={color} />
  </>,
  fineliner: ({ color, uid }) => <>
    <Barrel uid={uid} tone="charcoal" />
    <Rect x={13.2} y={6} width={3.6} height={19} fill={TONE.charcoal.base} />
    <Rect x={13.2} y={6} width={1.4} height={19} fill={TONE.charcoal.light} opacity={0.6} />
    <Path d="M13.2 6L15 1.5L16.8 6Z" fill={TONE.charcoal.dark} />
    <Rect x={11.5} y={21} width={7} height={4} fill={color} />
  </>,
  marker: ({ color, uid }) => <>
    <Barrel uid={uid} tone="charcoal" />
    <Path d="M7 25L23 25L21 11L9 11Z" fill={TONE.charcoal.base} />
    <Path d="M9 11L21 11L19.5 8L10.5 8Z" fill={color} />
  </>,
  highlighter: ({ color, uid }) => <>
    <Barrel uid={uid} tone="charcoal" />
    <Path d="M6 25L25 25L22 6L9 10Z" fill={color} />
    <Path d="M6 25L25 25L24 21L5 21Z" fill="#fff" opacity={0.18} />
  </>,
  brush: ({ color, uid }) => <>
    <Barrel uid={uid} tone="cream" />
    <Rect x={8} y={18} width={14} height={7} rx={1} fill={`url(#${uid})`} />
    <Rect x={8} y={18} width={14} height={1.4} fill="#e3e7ee" opacity={0.7} />
    <Path d="M8.5 19C9 12 12 6 15 2C18 6 21 12 21.5 19Z" fill={color} />
    <Path d="M15 2C13.5 7 12.5 13 12.5 19L15 19Z" fill="#000" opacity={0.14} />
  </>,
  fountain: ({ color, uid }) => <>
    <Barrel uid={uid} tone="charcoal" />
    <Path d="M5 25L15 6L25 25Z" fill={TONE.charcoal.base} />
    <Path d="M12 15L15 2L18 15L15 21Z" fill={GOLD.base} />
    <Path d="M12 15L15 2L15 21Z" fill={GOLD.light} opacity={0.6} />
    <Line x1={15} y1={7} x2={15} y2={17} stroke={GOLD.dark} strokeWidth={0.6} />
    <Circle cx={15} cy={9.5} r={0.9} fill={GOLD.dark} />
    <Rect x={11.5} y={20.5} width={7} height={4.5} fill={color} />
  </>,
  eraser: () => <>
    <Path d="M6 18a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4V64H6Z" fill="#f0a8a0" />
    <Rect x={6} y={18} width={18} height={2.4} fill="#fff" opacity={0.3} />
    <Rect x={6} y={30} width={18} height={9} fill="#e9edf2" />
    <Rect x={6} y={30} width={18} height={2} fill="#cdd4de" />
    <Rect x={9} y={21} width={1.8} height={34} fill="#fff" opacity={0.25} />
  </>,
};

/** `size` is the pen's height; its box is 30 × 64. */
export function PenArt({ tool, color, size }: { tool: InkToolId; color: string; size: number }) {
  // A gradient's name is the whole screen's on the phone, and ":r1:" is not one it can look up.
  const uid = `pen${useId().replace(/\W/g, "")}`;
  const Pen = PENS[tool];
  return <Svg viewBox="0 0 30 64" height={size} width={(size * 30) / 64}><Pen color={color} uid={uid} /></Svg>;
}
