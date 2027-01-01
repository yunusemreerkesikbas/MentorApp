// A red seven-segment desk clock, drawn at any height. Unlit segments stay faintly visible, like the real thing.
const SEGMENTS: Record<string, string> = { "0": "abcdef", "1": "bc", "2": "abged", "3": "abgcd", "4": "fgbc", "5": "afgcd", "6": "afgedc", "7": "abc", "8": "abcdefg", "9": "abcdfg" };
// One digit is 60x100: a top, b/c right, d bottom, e/f left, g middle.
const H = (y: number) => `M10 ${y}l6 -6h28l6 6l-6 6H16z`;
const V = (x: number, y: number) => `M${x} ${y}l6 6v26l-6 6l-6 -6V${y + 6}z`;
const PATHS: Record<string, string> = { a: H(8), g: H(50), d: H(92), f: V(8, 10), b: V(52, 10), e: V(8, 52), c: V(52, 52) };
const LIT = "#FF4A3D";

export function LedDigits({ value, height }: { value: string; height: number }) {
  let x = 0;
  const parts = [...value].map((ch, i) => {
    const at = x;
    x += ch === "." ? 24 : 74;
    if (ch === ".") return <circle key={i} cx={at + 5} cy="92" r="7" fill={LIT} />;
    return (
      <g key={i} transform={`translate(${at} 0)`}>
        {Object.entries(PATHS).map(([name, d]) => (
          <path key={name} d={d} fill={LIT} opacity={SEGMENTS[ch]!.includes(name) ? 1 : 0.09} />
        ))}
      </g>
    );
  });
  const width = x - 14;
  return (
    <svg aria-hidden="true" viewBox={`0 0 ${width} 100`} width={(width / 100) * height} height={height} style={{ display: "block", overflow: "visible", filter: `drop-shadow(0 0 ${height * 0.09}px rgba(255,74,61,0.75))` }}>
      {parts}
    </svg>
  );
}

// `height` is the case without its feet; the label sits over the digits, the unit after them.
export function LedClock({ value, height, label, unit }: { value: string; height: number; label?: string; unit?: string }) {
  const ink = { color: LIT, fontWeight: 1000, lineHeight: 1, textShadow: "0 0 14px rgba(255,74,61,0.7)" } as const;
  return (
    <div style={{ position: "relative", display: "inline-block" }}>
      {["12%", "78%"].map((left) => (
        <div key={left} style={{ position: "absolute", left, bottom: -height * 0.07, width: "10%", height: height * 0.12, borderRadius: height * 0.03, background: "#0B0D16" }} />
      ))}
      <div style={{ position: "relative", height, boxSizing: "border-box", borderRadius: height * 0.17, padding: height * 0.075, background: "linear-gradient(165deg, #4A4F66, #23263A 35%, #14162A)", boxShadow: `inset 0 ${height * 0.012}px 0 rgba(255,255,255,0.35), 0 ${height * 0.05}px ${height * 0.1}px rgba(5,8,25,0.5)` }}>
        <div style={{ height: "100%", boxSizing: "border-box", borderRadius: height * 0.11, padding: `0 ${height * 0.12}px`, background: "linear-gradient(160deg, #22080C, #0C0308)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: height * 0.07 }}>
          {label ? <span style={{ ...ink, fontSize: height * 0.15, letterSpacing: "0.18em", paddingLeft: "0.18em" }}>{label}</span> : null}
          <div style={{ display: "flex", alignItems: "flex-end", gap: height * 0.08 }}>
            <LedDigits value={value} height={height * (label ? 0.47 : 0.56)} />
            {unit ? <span style={{ ...ink, fontSize: height * 0.23, letterSpacing: "-0.01em" }}>{unit}</span> : null}
          </div>
        </div>
      </div>
    </div>
  );
}
