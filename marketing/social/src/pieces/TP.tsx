// "Puhu oynuyor" reactions (spec docs/plans/2026-12-24-social-espri-series-design.md): Puhu does it, the viewer recognises it.
import { Audio } from "@remotion/media";
import { Easing, Img, interpolate, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ART, SOUND, type ArtKey } from "../art";
import { C } from "../brand";
import { Cues } from "../components/Cues";
import { Frame } from "../components/Frame";
import { LedClock } from "../components/LedClock";
import { Bubble, Title } from "../components/Skit";
import { COPY } from "../copy";
import { caveat } from "../fonts";
import { pop, shake, slam } from "../motion";
import type { PieceProps } from "../pieces";
import { SKIT_CUES, TP1 as AT, TP2 as DAY, TP3 as BREAK, TP4 as RESULT, TP5 as CLASS, TP6 as BAG, TP6_EYES, tp3Minutes, tp3Tick } from "../skits";

export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
export const full = { position: "absolute", inset: 0 } as const;
const TABLE = 1485; // where feet and things stand on the room art's table

export const Study = () => <Img src={staticFile(ART.roomStudy)} alt="" style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920 }} />;
// Lamp off: the room turns blue first, then dark; multiplying alone made the orange walls muddy.
export const Night = () => (
  <>
    <div style={{ ...full, background: "#3F62C4", opacity: 0.55, mixBlendMode: "color" }} />
    <div style={{ ...full, background: "linear-gradient(#46549C, #4B4E8C)", mixBlendMode: "multiply" }} />
  </>
);
const Shadow = ({ left, width }: { left: number; width: number }) => (
  <div style={{ position: "absolute", left, top: TABLE - 45, width, height: 84, background: "radial-gradient(closest-side, rgba(70,24,0,0.5), rgba(70,24,0,0))" }} />
);

// ---------- TP1 · Annem kapıyı açınca ben ----------
const T = COPY.TP1!;
const PUHU = { left: 170, top: 850, size: 700 } as const; // drawn from 1024 px art; feet on the table at y 1485
// The door stands on the right-hand wall, over the shelf, behind the armchair and the book pile of the room art.
const DOOR = { left: 764, top: 540, bottom: 1295, frame: 30 } as const;
const BEHIND_FURNITURE = "polygon(764px 540px, 1080px 540px, 1080px 1268px, 1042px 1261px, 902px 1236px, 880px 1238px, 834px 1255px, 826px 1290px, 816px 1290px, 816px 1246px, 800px 1234px, 776px 1230px, 789px 1160px, 789px 1110px, 764px 1052px)";

function Mother() {
  const ink = "#3A2233";
  return (
    <svg aria-hidden="true" viewBox="0 0 230 760" width={230} height={760} style={{ display: "block", overflow: "visible" }}>
      <circle cx="132" cy="40" r="30" fill={ink} />
      <ellipse cx="128" cy="104" rx="50" ry="56" fill={ink} />
      <path d="M112 150h34v30h-34z" fill={ink} />
      <path d="M128 168c52 0 84 26 88 80l14 512H36l28-512c4-54 22-80 64-80z" fill={ink} />
      <path d="M84 214c-34 40-52 82-58 128l74 8 24-60z" fill={ink} />
      <path d="M-18 330q74 48 148 0z" fill="#FFFFFF" />
      <circle cx="20" cy="310" r="23" fill="#FF9A3D" />
      <circle cx="58" cy="300" r="26" fill="#E5484D" />
      <circle cx="96" cy="311" r="22" fill="#8CC152" />
    </svg>
  );
}

// An open book seen from the front, so its front cover is on our right. Turned by 180° it lands on our left, title upside
// down, which is exactly how a book held the wrong way up looks.
function Book() {
  return (
    <svg aria-hidden="true" viewBox="0 0 470 310" width={470} height={310} style={{ display: "block", overflow: "visible" }}>
      <defs>
        <linearGradient id="tp1-cover" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#3FA79B" />
          <stop offset="1" stopColor="#1F7A74" />
        </linearGradient>
        <linearGradient id="tp1-spine" x1="0" x2="1">
          <stop offset="0" stopColor="#1A635F" />
          <stop offset="0.5" stopColor="#3A9A90" />
          <stop offset="1" stopColor="#1A635F" />
        </linearGradient>
      </defs>
      <path d="M22 18 226 2v306L22 292zM448 18 244 2v306l204-16z" fill="#FFF6E0" stroke="#E3D3AE" strokeWidth="3" />
      <path d="M10 32q0-10 10-11L224 10v290L20 289q-10-1-10-11zM460 32q0-10-10-11L246 10v290l204-11q10-1 10-11z" fill="url(#tp1-cover)" />
      <rect x="219" y="8" width="32" height="294" rx="9" fill="url(#tp1-spine)" />
      <path d="M276 214 432 206v14l-156 9zM276 240l156-10v8l-156 10z" fill="#FFE082" />
      <text x="354" y="158" textAnchor="middle" fontSize="76" fontWeight="1000" letterSpacing="-2" fill="#FFF3D6">
        {T.book}
      </text>
    </svg>
  );
}

const Phone = () => (
  <div style={{ width: 170, height: 300, borderRadius: 32, background: "#0A0F1E", padding: 11, boxSizing: "border-box", boxShadow: "0 0 80px 14px rgba(120,190,255,0.5), 0 18px 30px rgba(60,20,0,0.35)" }}>
    <div style={{ width: "100%", height: "100%", borderRadius: 22, background: "linear-gradient(160deg, #FF7AA8, #FFB84D 55%, #6CC4FF)", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <svg aria-hidden="true" viewBox="0 0 24 24" width="84" height="84">
        <path d="M7 4.5v15l12.5-7.5z" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="2" strokeLinejoin="round" />
      </svg>
    </div>
  </div>
);

const pose = (frame: number): ArtKey => {
  if (frame < AT.fruit + 8) return "motionLookDown";
  if (frame < AT.fruit + 24) return "motionGazeRight"; // a quick, innocent glance at the door
  if (frame < AT.wrong + 8) return "motionLookDown";
  if ((frame >= AT.wrong + 24 && frame < AT.wrong + 28) || (frame >= AT.wrong + 32 && frame < AT.wrong + 36)) return "motionBlink";
  if (frame < AT.flip + 14) return "motionGazeRight"; // caught
  return "motionLookDown";
};

// Laughing at the phone; the handle turns, everything stops; the phone flies, the book is up. It is upside down.
export function TP1({ safe }: PieceProps) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const laughing = frame < AT.snap;
  const t = Math.min(frame, AT.handle); // he freezes the moment the handle turns
  const laugh = Math.sin(t * 0.55);
  const open = interpolate(frame, [AT.door, AT.door + 10], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const zoom = interpolate(frame, [AT.wrong + 2, AT.wrong + 9, AT.flip + 18, AT.flip + 28], [1, 1.2, 1.2, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const land = pop(frame, fps, AT.snap);
  const flown = frame - AT.snap;
  const up = pop(frame, fps, AT.snap + 3); // the book
  const breath = 1 + Math.sin(frame / 9) * 0.006;
  const nod = frame >= AT.flip + 20 ? Math.max(0, Math.sin((frame - AT.flip - 20) / 3)) * 7 : 0; // "yes, very interesting"
  return (
    <Frame format="reel" background="#F0B086" safe={safe}>
      <div style={{ ...full, scale: zoom, transformOrigin: "900px 1230px" }}>
        <Study />

        <div style={{ ...full, clipPath: BEHIND_FURNITURE }}>
          <div style={{ position: "absolute", left: DOOR.left, top: DOOR.top, right: 0, height: DOOR.bottom - DOOR.top, background: "linear-gradient(90deg, #A85D2C, #7E3F1B 70%)", borderRadius: "14px 0 0 0", boxShadow: "inset 5px 5px 0 rgba(255,214,160,0.35)" }} />
          <div style={{ position: "absolute", left: DOOR.left + DOOR.frame, top: DOOR.top + DOOR.frame, right: 0, height: DOOR.bottom - DOOR.top - DOOR.frame, overflow: "hidden", background: "linear-gradient(#FFF3CF, #FFD98F)" }}>
            <div style={{ position: "absolute", left: 46, top: 74, opacity: open, translate: `${(1 - open) * 60}px 0px` }}>
              <Mother />
            </div>
            {/* the leaf, hinged on the right */}
            <div style={{ ...full, transformOrigin: "100% 50%", scale: `${1 - open} 1`, background: "linear-gradient(90deg, #C47A3E, #A9602C)", boxShadow: "inset 0 0 0 3px rgba(90,40,10,0.35)" }}>
              {[
                [34, 44, 250],
                [34, 330, 300],
              ].map(([left, top, height]) => (
                <div key={top} style={{ position: "absolute", left, top, right: -20, height, borderRadius: 8, background: "linear-gradient(135deg, #B06A33, #C98446)", boxShadow: "inset 4px 4px 6px rgba(90,40,10,0.45), inset -3px -3px 5px rgba(255,214,160,0.35)" }} />
              ))}
              <div style={{ position: "absolute", left: 8, top: 296, width: 22, height: 76, borderRadius: 11, background: "linear-gradient(90deg, #E8B64C, #B9852A)" }} />
              <div style={{ position: "absolute", left: 10, top: 318, width: 96, height: 22, borderRadius: 11, background: "linear-gradient(#FFE08A, #C99431)", boxShadow: "0 6px 8px rgba(70,30,0,0.35)", transformOrigin: "10px 50%", rotate: `${interpolate(frame, [AT.handle, AT.handle + 4], [0, 36], clamp)}deg` }} />
            </div>
          </div>
        </div>
        {/* light from the hallway */}
        <div style={{ ...full, opacity: open * 0.55, filter: "blur(16px)", mixBlendMode: "screen" }}>
          <div style={{ ...full, background: "linear-gradient(270deg, #FFEDB8, rgba(255,237,184,0) 80%)", clipPath: "polygon(780px 590px, 780px 1290px, 0px 1700px, 0px 440px)" }} />
        </div>

        <Shadow left={PUHU.left + 70} width={PUHU.size - 140} />
        {laughing ? (
          <>
            <Img src={staticFile(ART.cryingLaughing)} alt="" style={{ position: "absolute", left: 130, top: 742 - Math.abs(laugh) * 30, width: 720, rotate: `${Math.sin(t * 0.55) * 5}deg`, transformOrigin: "50% 80%" }} />
            <div style={{ position: "absolute", left: 690, top: 1180, rotate: "9deg" }}>
              <Phone />
            </div>
          </>
        ) : (
          <>
            <div style={{ position: "absolute", left: PUHU.left, top: PUHU.top, width: PUHU.size, height: PUHU.size, transformOrigin: "50% 91%", scale: `${1.12 - 0.12 * land} ${(0.8 + 0.2 * land) * breath}` }}>
              <Img src={staticFile(ART[pose(frame)])} alt={T.altPuhu} style={{ width: PUHU.size, height: PUHU.size }} />
              <div style={{ position: "absolute", left: 115, top: 372 + (1 - up) * 110 + nod, scale: 0.55 + 0.45 * up, opacity: flown < 3 ? 0 : 1, rotate: `${180 * (1 - pop(frame, fps, AT.flip))}deg`, filter: "drop-shadow(0 12px 14px rgba(70,24,0,0.35))" }}>
                <Book />
              </div>
            </div>
            {flown < 12 ? (
              <div style={{ position: "absolute", left: 690 - flown * 84, top: 1180 - flown * 66, rotate: `${9 - flown * 52}deg` }}>
                <Phone />
              </div>
            ) : null}
          </>
        )}
      </div>

      <Title>{T.title}</Title>
      <Bubble at={AT.fruit} out={AT.wrong} left={214} top={560} tail="right">
        {T.fruit!}
      </Bubble>
      <Bubble at={AT.wrong} out={AT.end} left={330} top={560} tail="right">
        {T.wrong!}
      </Bubble>

      <Audio name="Oda" src={staticFile(SOUND.homeAmbience)} volume={1} />
      {/* The phone's video: loud, then dead silent on the door handle. */}
      <Sequence name="Telefon" durationInFrames={AT.handle} layout="none">
        <Audio src={staticFile(SOUND.d2MusicBalkan)} volume={0.6} />
      </Sequence>
      <Cues cues={SKIT_CUES.TP1!} />
    </Frame>
  );
}

// ---------- TP2 · 1 Ocak'ta ben ----------
const Y = COPY.TP2!;
const ITEMS = [
  [0, Y.item1!],
  [DAY.item2, Y.item2!],
  [DAY.item3, Y.item3!],
  [DAY.item4, Y.item4!],
] as const;
const PAPER = { background: "linear-gradient(100deg, #FFFDF4, #FFF3D2)", color: C.navy, fontFamily: caveat, fontWeight: 700, lineHeight: 1, whiteSpace: "nowrap" } as const;
const ROW = 118;

// The list, `rows` of it on show. Under the four real lines the resolutions go on, too small to matter.
function List({ rows, frame = Infinity }: { rows: number; frame?: number }) {
  return (
    <div style={{ ...PAPER, position: "relative", width: 420, height: rows * ROW, overflow: "hidden", fontSize: 70 }}>
      {ITEMS.map(([at, text], i) => (
        <div key={text} style={{ position: "absolute", left: 26, top: 26 + i * ROW, display: "flex", alignItems: "center", gap: 18, opacity: frame >= at ? 1 : 0 }}>
          <span style={{ width: 40, height: 40, boxSizing: "border-box", border: `5px solid ${C.navy}`, borderRadius: 9 }} />
          {text}
        </div>
      ))}
      {Array.from({ length: 12 }, (_, i) => (
        <div key={i} style={{ position: "absolute", left: 30, top: 42 + (ITEMS.length + i * 0.72) * ROW, display: "flex", alignItems: "center", gap: 22 }}>
          <span style={{ width: 32, height: 32, boxSizing: "border-box", border: "4px solid rgba(15,34,51,0.55)", borderRadius: 7 }} />
          <svg aria-hidden="true" width="250" height="30" viewBox="0 0 250 30">
            <path d={`M2 18q8 -16 16 0t16 0t16 -4t16 4t16 0${i % 3 ? "t16 0t16 -5t16 5" : ""}${i % 2 ? "t16 0t16 0t16 -4t16 4" : ""}`} fill="none" stroke="rgba(15,34,51,0.55)" strokeWidth="6" strokeLinecap="round" />
          </svg>
        </div>
      ))}
    </div>
  );
}

// 1 January: a list with no end. 2 January: the list is a picture on the wall. 3 January: one line, and it is done.
export function TP2({ safe }: PieceProps) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const day = frame < DAY.jan2 ? 1 : frame < DAY.jan3 ? 2 : 3;
  const since = frame - [0, 0, DAY.jan2, DAY.jan3][day]!;
  const breath = 1 + Math.sin(frame / 9) * 0.006;
  const land = pop(frame, fps, day === 2 ? DAY.jan2 : DAY.jan3);
  const rows = interpolate(frame, [4, DAY.item4 + 26], [2.2, 13], { ...clamp, easing: Easing.inOut(Easing.quad) });
  // Captain Puhu bounces on every new line.
  const beat = ITEMS.reduce((y, [at]) => y + (frame >= at && frame < at + 10 ? Math.sin(((frame - at) / 10) * Math.PI) * 26 : 0), 0);
  const jumps = frame >= DAY.done ? Math.abs(Math.sin(((frame - DAY.done) / 13) * Math.PI)) * 120 * Math.max(0, 1 - (frame - DAY.done) / 60) : 0;
  const ticked = interpolate(frame, [DAY.tick - 4, DAY.tick + 2], [0, 1], clamp);
  return (
    <Frame format="reel" background="#F0B086" safe={safe}>
      <Study />
      {day === 2 ? <Night /> : null}

      {day === 1 ? (
        <>
          <Shadow left={485} width={425} />
          <Img src={staticFile(ART.navigasyon)} alt={Y.altPuhu} style={{ position: "absolute", left: 436, top: TABLE - 680 - beat, width: 590, transformOrigin: "50% 100%", scale: `1 ${breath}`, rotate: `${shake(frame, DAY.item4) * 0.4}deg` }} />
          <div style={{ position: "absolute", left: 30, top: 430, filter: "drop-shadow(0 14px 18px rgba(70,24,0,0.35))" }}>
            <List rows={rows} frame={frame} />
            {/* the part still rolled up */}
            <div style={{ position: "absolute", left: -8, top: rows * ROW - 26, width: 436, height: 52, borderRadius: 26, background: "linear-gradient(#FFFDF4, #EAD9AC 60%, #C9B27C)" }} />
          </div>
        </>
      ) : null}

      {day === 2 ? (
        <>
          {/* picture light on the wall */}
          <div style={{ position: "absolute", left: -170, top: 330, width: 830, height: 800, background: "radial-gradient(closest-side, rgba(255,214,130,0.6), rgba(255,214,130,0))" }} />
          <div style={{ position: "absolute", left: 40, top: 440, scale: slam(frame, fps, DAY.jan2), rotate: `${-2 + shake(frame, DAY.jan2) * 0.5}deg`, padding: 30, borderRadius: 14, background: "linear-gradient(135deg, #FFE59A, #C98F22 45%, #F6CE62 60%, #A87112)", boxShadow: "0 24px 34px rgba(10,12,40,0.55), inset 0 0 0 5px rgba(110,66,0,0.45)" }}>
            <div style={{ padding: 22, background: "#FFF9EA", boxShadow: "inset 0 0 14px rgba(60,40,0,0.5)" }}>
              <div style={{ width: 315, height: 366, overflow: "hidden" }}>
                <div style={{ scale: 0.75, transformOrigin: "0 0" }}>
                  <List rows={4.2} />
                </div>
              </div>
            </div>
          </div>
          <Shadow left={450} width={500} />
          <Img src={staticFile(ART.nightShift)} alt={Y.altPuhu} style={{ position: "absolute", left: 400, top: TABLE - 640, width: 610, transformOrigin: "50% 96%", scale: `${1.08 - 0.08 * land} ${(0.86 + 0.14 * land) * breath}`, rotate: `${Math.sin(since / 14) * 1.6}deg`, filter: "brightness(0.93)" }} />
        </>
      ) : null}

      {day === 3 ? (
        <>
          <div style={{ position: "absolute", left: 50, top: 470, scale: slam(frame, fps, DAY.jan3), rotate: "-4deg", filter: "drop-shadow(0 14px 16px rgba(70,24,0,0.35))" }}>
            <div style={{ ...PAPER, width: 480, height: 210, borderRadius: 8, fontSize: 92, display: "flex", alignItems: "center", gap: 24, padding: "0 30px", boxSizing: "border-box" }}>
              <span style={{ position: "relative", width: 60, height: 60, flex: "none", boxSizing: "border-box", border: `6px solid ${C.navy}`, borderRadius: 12 }}>
                <svg aria-hidden="true" viewBox="0 0 100 100" width="104" height="104" style={{ position: "absolute", left: -12, top: -44, overflow: "visible" }}>
                  <path d="M14 58 40 84 92 14" fill="none" stroke="#1FA463" strokeWidth="17" strokeLinecap="round" strokeLinejoin="round" pathLength="1" strokeDasharray="1.2" strokeDashoffset={1.2 * (1 - ticked)} opacity={ticked > 0 ? 1 : 0} />
                </svg>
              </span>
              {Y.left}
            </div>
            <div style={{ position: "absolute", left: 170, top: -26, width: 140, height: 50, background: "rgba(156,203,245,0.85)", rotate: "3deg" }} />
          </div>
          <Shadow left={400 + jumps * 0.5} width={520 - jumps} />
          <Img src={staticFile(ART[jumps > 6 ? "wave" : frame < DAY.tick ? "motionGazeLeft" : "motionRest"])} alt={Y.altPuhu} style={{ position: "absolute", left: 320, top: 860 - jumps, width: 680, height: 680, transformOrigin: "50% 91%", scale: `1 ${(0.86 + 0.14 * land) * breath}`, rotate: `${jumps > 6 ? Math.sin((frame - DAY.done) / 3) * 5 : 0}deg` }} />
        </>
      ) : null}

      <Title>{day === 1 ? Y.title1 : day === 2 ? Y.title2 : Y.title3}</Title>
      <Bubble at={DAY.say} out={DAY.jan3} left={476} top={560} tail="down">
        {Y.line!}
      </Bubble>
      <Bubble at={DAY.done} out={DAY.end} left={590} top={640} tail="down" size={72}>
        {Y.done!}
      </Bubble>

      <Audio name="Oda" src={staticFile(SOUND.homeAmbience)} volume={1} />
      {/* A brass band for the plan, nothing for the day after, quiet music for the day it works. */}
      <Sequence name="Bando" durationInFrames={DAY.jan2} layout="none">
        <Audio src={staticFile(SOUND.d2MusicBalkan)} volume={0.5} />
      </Sequence>
      <Sequence name="Müzik" from={DAY.jan3} layout="none">
        <Audio src={staticFile(SOUND.homeMusic)} trimBefore={8 * fps} volume={0.4} />
      </Sequence>
      <Cues cues={SKIT_CUES.TP2!} />
    </Frame>
  );
}

// ---------- TP3 · Molam 5 dakikaydı ----------
const M = COPY.TP3!;

// Eyes shut; `peek` 0 → 1 opens the one on our left, towards whatever he must not look at. The poses share one box, so
// the open eye is simply cut out of the other pose.
export function ShutPuhu({ size, peek, alt }: { size: number; peek: number; alt: string }) {
  const lens = { position: "absolute", inset: 0, width: size, height: size } as const;
  return (
    <div style={{ position: "relative", width: size, height: size }}>
      <Img src={staticFile(ART.motionBlink)} alt={alt} style={lens} />
      {peek > 0 ? <Img src={staticFile(ART.motionGazeLeft)} alt="" style={{ ...lens, clipPath: `ellipse(${9.4}% ${9.4 * peek}% at 36.6% 42%)` }} /> : null}
    </div>
  );
}

// He watches his break fly by, shuts his eyes so that it stops, and checks with one eye. It did not stop.
export function TP3({ safe }: PieceProps) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const size = 700;
  const shut = frame >= BREAK.shut;
  const peek = Math.min(interpolate(frame, [BREAK.peek, BREAK.peek + 4], [0, 1], clamp), interpolate(frame, [BREAK.shut2, BREAK.shut2 + 2], [1, 0], clamp));
  const [tickedAt] = tp3Tick(frame);
  const jolt = tickedAt > 0 ? Math.max(0, 1 - (frame - tickedAt) / 5) : 0; // the clock jumps on every tick
  const big = frame >= BREAK.tick ? shake(frame, BREAK.tick) : 0;
  const zoom = interpolate(frame, [BREAK.peek - 4, BREAK.peek + 6, BREAK.shut2 + 4, BREAK.shut2 + 14], [1, 1.1, 1.1, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const nerves = shut ? 0 : interpolate(frame, [10, BREAK.shut], [0, 1], clamp);
  const squeeze = Math.max(pop(frame, fps, BREAK.shut) - pop(frame, fps, BREAK.shut + 10), pop(frame, fps, BREAK.shut2) - 0.35 * pop(frame, fps, BREAK.shut2 + 12));
  const tremble = frame >= BREAK.shut2 ? Math.sin(frame * 2.4) * 2.5 : 0;
  return (
    <Frame format="reel" background="#2B2A5A" safe={safe}>
      <div style={{ ...full, scale: zoom, transformOrigin: "330px 1180px" }}>
        <Study />
        <Night />
        <Shadow left={400} width={size - 140} />
        <div style={{ position: "absolute", left: 330 + tremble + Math.sin(frame * 1.9) * 3 * nerves, top: TABLE - size * 0.91, transformOrigin: "50% 91%", scale: `${1 + squeeze * 0.05} ${1 - squeeze * 0.08 + Math.sin(frame / 8) * 0.006}`, filter: "brightness(0.9) saturate(1.05)" }}>
          {shut ? <ShutPuhu size={size} peek={peek} alt={M.altPuhu!} /> : <Img src={staticFile(ART.motionGazeLeft)} alt={M.altPuhu} style={{ display: "block", width: size, height: size }} />}
        </div>
        {/* the clock and its red light on him */}
        <div style={{ position: "absolute", left: -330, top: 820, width: 1200, height: 900, background: "radial-gradient(closest-side, rgba(255,74,61,0.42), rgba(255,74,61,0))", mixBlendMode: "screen", opacity: 0.75 + jolt * 0.25 }} />
        <div style={{ position: "absolute", left: 60, top: TABLE - 262 - jolt * 10, rotate: `${big * 0.6 + jolt * (tickedAt % 2 ? 1.5 : -1.5)}deg`, transformOrigin: "50% 100%", scale: 1 + jolt * (frame >= BREAK.tick ? 0.12 : 0.03) }}>
          <LedClock value={String(tp3Minutes(frame)).padStart(2, "0")} height={280} label={M.clock!} unit={M.unit!} />
        </div>
      </div>

      <Title>{M.title}</Title>
      <Bubble at={BREAK.say} out={BREAK.out} left={400} top={640} tail="down" size={64}>
        {M.line!}
      </Bubble>

      <Audio name="Oda" src={staticFile(SOUND.homeAmbience)} volume={1} />
      {/* The break has music for as long as he looks; after that there is only the clock. */}
      <Sequence name="Müzik" durationInFrames={BREAK.shut} layout="none">
        <Audio src={staticFile(SOUND.homeMusic)} trimBefore={8 * fps} volume={0.38} />
      </Sequence>
      <Cues cues={SKIT_CUES.TP3!} />
    </Frame>
  );
}

// ---------- TP4 · Deneme sonucu açılırken ben ----------
const R = COPY.TP4!;

// The screen the result will open on. It spins until `ready`; nobody ever presses the button.
function Screen({ ready, spin, pulse }: { ready: boolean; spin: number; pulse: number }) {
  return (
    <div style={{ position: "relative", width: 330, height: 440 }}>
      <div style={{ position: "absolute", left: 120, bottom: -26, width: 90, height: 60, background: "linear-gradient(#6A7694, #3E4866)" }} />
      <div style={{ position: "absolute", left: 60, bottom: -38, width: 210, height: 22, borderRadius: 11, background: "linear-gradient(#7C89A8, #3E4866)" }} />
      <div style={{ position: "relative", height: "100%", boxSizing: "border-box", borderRadius: 34, padding: 16, background: "#131A30", boxShadow: "0 18px 30px rgba(60,20,0,0.35)" }}>
        <div style={{ height: "100%", boxSizing: "border-box", borderRadius: 22, background: "linear-gradient(#FFFFFF, #DCE6FF)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 30, color: C.navy, fontWeight: 1000, letterSpacing: "-0.02em", textAlign: "center" }}>
          {ready ? (
            <>
              <span style={{ width: 240, fontSize: 82, lineHeight: 0.98 }}>{R.ready}</span>
              <span style={{ scale: pulse, borderRadius: 24, background: C.blue, color: "#FFFFFF", padding: "14px 34px 18px", fontSize: 54, lineHeight: 1 }}>{R.show}</span>
            </>
          ) : (
            <svg aria-hidden="true" viewBox="0 0 100 100" width="170" height="170" style={{ rotate: `${spin}deg` }}>
              <circle cx="50" cy="50" r="38" fill="none" stroke="#C3D1FA" strokeWidth="13" />
              <path d="M50 12a38 38 0 0 1 38 38" fill="none" stroke={C.blue} strokeWidth="13" strokeLinecap="round" />
            </svg>
          )}
        </div>
      </div>
    </div>
  );
}

// He does not want to know, he does want to know, he wants tea.
export function TP4({ safe }: PieceProps) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const size = 700;
  const ready = frame >= RESULT.ready;
  const tea = frame >= RESULT.tea;
  const peek = Math.min(interpolate(frame, [RESULT.peek, RESULT.peek + 4], [0, 1], clamp), interpolate(frame, [RESULT.shut, RESULT.shut + 2], [1, 0], clamp));
  const land = pop(frame, fps, RESULT.tea);
  const nerves = ready ? 0 : 1;
  const lean = pop(frame, fps, RESULT.peek) - pop(frame, fps, RESULT.shut); // one eye and a little closer
  const squeeze = Math.max(pop(frame, fps, RESULT.ready) - pop(frame, fps, RESULT.peek), pop(frame, fps, RESULT.shut) - 0.35 * pop(frame, fps, RESULT.shut + 12));
  const zoom = interpolate(frame, [RESULT.peek - 2, RESULT.peek + 8, RESULT.shut + 2, RESULT.shut + 12], [1, 1.1, 1.1, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const buzz = frame >= RESULT.ready ? shake(frame, RESULT.ready) * 0.5 : 0;
  const no = frame >= RESULT.no && frame < RESULT.no + 24 ? Math.sin((frame - RESULT.no) / 2.4) * 4 : 0; // shakes his head
  return (
    <Frame format="reel" background="#F0B086" safe={safe}>
      <div style={{ ...full, scale: zoom, transformOrigin: "330px 1180px" }}>
        <Study />
        <div style={{ position: "absolute", left: 50, top: TABLE - 420, rotate: `${-3 + buzz}deg`, transformOrigin: "50% 100%" }}>
          <Screen ready={ready} spin={frame * 11} pulse={1 + (ready ? Math.max(0, Math.sin(frame / 5)) * 0.08 : 0)} />
        </div>
        <Shadow left={tea ? 440 : 400} width={tea ? 480 : size - 140} />
        {tea ? (
          <Img src={staticFile(ART.nightShift)} alt={R.altPuhu} style={{ position: "absolute", left: 372, top: TABLE - 660, width: 630, transformOrigin: "50% 96%", scale: `${1.1 - 0.1 * land} ${0.84 + 0.16 * land + Math.sin(frame / 9) * 0.006}`, rotate: `${Math.sin((frame - RESULT.tea) / 8) * 2.4}deg` }} />
        ) : (
          <div style={{ position: "absolute", left: 330 + Math.sin(frame * 2.1) * 3 * nerves - lean * 26, top: TABLE - size * 0.91, transformOrigin: "50% 91%", rotate: `${lean * -5 + no}deg`, scale: `${1 + squeeze * 0.05} ${1 - squeeze * 0.08 + Math.sin(frame / 8) * 0.006}` }}>
            <ShutPuhu size={size} peek={peek} alt={R.altPuhu!} />
          </div>
        )}
      </div>

      <Title size={62}>{R.title}</Title>
      <Bubble at={RESULT.say} out={RESULT.ready} left={430} top={640} tail="down" size={72}>
        {R.dont!}
      </Bubble>
      <Bubble at={RESULT.stop} out={RESULT.shut} left={430} top={600} tail="down" size={72}>
        {R.wait!}
      </Bubble>
      <Bubble at={RESULT.no} out={RESULT.tea} left={380} top={640} tail="down" size={68}>
        {R.tea!}
      </Bubble>

      <Audio name="Oda" src={staticFile(SOUND.homeAmbience)} volume={1} />
      {/* Quiet music for the wait; it is back when the tea is. */}
      <Sequence name="Müzik" durationInFrames={RESULT.ready} layout="none">
        <Audio src={staticFile(SOUND.homeMusic)} trimBefore={8 * fps} volume={0.3} />
      </Sequence>
      <Sequence name="Müzik (çay)" from={RESULT.tea} layout="none">
        <Audio src={staticFile(SOUND.homeMusic)} trimBefore={8 * fps + RESULT.ready} volume={0.4} />
      </Sequence>
      <Cues cues={SKIT_CUES.TP4!} />
    </Frame>
  );
}

// ---------- TP5 · “Anlaşıldı mı?” ----------
const L = COPY.TP5!;
const CHALK = "rgba(255,255,255,0.72)";
const Sup = ({ children }: { children: string }) => (
  <tspan dy="-24" fontSize="44">
    {children}
  </tspan>
);

// Real formulas: students will check them.
const Board = () => (
  <svg aria-hidden="true" viewBox="0 0 1080 1920" width={1080} height={1920} style={{ ...full, fontFamily: caveat, fontWeight: 700 }}>
    <defs>
      <radialGradient id="tp5-board" cx="0.5" cy="0.35" r="0.75">
        <stop offset="0" stopColor="#3B7A62" />
        <stop offset="1" stopColor="#1F4B3C" />
      </radialGradient>
      <linearGradient id="tp5-desk" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stopColor="#E7B07A" />
        <stop offset="1" stopColor="#C98A4E" />
      </linearGradient>
    </defs>
    <path d="M0 0h1080v1920H0z" fill="url(#tp5-board)" />
    <path d="M-40 520q400-120 760 20t420-60v170q-320 90-620-20t-560 30z" fill="rgba(255,255,255,0.05)" />
    <g fill={CHALK} fontSize="78">
      <text x="50" y="120" transform="rotate(-2 50 120)">
        (a + b)<Sup>3</Sup>
        <tspan dy="24"> = a</tspan>
        <Sup>3</Sup>
        <tspan dy="24"> + 3a</tspan>
        <Sup>2</Sup>
        <tspan dy="24">b + 3ab</tspan>
        <Sup>2</Sup>
        <tspan dy="24"> + b</tspan>
        <Sup>3</Sup>
      </text>
      <text x="640" y="232" fontSize="70">
        d = b<Sup>2</Sup>
        <tspan dy="24"> − 4ac</tspan>
      </text>
      <text x="60" y="490" transform="rotate(1 60 490)">
        sin<Sup>2</Sup>
        <tspan dy="24">x + cos</tspan>
        <Sup>2</Sup>
        <tspan dy="24">x = 1</tspan>
      </text>
      <text x="660" y="474" fontSize="66">f(x) = x · sin x</text>
      <text x="566" y="556" fontSize="58">
        f ′(x) = sin x + x · cos x
      </text>
      <text x="36" y="612" fontSize="70">
        cos 2x = 1 − 2 sin<Sup>2</Sup>
        <tspan dy="24">x</tspan>
      </text>
    </g>
    <g fill="none" stroke={CHALK} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M930 1000v-340m-13 22 13-24 13 24M770 960h284m-22-13 24 13-24 13" />
      <path d="M810 690q120 540 240 0" />
      <path d="M46 690v210h230zM46 872h28v28" />
    </g>
    <path d="M0 1326h1080v34H0z" fill="#8A5A30" />
    <path d="M0 1326h1080v9H0z" fill="#C08A55" />
    {[150, 330, 880].map((x, i) => (
      <rect key={x} x={x} y="1310" width={i === 1 ? 60 : 84} height="17" rx="8" fill={["#FFFFFF", "#FFE082", "#FFB3A0"][i]} />
    ))}
    <path d="M0 1360h1080v560H0z" fill="#D9CDB8" />
    <path d="M60 1410h960l60 150v40H0v-40z" fill="url(#tp5-desk)" />
    <path d="M0 1560h1080v46H0z" fill="#A9682F" />
    <path d="M0 1606h1080v314H0z" fill="#B97A42" />
  </svg>
);

// Two of them nod in time. Then the room goes quiet, and each looks to the other for help.
export function TP5({ safe }: PieceProps) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const nodding = frame < CLASS.quiet - 4 || frame >= CLASS.ask + 34;
  const nod = nodding ? Math.max(0, Math.sin((frame / 13) * Math.PI * 2)) : 0;
  const slid = frame >= CLASS.slide;
  const zoom = interpolate(frame, [CLASS.quiet, CLASS.slide, CLASS.ask - 2, CLASS.ask + 6], [1, 1.16, 1.16, 1.06], { ...clamp, easing: Easing.inOut(Easing.quad) });
  const art = (side: "me" | "neighbour"): ArtKey => {
    if (slid && frame < CLASS.ask + 34) return side === "me" ? "motionGazeLeft" : "motionGazeRight";
    if (nod > 0.6) return "motionBlink";
    if (side === "me" && frame >= CLASS.say && frame < CLASS.say + 20) return Math.floor(frame / 4) % 2 ? "motionTalkClosed" : "motionRest";
    return frame >= CLASS.quiet ? "motionTalkClosed" : "motionRest";
  };
  const bow = { transformOrigin: "50% 91%", scale: `${1 + nod * 0.02} ${1 - nod * 0.055 + Math.sin(frame / 9) * 0.005}` };
  return (
    <Frame format="reel" background="#1F4B3C" safe={safe}>
      <div style={{ ...full, scale: zoom, transformOrigin: "560px 1150px" }}>
        <Board />
        <Shadow left={-250} width={520} />
        <Img src={staticFile(ART[art("neighbour")])} alt="" style={{ position: "absolute", left: -330, top: TABLE - 640, width: 700, height: 700, ...bow, rotate: `${nod * 3}deg`, filter: "sepia(0.72) hue-rotate(-24deg) saturate(1.35) brightness(0.86)" }} />
        <Shadow left={350} width={560} />
        <Img src={staticFile(ART[art("me")])} alt={L.altPuhu} style={{ position: "absolute", left: 280, top: TABLE - 640, width: 700, height: 700, ...bow, rotate: `${nod * -3 + (slid ? -3 : 0)}deg` }} />
      </div>

      <Title size={84}>{L.title}</Title>
      <Bubble at={CLASS.say} out={CLASS.quiet} left={470} top={640} tail="down" size={76}>
        {L.sure!}
      </Bubble>
      <Bubble at={CLASS.ask} out={CLASS.end} left={400} top={640} tail="down" size={72}>
        {L.ask!}
      </Bubble>

      <Audio name="Oda" src={staticFile(SOUND.homeAmbience)} volume={1} />
      <Sequence name="Müzik" durationInFrames={CLASS.quiet} layout="none">
        <Audio src={staticFile(SOUND.d2MusicBalkan)} volume={0.45} />
      </Sequence>
      <Cues cues={SKIT_CUES.TP5!} />
    </Frame>
  );
}

// ---------- TP6 · Kütüphanede cips açan ben ----------
const K = COPY.TP6!;
const SPINES = ["#22305F", "#2B2658", "#1B3A5C", "#372B55", "#243F52", "#3B3050"];

const Library = () => (
  <svg aria-hidden="true" viewBox="0 0 1080 1920" width={1080} height={1920} style={full}>
    <defs>
      <linearGradient id="tp6-desk" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stopColor="#7A4526" />
        <stop offset="1" stopColor="#33190F" />
      </linearGradient>
      <radialGradient id="tp6-light" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor="#FFD489" stopOpacity="0.62" />
        <stop offset="0.55" stopColor="#FFB75A" stopOpacity="0.2" />
        <stop offset="1" stopColor="#FFB75A" stopOpacity="0" />
      </radialGradient>
    </defs>
    <path d="M0 0h1080v1920H0z" fill="#0C1330" />
    {[0, 1, 2, 3, 4, 5].map((row) => {
      const floor = 210 + row * 250;
      let x = -10 - row * 17;
      return (
        <g key={row}>
          {Array.from({ length: 30 }, (_, i) => {
            const n = (i * 7 + row * 11) % 13;
            const width = 32 + ((n * 5) % 17);
            const height = 138 + ((n * 23) % 62);
            const at = x;
            x += width + (n === 6 ? 46 : 3);
            return (
              <g key={i}>
                <rect x={at} y={floor - height} width={width} height={height} rx="4" fill={SPINES[(n + row) % SPINES.length]} />
                <rect x={at + 6} y={floor - height + 22} width={width - 12} height="8" fill="rgba(255,255,255,0.09)" />
              </g>
            );
          })}
          <rect x="0" y={floor} width="1080" height="24" fill="#1B1633" />
          <rect x="0" y={floor} width="1080" height="4" fill="#3A3160" />
        </g>
      );
    })}
    <path d="M0 0h1080v1920H0z" fill="rgba(6,10,32,0.5)" />
    <path d="M0 1400h1080v520H0z" fill="url(#tp6-desk)" />
    <path d="M0 1400h1080v7H0z" fill="#B87A45" />
    <circle cx="500" cy="1250" r="640" fill="url(#tp6-light)" />
  </svg>
);

// A green reading lamp.
const Lamp = () => (
  <svg aria-hidden="true" viewBox="0 0 230 290" width={230} height={290} style={{ position: "absolute", left: 16, top: TABLE - 270, overflow: "visible" }}>
    <ellipse cx="112" cy="272" rx="86" ry="16" fill="#C79A3E" />
    <path d="M104 74h16v196h-16z" fill="#D9B257" />
    <path d="M18 92h190l-18-62q-6-22-28-22H64q-22 0-28 22z" fill="#2E9C6B" />
    <path d="M46 36q4-16 22-16h60q-50 6-62 60H34z" fill="rgba(255,255,255,0.3)" />
    <path d="M26 92h174l-10 14H36z" fill="#FFF0BE" />
  </svg>
);

const Crisp = () => (
  <svg aria-hidden="true" viewBox="0 0 130 90" width={130} height={90} style={{ display: "block", overflow: "visible" }}>
    <path d="M6 46Q14 8 64 6t62 34q-2 40-60 44T6 46z" fill="#FFD25E" stroke="#E09A22" strokeWidth="5" />
    <path d="M28 26q30 18 76-2M20 48q42 20 92 0M34 68q30 10 62 0" fill="none" stroke="#EDB03A" strokeWidth="6" strokeLinecap="round" />
  </svg>
);

const CrispBag = ({ open }: { open: number }) => (
  <svg aria-hidden="true" viewBox="0 0 280 270" width={280} height={236} preserveAspectRatio="none" style={{ display: "block", overflow: "visible" }}>
    <defs>
      <linearGradient id="tp6-bag" x1="0" x2="1">
        <stop offset="0" stopColor="#D9302F" />
        <stop offset="0.35" stopColor="#FF6A4D" />
        <stop offset="0.7" stopColor="#EC4238" />
        <stop offset="1" stopColor="#B71F27" />
      </linearGradient>
    </defs>
    {open > 0 ? (
      <>
        <ellipse cx="140" cy="22" rx={60 + open * 62} ry={open * 22} fill="#5A1015" />
        {[
          [44, -20, -14],
          [104, -34, 8],
          [160, -24, 22],
        ].map(([x, y, r]) => (
          <g key={x} transform={`translate(${x! - 20} ${y! + 26 - open * 14}) rotate(${r}) scale(${0.62 * open})`}>
            <path d="M6 46Q14 8 64 6t62 34q-2 40-60 44T6 46z" fill="#FFD25E" stroke="#E09A22" strokeWidth="6" />
          </g>
        ))}
      </>
    ) : null}
    <path d="M14 24q126 28 252 0 l-10 120 12 112q-128 22-256 0l12-112z" fill="url(#tp6-bag)" />
    <path d="M40 46q-10 90 2 190" fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="12" strokeLinecap="round" />
    <path d="M14 238q126 22 252 0" fill="none" stroke="rgba(120,10,20,0.45)" strokeWidth="5" strokeDasharray="9 9" />
    <ellipse cx="140" cy="142" rx="98" ry="56" fill="#FFE082" transform="rotate(-6 140 142)" />
    <text x="140" y="164" textAnchor="middle" fontSize="70" fontWeight="1000" letterSpacing="-2" fill="#B71F27" transform="rotate(-6 140 142)">
      {K.bag}
    </text>
  </svg>
);

// One pair of owl eyes, looking at Puhu (`dx`, `dy` = where he is from here, -1…1).
function Eyes({ size, open, dx, dy }: { size: number; open: number; dx: number; dy: number }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 100 52" width={size} height={size * 0.52} style={{ display: "block", overflow: "visible", filter: "drop-shadow(0 0 10px rgba(255,214,110,0.55))" }}>
      {[25, 75].map((cx) => (
        <g key={cx} transform={`translate(${cx} 26) scale(1 ${open})`}>
          <circle r="23" fill="#FFF3C4" />
          <circle r="23" fill="none" stroke="#F2B544" strokeWidth="4" />
          <circle cx={dx * 9} cy={dy * 9} r="12.500" fill="#0B1024" />
          <circle cx={dx * 9 + 4} cy={dy * 9 - 5} r="4" fill="#FFFFFF" />
        </g>
      ))}
    </svg>
  );
}

const bagPose = (frame: number): ArtKey => {
  if (frame < BAG.open) return "motionLookDown";
  if (frame < BAG.quiet) return "motionBlink"; // he cannot bear the noise either
  if (frame < 80) return "motionTalkClosed";
  if (frame < 90) return "motionGazeRight";
  if (frame < BAG.crisp - 4) return "motionGazeLeft";
  if (frame < BAG.crisp + 8) return "motionLookDown";
  if (frame >= 176 && frame < 186) return "motionGazeRight";
  if (frame >= 186) return "motionGazeLeft";
  return "motionTalkClosed";
};

// A crisp packet in a silent library: one long rustle, then everybody is awake.
export function TP6({ safe }: PieceProps) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const size = 700;
  const left = 190;
  const loud = frame >= BAG.open && frame < BAG.quiet;
  const open = pop(frame, fps, BAG.open + 4);
  const rattle = loud ? Math.sin(frame * 2.7) * 5 : frame < BAG.open ? Math.sin(frame * 0.9) * 1.6 : 0;
  const quake = loud ? [Math.sin(frame * 3.1) * 7, Math.cos(frame * 2.3) * 6] : [0, 0];
  const bite = interpolate(frame, [BAG.crisp, BAG.crisp + 7], [0, 1], { ...clamp, easing: Easing.inOut(Easing.quad) });
  const face = { x: left + size / 2, y: TABLE - size * 0.49 }; // where everybody looks
  return (
    <Frame format="reel" background="#0C1330" safe={safe}>
      {/* a touch larger while it shakes, or the frame's edge shows */}
      <div style={{ ...full, scale: loud ? 1.02 : 1, translate: `${quake[0]}px ${quake[1]}px` }}>
        <Library />
        {TP6_EYES.map((e) => {
          const far = Math.hypot(face.x - e.x, face.y - e.y);
          const blink = Math.abs(((frame + e.x) % 57) - 28) < 1.6 && frame > e.at + 20 ? 0.08 : 1;
          return frame >= e.at ? (
            <div key={e.at} style={{ position: "absolute", left: e.x - e.size / 2, top: e.y - e.size * 0.26 }}>
              <Eyes size={e.size} open={Math.min(1.12, pop(frame, fps, e.at)) * blink} dx={(face.x - e.x) / far} dy={(face.y - e.y) / far} />
            </div>
          ) : null;
        })}
        <Lamp />
        <Shadow left={left + 70} width={size - 140} />
        <div style={{ position: "absolute", left, top: TABLE - size * 0.91, transformOrigin: "50% 91%", scale: `1 ${1 + Math.sin(frame / 9) * 0.006 - (loud ? 0.02 : 0)}`, filter: "brightness(0.93) saturate(1.05)" }}>
          <Img src={staticFile(ART[bagPose(frame)])} alt={K.altPuhu} style={{ display: "block", width: size, height: size }} />
        </div>
        <div style={{ position: "absolute", left: left + 210, top: 1262, transformOrigin: "50% 100%", rotate: `${rattle}deg`, scale: `${1 + (loud ? Math.sin(frame * 2.1) * 0.03 : 0)} 1`, filter: "drop-shadow(0 12px 14px rgba(20,8,0,0.45))" }}>
          <CrispBag open={open} />
        </div>
        {bite > 0 ? (
          <div style={{ position: "absolute", left: left + 285, top: 1230 - bite * 72 - Math.sin(bite * Math.PI) * 60, rotate: `${-30 + bite * 34}deg`, filter: "drop-shadow(0 6px 6px rgba(20,8,0,0.35))" }}>
            <Crisp />
          </div>
        ) : null}
      </div>

      <Title size={66}>{K.title}</Title>
      {loud ? (
        <div style={{ position: "absolute", left: 60, right: 60, top: 470, display: "flex", justifyContent: "center", alignItems: "flex-end", rotate: "-6deg", fontWeight: 1000, lineHeight: 1, color: C.yellow, WebkitTextStroke: `26px ${C.t1Ink}`, paintOrder: "stroke fill" }}>
          {[...K.noise!].map((ch, i) => (
            <span key={i} style={{ fontSize: 170 + i * 18, letterSpacing: "-0.03em", scale: slam(frame, fps, BAG.open + i), translate: `${Math.sin(frame * 2.9 + i * 2) * 6}px ${Math.cos(frame * 2.4 + i * 3) * 8}px` }}>
              {ch}
            </span>
          ))}
        </div>
      ) : null}
      <Bubble at={BAG.say} out={BAG.end} left={150} top={640} tail="down" size={64}>
        {K.line!}
      </Bubble>

      {/* No music in a library. */}
      <Audio name="Oda" src={staticFile(SOUND.homeAmbience)} volume={1} />
      <Cues cues={SKIT_CUES.TP6!} />
    </Frame>
  );
}
