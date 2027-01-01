// "Puhu oynuyor" carousels (spec docs/plans/2026-12-24-social-espri-series-design.md): seven cards, exported as JPEG.
import type { ReactNode } from "react";
import { Img, staticFile } from "remotion";
import { ART, type ArtKey } from "../art";
import { C } from "../brand";
import { Frame } from "../components/Frame";
import { LedClock } from "../components/LedClock";
import { Logo } from "../components/Logo";
import { COPY } from "../copy";
import type { PieceProps } from "../pieces";

const T = COPY.KA1!;
type Person = { n: 1 | 2 | 3 | 4 | 5; art: ArtKey; bg: string; ink: string; width: number; left: number; top: number; bubble: { left: number; top: number; rotate: number } };
const PEOPLE: Person[] = [
  { n: 1, art: "dedektif", bg: "#F4C98B", ink: C.navy, width: 860, left: 210, top: 520, bubble: { left: 48, top: 1130, rotate: -3 } },
  { n: 2, art: "koruma", bg: C.yellow, ink: C.navy, width: 900, left: 150, top: 490, bubble: { left: 56, top: 1120, rotate: 3 } },
  { n: 3, art: "navigasyon", bg: C.sky, ink: C.navy, width: 820, left: 240, top: 500, bubble: { left: 48, top: 1010, rotate: -2 } },
  { n: 4, art: "nightShift", bg: C.night, ink: "#FFFFFF", width: 780, left: 270, top: 545, bubble: { left: 48, top: 1130, rotate: 2 } },
  { n: 5, art: "cryingLaughing", bg: "#FF9E8A", ink: C.navy, width: 780, left: 250, top: 540, bubble: { left: 48, top: 1130, rotate: -3 } },
];
const CROWD: { art: ArtKey; left: number; top: number; width: number; rotate: number }[] = [
  { art: "koruma", left: 318, top: 520, width: 470, rotate: 0 },
  { art: "navigasyon", left: -6, top: 620, width: 440, rotate: -5 },
  { art: "nightShift", left: 648, top: 600, width: 440, rotate: 5 },
  { art: "dedektif", left: 36, top: 890, width: 540, rotate: -4 },
  { art: "cryingLaughing", left: 520, top: 880, width: 540, rotate: 6 },
];

const Card = ({ bg, safe, children }: { bg: string; safe: boolean; children: ReactNode }) => (
  <Frame format="feed" background={bg} color={C.navy} safe={safe} style={{ fontWeight: 1000, letterSpacing: "-0.02em" }}>
    {children}
  </Frame>
);

function PersonCard({ p, safe }: { p: Person; safe: boolean }) {
  const name = T[`name${p.n}`]!;
  const twoLines = name.includes("\n");
  const messages = [`${p.n}`, `${p.n}b`].flatMap((k) => (T[`msg${k}`] ? [{ text: T[`msg${k}`]!, time: T[`time${k}`]! }] : []));
  return (
    <Card bg={p.bg} safe={safe}>
      <span aria-hidden="true" style={{ position: "absolute", left: 760, top: 10, fontSize: 420, lineHeight: 1, opacity: 0.14, color: p.ink }}>{p.n}</span>
      <p style={{ position: "absolute", left: 56, top: 64, margin: 0, fontSize: twoLines ? 150 : 168, lineHeight: 0.96, letterSpacing: "-0.04em", color: p.ink, whiteSpace: "pre" }}>{name}</p>
      <p style={{ position: "absolute", left: 60, top: twoLines ? 376 : 262, width: 900, margin: 0, fontSize: 56, fontWeight: 800, lineHeight: 1.18, letterSpacing: "-0.01em", color: p.ink, textWrap: "balance" }}>{T[`line${p.n}`]}</p>
      <Img src={staticFile(ART[p.art])} alt="" style={{ position: "absolute", left: p.left, top: p.top, width: p.width, filter: "drop-shadow(0 18px 22px rgba(10,20,50,0.28))" }} />
      <div style={{ position: "absolute", left: p.bubble.left, top: p.bubble.top, rotate: `${p.bubble.rotate}deg`, display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 16 }}>
        {messages.map((m) => (
          <div key={m.text} style={{ background: "#FFFFFF", borderRadius: "10px 38px 38px 38px", padding: "20px 34px 18px", boxShadow: "0 12px 26px rgba(10,20,50,0.3)" }}>
            <p style={{ margin: 0, fontSize: 54, fontWeight: 900, lineHeight: 1.1, whiteSpace: "nowrap" }}>{m.text}</p>
            <p style={{ margin: "4px 0 0", fontSize: 30, fontWeight: 800, letterSpacing: 0, textAlign: "right", color: C.grey }}>{m.time}</p>
          </div>
        ))}
      </div>
    </Card>
  );
}

// "Her çalışma grubunda bu 5 kişi var": cover, five people, then "which one are you?".
export function KA1({ card = 1, safe }: PieceProps) {
  const person = PEOPLE[card - 2];
  if (person) return <PersonCard p={person} safe={safe} />;
  if (card === 1)
    return (
      <Card bg={C.blue} safe={safe}>
        <p style={{ position: "absolute", left: 56, top: 70, margin: 0, fontSize: 138, lineHeight: 1, letterSpacing: "-0.04em", color: "#FFFFFF", whiteSpace: "pre" }}>
          {T.cover1}
          {"\n"}
          <span style={{ color: C.yellow }}>{T.cover2}</span> {T.cover3}
        </p>
        {CROWD.map((c) => (
          <Img key={c.art} src={staticFile(ART[c.art])} alt="" style={{ position: "absolute", left: c.left, top: c.top, width: c.width, rotate: `${c.rotate}deg`, filter: "drop-shadow(0 14px 18px rgba(8,16,60,0.4))" }} />
        ))}
      </Card>
    );
  return (
    <Card bg={C.yellow} safe={safe}>
      <p style={{ position: "absolute", left: 56, top: 70, margin: 0, fontSize: 150, lineHeight: 1, letterSpacing: "-0.04em", whiteSpace: "pre" }}>{T.lastHead}</p>
      <div style={{ position: "absolute", left: 56, top: 430, display: "flex", flexDirection: "column", gap: 18 }}>
        {PEOPLE.map((p) => (
          <div key={p.n} style={{ display: "flex", alignItems: "center", gap: 26 }}>
            <span style={{ width: 118, height: 118, borderRadius: 34, background: p.bg, border: `5px solid ${C.navy}`, boxSizing: "border-box", overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Img src={staticFile(ART[p.art])} alt="" style={{ width: 112 }} />
            </span>
            <span style={{ fontSize: 64, lineHeight: 1 }}>
              {p.n}. {T[`name${p.n}`]!.replace("\n", " ")}
            </span>
          </div>
        ))}
      </div>
      <p style={{ position: "absolute", left: 56, top: 1160, margin: 0, fontSize: 54, fontWeight: 900, lineHeight: 1.12, whiteSpace: "pre" }}>{T.lastCall}</p>
      <Logo size={56} color={C.navy} style={{ position: "absolute", right: 56, bottom: 64 }} />
    </Card>
  );
}

// ---------- KA2 · Bugün başlamamak için 5 sebep ----------
const N = COPY.KA2!;
const SHADOW = "drop-shadow(0 18px 22px rgba(10,20,50,0.28))";
const Puhu = ({ art, left, top, width, rotate = 0 }: { art: ArtKey; left: number; top: number; width: number; rotate?: number }) => (
  <Img src={staticFile(ART[art])} alt="" style={{ position: "absolute", left, top, width, rotate: `${rotate}deg`, filter: SHADOW }} />
);

// Card 2: everything on the desk stands in line.
const TidyDesk = () => (
  <svg aria-hidden="true" viewBox="0 0 1080 460" width={1080} height={460} style={{ position: "absolute", left: 0, top: 890, overflow: "visible" }}>
    <defs>
      <linearGradient id="ka2-wood" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stopColor="#E9B27A" />
        <stop offset="1" stopColor="#C07C42" />
      </linearGradient>
      <linearGradient id="ka2-round" x1="0" x2="1">
        <stop offset="0" stopColor="#FFFFFF" />
        <stop offset="1" stopColor="#D3DDF0" />
      </linearGradient>
      <linearGradient id="ka2-cover" x1="0" x2="1" y1="0" y2="1">
        <stop offset="0" stopColor="#8471EE" />
        <stop offset="1" stopColor="#5440C4" />
      </linearGradient>
    </defs>
    <path d="M0 176h1080v284H0z" fill="url(#ka2-wood)" />
    <path d="M0 176h1080v6H0z" fill="#F8D3A5" />
    {[
      [195, 202, 150],
      [851, 204, 90],
      [556, 372, 190],
      [806, 366, 40],
    ].map(([cx, cy, rx]) => (
      <ellipse key={cx} cx={cx} cy={cy} rx={rx} ry="15" fill="rgba(90,45,10,0.28)" />
    ))}
    {/* books, spines out */}
    {["#2F55D4", "#FF9E8A", "#FFE082", "#1F7A74"].map((fill, i) => (
      <g key={fill}>
        <rect x="70" y={156 - i * 44} width="250" height="44" rx="7" fill={fill} />
        <rect x="70" y={156 - i * 44} width="250" height="12" rx="6" fill="rgba(255,255,255,0.35)" />
        <rect x="70" y={190 - i * 44} width="250" height="10" rx="5" fill="rgba(15,34,51,0.16)" />
        <rect x="100" y={156 - i * 44} width="10" height="44" fill="rgba(255,255,255,0.55)" />
      </g>
    ))}
    {/* a pencil pot with three equal pencils */}
    {["#FFB020", "#E5484D", "#2F55D4"].map((fill, i) => (
      <g key={fill}>
        <rect x={801 + i * 38} y="20" width="24" height="100" fill={fill} />
        <rect x={809 + i * 38} y="20" width="7" height="100" fill="rgba(255,255,255,0.35)" />
        <path d={`M${801 + i * 38} 20l12-28l12 28z`} fill="#F7D9AE" />
      </g>
    ))}
    <rect x="786" y="80" width="130" height="122" rx="16" fill="url(#ka2-round)" />
    <path d="M851 172c-34-22-30-48-13-48c8 0 12 6 13 10c1-4 5-10 13-10c17 0 21 26-13 48z" fill="#6FA8F0" />
    {/* a closed notebook with the pen exactly parallel */}
    <path d="M420 264h300l24 96H396z" fill="#FFFDF4" />
    <path d="M420 264h300l22 88H398z" fill="url(#ka2-cover)" />
    <path d="M452 264h16l-14 88h-18z" fill="#FFE082" />
    <path d="M770 262h20l24 78h-22z" fill="#2F55D4" />
    <path d="M792 340h22l-4 22z" fill="#F7D9AE" />
    <path d="M770 262h20l5 16h-20z" fill="#E5484D" />
    {[
      [360, 60, 30],
      [990, 40, 38],
      [960, 120, 20],
    ].map(([x, y, r]) => (
      <path key={x} d={`M${x} ${y! - r!}q${r! * 0.16} ${r! * 0.84} ${r} ${r}q${-r! * 0.84} ${r! * 0.16} ${-r!} ${r}q${-r! * 0.16} ${-r! * 0.84} ${-r!} ${-r!}q${r! * 0.84} ${-r! * 0.16} ${r} ${-r!}z`} fill="#FFFFFF" />
    ))}
  </svg>
);

const RAINBOW = ["#E5484D", "#FF7A3D", "#FFB020", "#FFE082", "#A6D854", "#2FA36B", "#28B5B5", "#4F9CF0", "#2F55D4", "#6B57D9", "#B05AD6", "#F277B0"];
// Card 3: twelve pencils, one rainbow, all the same height.
const Pencils = () => (
  <svg aria-hidden="true" viewBox="0 0 1080 330" width={1080} height={330} style={{ position: "absolute", left: 0, top: 1020, overflow: "visible", filter: "drop-shadow(0 -8px 14px rgba(40,20,80,0.22))" }}>
    {RAINBOW.map((fill, i) => {
      const x = 30 + i * 86;
      return (
        <g key={fill}>
          <path d={`M${x} 92 ${x + 37} 0l37 92z`} fill="#F7D9AE" />
          <path d={`M${x + 25} 30 ${x + 37} 0l12 30z`} fill={fill} />
          <path d={`M${x} 92q12-16 24.600 0q12.400-16 24.800 0q12.400-16 24.600 0V340H${x}z`} fill={fill} />
          <path d={`M${x + 24} 88h25v252h-25z`} fill="rgba(255,255,255,0.28)" />
        </g>
      );
    })}
  </svg>
);

// Card 4: one more video, and the next one is already waiting behind it.
const Player = ({ left, top, rotate, background, front }: { left: number; top: number; rotate: number; background: string; front?: boolean }) => (
  <div style={{ position: "absolute", left, top, width: 760, height: 440, rotate: `${rotate}deg`, borderRadius: 36, background, boxShadow: "0 24px 44px rgba(0,0,0,0.45), inset 0 0 0 5px rgba(255,255,255,0.28)" }}>
    {front ? (
      <>
        <svg aria-hidden="true" viewBox="0 0 24 24" width="150" height="150" style={{ position: "absolute", left: 64, top: 110 }}>
          <path d="M7 4.500v15l12.500-7.500z" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="2.500" strokeLinejoin="round" />
        </svg>
        <div style={{ position: "absolute", left: 40, right: 40, bottom: 36, height: 14, borderRadius: 7, background: "rgba(120,40,0,0.35)" }}>
          <div style={{ width: "88%", height: "100%", borderRadius: 7, background: "#FFFFFF" }} />
        </div>
      </>
    ) : null}
  </div>
);

// Card 5: tomorrow's page.
const Calendar = () => (
  <div style={{ position: "absolute", left: 130, top: 940, width: 820, height: 520, borderRadius: 40, background: "#FFFDF8", boxShadow: "0 -6px 30px rgba(90,20,10,0.25)", overflow: "hidden" }}>
    <div style={{ height: 96, background: "#E5484D", display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0 150px" }}>
      {[0, 1].map((i) => (
        <span key={i} style={{ width: 46, height: 46, borderRadius: 23, background: "#8E1F28" }} />
      ))}
    </div>
    <p style={{ margin: "64px 0 0", textAlign: "center", fontSize: 138, lineHeight: 1, letterSpacing: "-0.03em", color: C.navy }}>{N.day}</p>
  </div>
);

const REASONS: { bg: string; ink: string; size: number; scene: ReactNode }[] = [
  {
    bg: C.sky,
    ink: C.navy,
    size: 126,
    scene: (
      <>
        <Puhu art="p2" left={330} top={560} width={790} />
        <div style={{ position: "absolute", left: 56, top: 960, rotate: "-3deg" }}>
          <LedClock value={N.clock!} height={250} />
        </div>
      </>
    ),
  },
  {
    bg: "#BFE6CF",
    ink: C.navy,
    size: 98,
    scene: (
      <>
        <Puhu art="koruma" left={250} top={500} width={640} />
        <TidyDesk />
      </>
    ),
  },
  {
    bg: "#D9CBFA",
    ink: C.navy,
    size: 108,
    scene: (
      <>
        <Puhu art="facepalm" left={250} top={500} width={620} />
        <Pencils />
      </>
    ),
  },
  {
    bg: C.night,
    ink: "#FFFFFF",
    size: 100,
    scene: (
      <>
        <Player left={250} top={560} rotate={7} background="linear-gradient(135deg, #2FA36B, #28B5B5)" />
        <Player left={170} top={650} rotate={2} background="linear-gradient(135deg, #6B57D9, #F277B0)" />
        <Player left={70} top={760} rotate={-4} background="linear-gradient(135deg, #FF7A3D, #FFB020)" front />
        <Puhu art="mindBlown" left={400} top={630} width={650} rotate={4} />
      </>
    ),
  },
  {
    bg: "#FF9E8A",
    ink: C.navy,
    size: 142,
    scene: (
      <>
        <Puhu art="p3" left={65} top={343} width={900} />
        <Calendar />
      </>
    ),
  },
];

// "Bugün başlamamak için 5 sebep": Puhu defends all five, then runs out.
export function KA2({ card = 1, safe }: PieceProps) {
  const reason = REASONS[card - 2];
  const n = card - 1;
  if (reason)
    return (
      <Card bg={reason.bg} safe={safe}>
        {reason.scene}
        <span style={{ position: "absolute", right: 48, top: 48, width: 118, height: 118, borderRadius: 59, background: reason.ink, color: reason.bg, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 78, letterSpacing: 0 }}>{n}</span>
        <p style={{ position: "absolute", left: 56, top: 62, margin: 0, fontSize: reason.size, lineHeight: 1, letterSpacing: "-0.04em", color: reason.ink, whiteSpace: "pre" }}>{N[`line${n}`]}</p>
      </Card>
    );
  if (card === 1)
    return (
      <Card bg={C.yellow} safe={safe}>
        <p style={{ position: "absolute", left: 56, top: 62, margin: 0, fontSize: 142, lineHeight: 0.98, letterSpacing: "-0.045em", whiteSpace: "pre" }}>{N.cover1}</p>
        <Puhu art="hava" left={250} top={545} width={840} />
        <span style={{ position: "absolute", left: 50, top: 1130, rotate: "-4deg", background: C.blue, color: "#FFFFFF", borderRadius: 44, padding: "14px 46px 24px", fontSize: 150, lineHeight: 1, letterSpacing: "-0.045em", boxShadow: "0 16px 28px rgba(10,20,50,0.3)" }}>{N.cover2}</span>
      </Card>
    );
  return (
    <Card bg={C.blue} safe={safe}>
      <p style={{ position: "absolute", left: 56, top: 62, margin: 0, fontSize: 168, lineHeight: 0.96, letterSpacing: "-0.045em", color: "#FFFFFF", whiteSpace: "pre" }}>{N.lastHead}</p>
      <Puhu art="p1" left={200} top={380} width={860} />
      <span style={{ position: "absolute", left: 50, top: 1070, rotate: "-3deg", background: C.yellow, borderRadius: 40, padding: "18px 42px 26px", fontSize: 92, lineHeight: 1.02, letterSpacing: "-0.035em", whiteSpace: "pre", boxShadow: "0 16px 28px rgba(8,16,60,0.4)" }}>{N.lastCall}</span>
      <Logo size={56} color="#FFFFFF" style={{ position: "absolute", right: 56, bottom: 64 }} />
    </Card>
  );
}

// ---------- KA3 · Öğrenci dili sözlüğü ----------
const W = COPY.KA3!;

// Card 2: "I did not study", said from behind everything he finished.
const Stack = () => (
  <svg aria-hidden="true" viewBox="0 0 760 170" width={760} height={170} style={{ position: "absolute", left: 270, top: 860, overflow: "visible" }}>
    {[
      ["#E5484D", 20, 700],
      ["#2F55D4", 0, 740],
      ["#1F7A74", 30, 710],
    ].map(([fill, x, width], i) => (
      <g key={fill}>
        <rect x={x} y={i * 56} width={width} height="56" rx="9" fill={`${fill}`} />
        <rect x={x} y={i * 56} width={width} height="14" rx="7" fill="rgba(255,255,255,0.35)" />
        <rect x={Number(x) + 46} y={i * 56} width="14" height="56" fill="rgba(255,255,255,0.6)" />
        <path d={`M${Number(x) + Number(width) - 96} ${i * 56 + 30}l14 14 28-30`} fill="none" stroke="#FFFFFF" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    ))}
  </svg>
);

// Card 4: a notebook with nothing in it.
const EmptyNotebook = () => (
  <svg aria-hidden="true" viewBox="0 0 470 330" width={470} height={330} style={{ position: "absolute", left: 40, top: 660, rotate: "-7deg", overflow: "visible", filter: SHADOW }}>
    <path d="M12 18h214v294H12zM244 18h214v294H244z" fill="#FFFDF4" stroke="#E3D3AE" strokeWidth="4" />
    {[0, 1, 2, 3, 4, 5].map((i) => (
      <path key={i} d={`M34 ${70 + i * 40}h170M266 ${70 + i * 40}h170`} stroke="#C9DAF5" strokeWidth="4" />
    ))}
    {[0, 1, 2, 3, 4, 5, 6].map((i) => (
      <rect key={i} x="216" y={34 + i * 40} width="38" height="15" rx="7" fill="#5B6B8C" />
    ))}
  </svg>
);

const WORDS: { bg: string; ink: string; size: number; scene: ReactNode }[] = [
  {
    bg: "#F4C98B",
    ink: C.navy,
    size: 128,
    scene: (
      <>
        <Puhu art="p3" left={300} top={388} width={710} />
        <Stack />
      </>
    ),
  },
  { bg: C.night, ink: "#FFFFFF", size: 124, scene: <Puhu art="nightShift" left={430} top={370} width={590} /> },
  {
    bg: "#BFE6CF",
    ink: C.navy,
    size: 142,
    scene: (
      <>
        <Puhu art="dedektif" left={370} top={310} width={690} />
        <EmptyNotebook />
      </>
    ),
  },
  { bg: "#D9CBFA", ink: C.navy, size: 180, scene: <Puhu art="mindBlown" left={340} top={330} width={690} /> },
  {
    bg: C.sky,
    ink: C.navy,
    size: 128,
    scene: (
      <>
        <Puhu art="navigasyon" left={440} top={380} width={590} />
        <div style={{ position: "absolute", left: 48, top: 800, rotate: "-5deg" }}>
          <LedClock value={W.clock!} height={200} />
        </div>
      </>
    ),
  },
];

// The thumb index of a paper dictionary: the word's own first letter, cut into the right-hand edge.
const Tab = ({ letter, top, bg, ink }: { letter: string; top: number; bg: string; ink: string }) => (
  <span style={{ position: "absolute", right: -10, top, width: 118, height: 126, borderRadius: "34px 0 0 34px", background: bg, color: ink, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 82, letterSpacing: 0, boxShadow: "0 8px 18px rgba(10,20,50,0.25)" }}>{letter}</span>
);
const TAB_BG = [C.yellow, "#FF9E8A", "#BFE6CF", "#D9CBFA", C.sky];
const letterOf = (n: number) => W[`word${n}`]!.charAt(1); // after the opening quote mark
const headline = { position: "absolute", left: 56, top: 68, margin: 0, letterSpacing: "-0.045em", whiteSpace: "pre" } as const;

// "Öğrenci dili sözlüğü": what they say on top, what it means underneath.
export function KA3({ card = 1, safe }: PieceProps) {
  const word = WORDS[card - 2];
  const n = card - 1;
  if (word)
    return (
      <Card bg={word.bg} safe={safe}>
        <p style={{ ...headline, fontSize: word.size, lineHeight: 0.98, color: word.ink }}>{W[`word${n}`]}</p>
        <Tab letter={letterOf(n)} top={60} bg={word.ink} ink={word.bg} />
        {word.scene}
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 322, background: "#FFFDF4", boxShadow: "0 -10px 28px rgba(10,20,50,0.22)", display: "flex", alignItems: "center", gap: 40, padding: "0 56px 14px", boxSizing: "border-box" }}>
          <span style={{ flex: "none", width: 120, height: 120, borderRadius: 60, background: C.blue, color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 110, lineHeight: 1, paddingBottom: 12, boxSizing: "border-box" }}>=</span>
          <span style={{ fontSize: W[`mean${n}`]!.split("\n").length > 2 ? 78 : 96, lineHeight: 1.04, letterSpacing: "-0.035em", whiteSpace: "pre" }}>{W[`mean${n}`]}</span>
        </div>
      </Card>
    );
  if (card === 1)
    return (
      <Card bg={C.blue} safe={safe}>
        {TAB_BG.map((bg, i) => (
          <Tab key={bg} letter={letterOf(i + 1)} top={420 + i * 150} bg={bg} ink={C.navy} />
        ))}
        <p style={{ ...headline, fontSize: 158, lineHeight: 0.98, color: "#FFFFFF" }}>
          {W.cover1}
          {"\n"}
          <span style={{ color: C.yellow, fontSize: 220, lineHeight: 1.06 }}>{W.cover2}</span>
        </p>
        <Puhu art="host" left={30} top={370} width={860} />
      </Card>
    );
  return (
    <Card bg={C.yellow} safe={safe}>
      <p style={{ ...headline, fontSize: 150, lineHeight: 0.98 }}>{W.lastHead}</p>
      {/* the entry they fill in */}
      <div aria-hidden="true" style={{ position: "absolute", left: 56, top: 410, width: 640, height: 150, borderRadius: 34, background: "#FFFDF4", boxShadow: "0 10px 24px rgba(90,60,0,0.22)", display: "flex", alignItems: "center", gap: 26, padding: "0 34px", boxSizing: "border-box", fontSize: 96 }}>
        <span style={{ flex: 1, height: 0, borderBottom: `9px dotted ${C.navy}`, translate: "0 26px" }} />
        <span style={{ color: C.blue, fontSize: 110, lineHeight: 1 }}>=</span>
        <span style={{ flex: 1.5, height: 0, borderBottom: `9px dotted ${C.navy}`, translate: "0 26px" }} />
      </div>
      <Puhu art="hava" left={300} top={600} width={740} />
      <Logo size={56} color={C.navy} style={{ position: "absolute", left: 56, bottom: 64 }} />
    </Card>
  );
}
