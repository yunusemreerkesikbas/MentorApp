// "Puhu mezuna kaldı" (spec docs/plans/2026-12-25-mezun-series-design.md): Puhu is a graduate who studies at home, one
// moment of that year per video. The joke is on him or on the situation, never on being a graduate.
import { Audio } from "@remotion/media";
import type { ReactNode } from "react";
import { Easing, Img, interpolate, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ART, SOUND, type ArtKey } from "../art";
import { C } from "../brand";
import { Cues } from "../components/Cues";
import { Frame } from "../components/Frame";
import { Bubble, Label, Title, Voice } from "../components/Skit";
import { COPY } from "../copy";
import { pop, shake } from "../motion";
import type { PieceProps } from "../pieces";
import { MZ1 as AT, MZ1_COSTUMES, SKIT_CUES } from "../skits";
import { Sunburst } from "../t1/parts/Sunburst";
import { clamp, full, Night, Study } from "./TP";

// ---------- MZ1 · Evde çalışan mezunun günü ----------
const T = COPY.MZ1!;
const SEAT = { left: 240, top: 800, size: 700 } as const; // in the armchair, behind the table
// What stands in front of somebody in that chair, traced on the room art: the table with its books, and the lamp's shade.
const FRONT = 'path("M300 1920V1293L360 1288 420 1285 540 1283 660 1285 720 1287 797 1296 806 1293 828 1289 826 1266 832 1257 898 1237 915 1236 1038 1262H1080V1920Z M240 877H322L360 887 388 908 407 927 420 943 435 960 437 967 433 977 420 992 400 1005 360 1025 320 1040 277 1051 240 1054Z")';

// By day as painted; in the evening only the lamp is on. Its light stays behind him: over his face it turned his eyes brown.
const Room = ({ evening }: { evening: boolean }) => (
  <>
    <Study />
    {evening ? (
      <>
        <Night />
        <div style={{ position: "absolute", left: -180, top: 760, width: 1040, height: 900, background: "radial-gradient(closest-side, rgba(255,206,112,0.55), rgba(255,206,112,0))", mixBlendMode: "screen" }} />
      </>
    ) : null}
  </>
);

// The question he has been about to start all day: number one and a paragraph, lying on the table. Nothing is ticked.
const Sheet = () => (
  <div style={{ position: "absolute", left: 315, top: 1312, width: 440, height: 440, transformOrigin: "50% 0%", transform: "perspective(2400px) rotateX(67deg)", borderRadius: 10, background: "linear-gradient(#FFFDF6, #FFF6DE)", boxShadow: "0 22px 26px rgba(70,24,0,0.45)" }}>
    <span style={{ position: "absolute", left: 30, top: 6, fontSize: 104, fontWeight: 1000, lineHeight: 1, color: C.navy }}>1.</span>
    {[128, 34, 34, 34, 34].map((left, i) => (
      <span key={i} style={{ position: "absolute", left, top: 44 + i * 48, width: (i === 4 ? 250 : 406) - left, height: 20, borderRadius: 10, background: "#8E9BB3" }} />
    ))}
    {[0, 1, 2, 3, 4].map((i) => (
      <span key={i} style={{ position: "absolute", left: 40 + i * 76, top: 320, width: 58, height: 74, boxSizing: "border-box", borderRadius: "50%", border: `9px solid ${C.navy}` }} />
    ))}
  </div>
);

const Pencil = () => (
  <svg aria-hidden="true" viewBox="0 0 260 34" width={260} height={34} style={{ position: "absolute", left: 640, top: 1452, rotate: "-14deg", overflow: "visible", filter: "drop-shadow(0 9px 6px rgba(70,24,0,0.45))" }}>
    <path d="M0 17 44 3v28z" fill="#F3CFA0" />
    <path d="M0 17l16-5v10z" fill="#25304A" />
    <path d="M44 3h160v28H44z" fill="#FFB52E" />
    <path d="M44 3h160v9H44z" fill="#FFD36B" />
    <path d="M204 3h22v28h-22z" fill="#B9C3D8" />
    <path d="M226 3h20q12 0 12 14t-12 14h-20z" fill="#F0787A" />
  </svg>
);

// "Şu rafı da tak.": first it lies across his helmet, in the evening it hangs on the wall. Its foot is the middle of the plank.
const SHELF = { width: 600, height: 236 } as const;
const Shelf = () => (
  <svg aria-hidden="true" viewBox={`0 0 ${SHELF.width} ${SHELF.height}`} width={SHELF.width} height={SHELF.height} style={{ display: "block", overflow: "visible" }}>
    <defs>
      <linearGradient id="mz1-plank" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stopColor="#E3A05B" />
        <stop offset="0.35" stopColor="#C47A38" />
        <stop offset="1" stopColor="#8E4F1E" />
      </linearGradient>
      <linearGradient id="mz1-round" x1="0" x2="1">
        <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.38" />
        <stop offset="0.35" stopColor="#FFFFFF" stopOpacity="0" />
        <stop offset="1" stopColor="#0B1636" stopOpacity="0.34" />
      </linearGradient>
    </defs>
    {[
      [88, 58, 160, "#3F63C9"],
      [148, 48, 138, "#F5AE33"],
      [198, 66, 172, "#7F78D2"],
      [266, 52, 148, "#3F63C9"],
    ].map(([x, width, height, fill]) => (
      <g key={x}>
        <rect x={x} y={192 - Number(height)} width={width} height={height} rx="9" fill={String(fill)} />
        <rect x={Number(x) + 7} y={222 - Number(height)} width={Number(width) - 14} height="12" fill="rgba(255,255,255,0.45)" />
        <rect x={x} y={192 - Number(height)} width={width} height={height} rx="9" fill="url(#mz1-round)" />
      </g>
    ))}
    <g fill="#5FB548" stroke="#3E8F35" strokeWidth="4">
      <path d="M448 118q-62-6-70-62 58 4 70 62z" />
      <path d="M452 116q-22-58 14-98 36 44-14 98z" />
      <path d="M456 118q14-58 72-62-10 58-72 62z" />
    </g>
    <path d="M402 112h100l-14 80h-72z" fill="#F6E3C8" />
    <path d="M402 112h100l-14 80h-72z" fill="url(#mz1-round)" />
    <rect x="394" y="102" width="116" height="24" rx="12" fill="#FBEFDC" />
    <rect x="0" y="190" width={SHELF.width} height="44" rx="12" fill="url(#mz1-plank)" />
    <path d="M14 197h572" stroke="rgba(255,236,200,0.75)" strokeWidth="5" strokeLinecap="round" />
  </svg>
);

// "Tansiyonumu da ölç.": the needle climbs (`value` 0…1); the hose leaves the frame towards whoever asked.
const Gauge = ({ value }: { value: number }) => (
  <svg aria-hidden="true" viewBox="0 0 300 300" width={300} height={300} style={{ display: "block", overflow: "visible" }}>
    <defs>
      <linearGradient id="mz1-rim" x1="0" x2="1" y1="0" y2="1">
        <stop offset="0" stopColor="#F4F7FF" />
        <stop offset="0.5" stopColor="#8D9AB8" />
        <stop offset="1" stopColor="#4B5877" />
      </linearGradient>
    </defs>
    <path d="M60 240C-10 330-90 210-240 268" fill="none" stroke="#223055" strokeWidth="26" strokeLinecap="round" />
    <path d="M60 234C-10 324-90 204-240 262" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="6" strokeLinecap="round" />
    <circle cx="150" cy="150" r="146" fill="url(#mz1-rim)" />
    <circle cx="150" cy="150" r="122" fill="#FFFFFF" />
    {[
      [0, 118, "#46B36B"],
      [118, 70, "#FFC53D"],
      [188, 72, "#E5484D"],
    ].map(([from, length, stroke]) => (
      <circle key={from} cx="150" cy="150" r="94" fill="none" stroke={String(stroke)} strokeWidth="30" pathLength="360" strokeDasharray={`${length} 360`} strokeDashoffset={-Number(from)} transform="rotate(140 150 150)" />
    ))}
    <path d="M-9 20 0-104 9 20z" fill={C.navy} transform={`translate(150 150) rotate(${-130 + value * 260})`} />
    <circle cx="150" cy="150" r="17" fill={C.navy} />
  </svg>
);

// The little brother is Puhu dyed brown: every colour is multiplied by caramel, and the eyes are laid back on top undyed.
function Brother({ art, size }: { art: ArtKey; size: number }) {
  const box = { position: "absolute", inset: 0, width: size, height: size } as const;
  return (
    <div style={{ position: "relative", width: size, height: size }}>
      <svg aria-hidden="true" width="0" height="0" style={{ position: "absolute" }}>
        <filter id="mz1-brown" colorInterpolationFilters="sRGB">
          <feColorMatrix values="0.84 0 0 0 0  0 0.6 0 0 0  0 0 0.4 0 0  0 0 0 1 0" />
        </filter>
      </svg>
      <Img src={staticFile(ART[art])} alt="" style={{ ...box, filter: "url(#mz1-brown)" }} />
      {[36.6, 63.4].map((x) => (
        <Img key={x} src={staticFile(ART[art])} alt="" style={{ ...box, clipPath: `ellipse(9.4% 9.4% at ${x}% 42%)` }} />
      ))}
    </div>
  );
}

const CARD = [
  { ground: C.yellow, rays: "rgba(255, 255, 255, 0.38)" },
  { ground: C.blue, rays: "rgba(255, 255, 255, 0.1)" },
  { ground: C.sky, rays: "rgba(255, 255, 255, 0.3)" },
] as const;

// One costume. Its card opens from his middle in four frames and covers the frame at `at`; he bounces in with it.
function Costume({ i, alt, children }: { i: 0 | 1 | 2; alt: string; children?: ReactNode }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { at, art, left, top, width } = MZ1_COSTUMES[i]!;
  if (frame < at - 3) return null;
  const land = pop(frame, fps, at - 3);
  const t = frame - at;
  return (
    <div style={{ ...full, background: CARD[i].ground, clipPath: `circle(${interpolate(frame, [at - 4, at], [0, 84], clamp)}% at 50% 60%)` }}>
      <div style={{ ...full, scale: 2, rotate: `${t * 0.7}deg`, transformOrigin: "50% 60%" }}>
        <Sunburst cx={50} cy={60} color={CARD[i].rays} />
      </div>
      <div style={{ ...full, transformOrigin: "540px 1490px", scale: `${1.3 - 0.3 * land} ${0.6 + 0.4 * land}`, rotate: `${Math.sin(t / 4.5) * 1.6 + shake(frame, at) * 0.4}deg` }}>
        <Img src={staticFile(ART[art])} alt={alt} style={{ position: "absolute", left, top, width, filter: "drop-shadow(0 16px 18px rgba(15,34,51,0.28))" }} />
        {children}
      </div>
    </div>
  );
}

const pose = (frame: number): ArtKey => {
  if (frame >= AT.look) return "motionTalkClosed"; // straight into the camera
  if (frame >= AT.again + 5) return "motionGazeLeft";
  if (frame >= AT.back) return "motionLookDown";
  return frame < AT.say1 + 5 ? "motionLookDown" : "motionGazeLeft";
};

// He sits down to one paragraph. The house has other plans: three orders, three jobs, and it is evening.
export function MZ1({ safe }: PieceProps) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const evening = frame >= AT.back;
  const heard = evening ? AT.again + 5 : AT.say1 + 5;
  const jolt = frame >= heard ? 1 - pop(frame, fps, heard) : 0;
  const land = evening ? pop(frame, fps, AT.back) : 1; // he drops back into the chair
  const breath = frame < AT.look ? Math.sin(frame / 8) * 0.006 : 0; // at the end not even that
  const zoom = interpolate(frame, [AT.look, AT.end], [1, 1.4], { ...clamp, easing: Easing.out(Easing.quad) });
  const [shelf, gauge] = [frame - MZ1_COSTUMES[1]!.at, frame - MZ1_COSTUMES[2]!.at];
  const drop = pop(frame, fps, MZ1_COSTUMES[1]!.at + 5);
  const fall = Math.max(0, frame - AT.fall); // its right end lets go first, then the left one
  const quake = frame >= AT.crash ? Math.sin((frame - AT.crash) * 2.4) * Math.max(0, 9 - (frame - AT.crash) * 1.5) : 0;
  return (
    <Frame format="reel" background="#F0B086" safe={safe}>
      <div style={{ ...full, scale: zoom, transformOrigin: "590px 1090px", translate: `0px ${quake}px` }}>
        <Room evening={evening} />
        {evening ? (
          <div style={{ position: "absolute", left: 588, top: 368 + Math.max(0, fall - 4) ** 2 * 15, scale: 0.7, rotate: `${9 + Math.min(fall, 9) ** 2 * 0.8}deg`, transformOrigin: "0% 100%", filter: "brightness(0.66) saturate(0.85) drop-shadow(0 18px 14px rgba(8,8,40,0.6))" }}>
            <Shelf />
          </div>
        ) : null}
        <Img
          src={staticFile(ART[pose(frame)])}
          alt={T.altPuhu}
          style={{ position: "absolute", left: SEAT.left, top: SEAT.top, width: SEAT.size, height: SEAT.size, transformOrigin: "50% 80%", scale: `${1.1 - 0.1 * land + jolt * 0.05} ${0.8 + 0.2 * land - jolt * 0.07 + breath}`, rotate: `${jolt * 5}deg`, filter: evening ? "brightness(0.88) sepia(0.14) saturate(1.1)" : undefined }}
        />
        <div style={{ ...full, clipPath: FRONT }}>
          <Room evening={evening} />
        </div>
        <div style={{ ...full, filter: evening ? "brightness(0.84) sepia(0.2)" : undefined }}>
          <Sheet />
          <Pencil />
        </div>
        {evening ? <div style={{ position: "absolute", left: 213, top: 973, width: 216, height: 60, borderRadius: "50%", rotate: "-18.7deg", background: "radial-gradient(#FFFFFF 25%, #FFF0AE 70%)", boxShadow: "0 0 60px 18px rgba(255,214,120,0.75)" }} /> : null}
      </div>

      {evening ? null : (
        <>
          <Costume i={0} alt={T.altCostume1!}>
            {/* not listening */}
            <div style={{ position: "absolute", left: 640, top: 1196, filter: "drop-shadow(0 10px 10px rgba(15,34,51,0.3))" }}>
              <Brother art={frame >= AT.say2 - 8 && frame < AT.say2 ? "motionBlink" : "motionGazeRight"} size={330} />
            </div>
          </Costume>
          <Costume i={1} alt={T.altCostume2!}>
            <div style={{ position: "absolute", left: 598 - SHELF.width / 2, top: 832 - SHELF.height - (1 - drop) * 260, transformOrigin: "50% 100%", scale: 0.86, rotate: `${Math.sin(shelf / 3.6) * 6}deg`, filter: "drop-shadow(0 12px 10px rgba(5,10,40,0.35))" }}>
              <Shelf />
            </div>
          </Costume>
          <Costume i={2} alt={T.altCostume3!}>
            <div style={{ position: "absolute", left: 60, top: 1180, filter: "drop-shadow(0 14px 14px rgba(15,34,51,0.35))" }}>
              <Gauge value={interpolate(gauge, [4, 18], [0.06, 0.88], { ...clamp, easing: Easing.out(Easing.quad) }) + (gauge > 14 ? Math.sin(gauge * 2.3) * 0.045 : 0)} />
            </div>
          </Costume>
        </>
      )}

      <Title top={302} size={68}>{T.title}</Title>
      <Label>{T.series!}</Label>
      <Voice at={AT.say1} out={AT.say2} side="left">
        {T.order1!}
      </Voice>
      <Voice at={AT.say2} out={AT.say3} side="right">
        {T.order2!}
      </Voice>
      <Voice at={AT.say3} out={AT.back} side="left">
        {T.order3!}
      </Voice>
      <Bubble at={AT.where} out={AT.again} left={170} top={676} tail="down" size={70}>
        {T.where!}
      </Bubble>
      <Voice at={AT.again} out={AT.end} side="left">
        {T.again!}
      </Voice>

      <Audio name="Oda" src={staticFile(SOUND.homeAmbience)} volume={1} />
      {/* A brass band for the jobs; at his own desk there is only the room. */}
      <Sequence name="Müzik" from={MZ1_COSTUMES[0]!.at - 3} durationInFrames={AT.back - MZ1_COSTUMES[0]!.at + 3} layout="none">
        <Audio src={staticFile(SOUND.d2MusicBalkan)} volume={0.5} />
      </Sequence>
      <Cues cues={SKIT_CUES.MZ1!} />
    </Frame>
  );
}
