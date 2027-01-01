// "Puhu oynuyor" on a real desk (spec docs/plans/2026-12-24-social-espri-series-design.md): a stock clip with Puhu standing in it.
import { Audio, Video } from "@remotion/media";
import { Freeze, Img, interpolate, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ART, CLIPS, SOUND, type ArtKey } from "../art";
import { Cues } from "../components/Cues";
import { Frame } from "../components/Frame";
import { Bubble, Title } from "../components/Skit";
import { COPY } from "../copy";
import { pop, shake } from "../motion";
import type { PieceProps } from "../pieces";
import { MA1 as AT, MA2 as PAGE, MA3 as ANSWER, SKIT_CUES } from "../skits";

const FOOTAGE = { position: "absolute", left: 0, top: 0, width: 1080, height: 1920 } as const;
const hop = (frame: number, at: number, height: number) => (frame >= at && frame < at + LIFT ? Math.sin(((frame - at) / LIFT) * Math.PI) * height : 0);
const talking = (frame: number): ArtKey => (Math.floor(frame / 4) % 2 ? "motionTalkClosed" : "motionRest");

// Puhu on the table with his contact shadow; `up` = how high he is off it right now.
function Stand({ art, alt, left, top, size, up = 0, tilt = 0, stretch = [1, 1], shadow = "20,34,44" }: { art: ArtKey; alt: string; left: number; top: number; size: number; up?: number; tilt?: number; stretch?: [number, number]; shadow?: string }) {
  const frame = useCurrentFrame();
  return (
    <>
      <div style={{ position: "absolute", left: left + size * 0.14, top: top + size * 0.84, width: size * 0.72, height: size * 0.132, background: `radial-gradient(closest-side, rgba(${shadow},0.55), rgba(${shadow},0))`, opacity: 1 - up / 70 }} />
      <Img
        src={staticFile(ART[art])}
        alt={alt}
        style={{ position: "absolute", left, top: top - up, width: size, height: size, transformOrigin: "50% 91%", scale: `${stretch[0]} ${stretch[1] * (1 + Math.sin(frame / 10) * 0.008)}`, rotate: `${tilt}deg`, filter: "brightness(0.97) saturate(0.97)" }}
      />
    </>
  );
}

// ---------- MA1 · Sen çözerken ben ----------
const T = COPY.MA1!;
const SIZE = 500; // drawn from 1024 px art
const LIFT = 9; // frames in the air per hop

const pose = (frame: number): ArtKey => {
  if ((frame >= 73 && frame < 76) || (frame >= 150 && frame < 156)) return "motionBlink";
  if (frame < AT.press + 9) return "motionGazeRight";
  if (frame >= AT.say && frame < AT.say + 20) return talking(frame);
  if (frame >= AT.again - 3 && frame < AT.again + 7) return "motionGazeRight";
  if (frame >= AT.again + 7 && frame < 88) return "motionTalkClosed"; // the flat look: they pressed one more key
  if (frame >= 88 && frame < 146) return "motionGazeLeft"; // follows the hand back to the paper
  return "motionRest";
};

// The hand reaches for the calculator, Puhu objects, the hand presses one more key and then writes it out.
export function MA1({ safe }: PieceProps) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const up = hop(frame, AT.press, 22) + hop(frame, AT.say, 34) + hop(frame, AT.hop, 30);
  const music = staticFile(SOUND.homeMusic);
  return (
    <Frame format="reel" background="#FFFFFF" safe={safe}>
      <Video src={staticFile(CLIPS.ma1Desk)} muted style={{ ...FOOTAGE, filter: "contrast(1.04) saturate(1.08) brightness(1.03)" }} />
      {/* He stands on the table, in front of the calculator. */}
      <Stand art={pose(frame)} alt={T.altPuhu!} left={250} top={1206} size={SIZE} up={up} tilt={shake(frame, AT.say) * 0.5} />
      <Title>{T.title}</Title>
      <Bubble at={AT.say} out={AT.out} left={86} top={958} tail="down" size={64}>
        {T.line!}
      </Bubble>
      {/* The music stops while he speaks and comes back when the pen does. */}
      <Sequence name="Müzik" durationInFrames={AT.say} layout="none">
        <Audio src={music} trimBefore={8 * fps} volume={0.38} />
      </Sequence>
      <Sequence name="Müzik (devam)" from={AT.write} layout="none">
        <Audio src={music} trimBefore={8 * fps + AT.say} volume={0.38} />
      </Sequence>
      <Audio name="Oda" src={staticFile(SOUND.homeAmbience)} volume={1} />
      <Cues cues={SKIT_CUES.MA1!} />
    </Frame>
  );
}

// ---------- MA2 · Yeni defterin ilk sayfası ----------
const P = COPY.MA2!;
const pagePose = (frame: number): ArtKey => {
  if (frame < PAGE.say) return "motionGazeRight";
  if (frame < PAGE.say + 14) return talking(frame);
  if (frame < PAGE.hold) return frame >= 104 && frame < 108 ? "motionBlink" : "motionGazeRight"; // eyes on the pen
  if (frame < PAGE.slip) return "motionTalkClosed"; // it slipped
  if (frame < PAGE.slip + 34) return talking(frame);
  return frame >= 196 && frame < 201 ? "motionBlink" : "motionRest";
};

// The hand writes the first line of a new notebook; Puhu holds his breath until the pen slips, and lets it all out.
export function MA2({ safe }: PieceProps) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const full = interpolate(frame, [PAGE.say + 16, PAGE.hold - 10], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const out = pop(frame, fps, PAGE.hold);
  const breath = full * (1 - out);
  const tremble = breath > 0.4 ? Math.sin(frame * 2.3) * 3 * breath : 0;
  const push = interpolate(frame, [PAGE.hold, PAGE.end], [1, 1.05], { extrapolateLeft: "clamp" });
  return (
    <Frame format="reel" background="#E9E2D6" safe={safe}>
      <div style={{ position: "absolute", inset: 0, scale: push, transformOrigin: "360px 1500px" }}>
        <Freeze frame={Math.min(frame, PAGE.hold)}>
          <Video src={staticFile(CLIPS.ma2Desk)} muted style={{ ...FOOTAGE, filter: "contrast(1.05) saturate(1.1) brightness(1.06)" }} />
        </Freeze>
        <Stand art={pagePose(frame)} alt={P.altPuhu!} left={30 + tremble} top={1150} size={620} up={hop(frame, PAGE.hold, 40) + hop(frame, PAGE.slip, 26)} tilt={shake(frame, PAGE.hold) * 0.8} stretch={[1 + breath * 0.09, 1 + breath * 0.05]} shadow="60,48,36" />
      </div>
      <Title size={66}>{P.title}</Title>
      <Bubble at={PAGE.say} out={PAGE.out} left={70} top={990} tail="down" size={64}>
        {P.breath!}
      </Bubble>
      <Bubble at={PAGE.slip} out={PAGE.end} left={60} top={862} tail="down" size={62}>
        {P.slip!}
      </Bubble>
      {/* The music breaks off with the letter. */}
      <Sequence name="Müzik" durationInFrames={PAGE.hold - 2} layout="none">
        <Audio src={staticFile(SOUND.homeMusic)} trimBefore={8 * fps} volume={0.38} />
      </Sequence>
      <Audio name="Oda" src={staticFile(SOUND.homeAmbience)} volume={1} />
      <Cues cues={SKIT_CUES.MA2!} />
    </Frame>
  );
}

// ---------- MA3 · Cevabından eminken ----------
const Q = COPY.MA3!;
const answerPose = (frame: number): ArtKey => {
  if (frame < ANSWER.say - 6) return frame >= 30 && frame < 34 ? "motionBlink" : "motionGazeLeft"; // reads along
  if (frame < ANSWER.say + 20) return talking(frame);
  if (frame < ANSWER.back + 4) return "motionGazeLeft";
  if (frame < ANSWER.just) return "motionTalkClosed"; // oh
  if (frame < ANSWER.just + 30) return talking(frame);
  return frame >= 184 && frame < 188 ? "motionBlink" : "motionGazeRight"; // looks away, nothing happened
};

// The hand is sure of its answer until Puhu asks. The clip is mirrored, so the desk does not repeat MA1's picture.
export function MA3({ safe }: PieceProps) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const lean = pop(frame, fps, ANSWER.say - 4) - pop(frame, fps, ANSWER.back + 2); // he leans over to the paper to ask
  const push = interpolate(frame, [ANSWER.hold, ANSWER.end], [1, 1.05], { extrapolateLeft: "clamp" });
  return (
    <Frame format="reel" background="#FFFFFF" safe={safe}>
      <div style={{ position: "absolute", inset: 0, scale: push, transformOrigin: "640px 1500px" }}>
        <Freeze frame={Math.min(frame, ANSWER.hold)}>
          <Video src={staticFile(CLIPS.ma3Desk)} muted style={{ ...FOOTAGE, scale: "-1 1", filter: "contrast(1.05) saturate(1.1) brightness(1.02) sepia(0.12)" }} />
        </Freeze>
        <Stand art={answerPose(frame)} alt={Q.altPuhu!} left={390 - lean * 24} top={1150} size={510} up={hop(frame, ANSWER.say, 26) + hop(frame, ANSWER.just, 34)} tilt={lean * -7 + shake(frame, ANSWER.back + 2) * 0.5} />
      </div>
      <Title>{Q.title}</Title>
      <Bubble at={ANSWER.say} out={ANSWER.out} left={400} top={978} tail="down" size={64}>
        {Q.sure!}
      </Bubble>
      <Bubble at={ANSWER.just} out={ANSWER.end} left={270} top={940} tail="down" size={62}>
        {Q.just!}
      </Bubble>
      {/* Music while the hand is sure; it does not come back. */}
      <Sequence name="Müzik" durationInFrames={ANSWER.say} layout="none">
        <Audio src={staticFile(SOUND.homeMusic)} trimBefore={8 * fps} volume={0.38} />
      </Sequence>
      <Audio name="Oda" src={staticFile(SOUND.homeAmbience)} volume={1} />
      <Cues cues={SKIT_CUES.MA3!} />
    </Frame>
  );
}
