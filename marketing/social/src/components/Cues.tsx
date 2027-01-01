import { Audio } from "@remotion/media";
import { Sequence, staticFile } from "remotion";
import { SOUND } from "../art";
import type { DrCue } from "../dr-sfx";
import { levelGain, SFX } from "../t1/sfx";

// A reel's levelled sound effects, each hit landing on its cue's frame.
export const Cues = ({ cues }: { cues: DrCue[] }) => (
  <Sequence name="Efektler" layout="none">
    {cues.map((c) => (
      // ponytail: every trimmed effect fits in 2 s, as in T1
      <Sequence key={`${c.sound}-${c.at}`} from={c.at - SFX[c.sound].hit} durationInFrames={60} layout="none">
        <Audio src={staticFile(SOUND[c.sound])} volume={c.mix * levelGain(c.sound)} trimBefore={SFX[c.sound].trim} />
      </Sequence>
    ))}
  </Sequence>
);
