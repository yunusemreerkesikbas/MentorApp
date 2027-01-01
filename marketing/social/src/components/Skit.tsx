import type { CSSProperties, ReactNode } from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { C } from "../brand";
import { pop, slideUp } from "../motion";

const TYPE: CSSProperties = { fontWeight: 1000, letterSpacing: "-0.02em", color: C.navy };

// The plain white caption box people type in the app itself; on screen from frame 0.
export const Title = ({ children, top = 270, size = 72 }: { children: ReactNode; top?: number; size?: number }) => (
  <div style={{ position: "absolute", left: 0, right: 0, top, display: "flex", justifyContent: "center" }}>
    <span style={{ ...TYPE, background: "#FFFFFF", borderRadius: 26, padding: "18px 38px 22px", fontSize: size, lineHeight: 1.1, whiteSpace: "nowrap" }}>{children}</span>
  </div>
);

// The series' name, sitting on the title box's top edge.
export const Label = ({ children }: { children: string }) => (
  <div style={{ position: "absolute", left: 0, right: 0, top: 252, display: "flex", justifyContent: "center" }}>
    <span style={{ ...TYPE, background: C.navy, color: "#FFFFFF", borderRadius: 22, padding: "10px 28px 13px", fontSize: 42, lineHeight: 1.1, whiteSpace: "nowrap" }}>{children}</span>
  </div>
);

// Somebody calling from another room: a white bubble that shoots in from the frame's edge, its tail pointing off screen.
export function Voice({ at, out, side, top = 472, size = 66, children }: { at: number; out: number; side: "left" | "right"; top?: number; size?: number; children: string }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (frame < at || frame >= out) return null;
  const away = side === "left" ? -1 : 1;
  return (
    <div style={{ position: "absolute", [side]: 66, top, translate: `${away * slideUp(frame, fps, at, 420)}px 0px` }}>
      <span style={{ position: "absolute", [side]: -58, bottom: 14, width: 90, height: 76, background: "#FFFFFF", clipPath: side === "left" ? "polygon(0 100%, 100% 0, 100% 78%)" : "polygon(100% 100%, 0 0, 0 78%)" }} />
      <span style={{ ...TYPE, position: "relative", display: "block", background: "#FFFFFF", borderRadius: 34, padding: "20px 36px 24px", fontSize: size, lineHeight: 1.12, whiteSpace: "pre", boxShadow: "0 10px 24px rgba(0,0,0,0.28)" }}>{children}</span>
    </div>
  );
}

// A speech bubble that pops at `at` and is gone from `out`. `\n` breaks the line; the tail points at the speaker.
export function Bubble({ at, out, left, top, tail, size = 58, children }: { at: number; out: number; left: number; top: number; tail: "right" | "down"; size?: number; children: string }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (frame < at || frame >= out) return null;
  return (
    <div style={{ position: "absolute", left, top, scale: pop(frame, fps, at), transformOrigin: tail === "right" ? "100% 70%" : "72% 100%" }}>
      <span style={{ ...TYPE, display: "block", background: C.yellow, borderRadius: 34, padding: "20px 36px 24px", fontSize: size, lineHeight: 1.12, whiteSpace: "pre", boxShadow: "0 10px 24px rgba(0,0,0,0.28)" }}>{children}</span>
      <span style={{ position: "absolute", width: 34, height: 34, background: C.yellow, rotate: "45deg", ...(tail === "right" ? { right: -12, bottom: 36 } : { left: "72%", bottom: -14 }) }} />
    </div>
  );
}
