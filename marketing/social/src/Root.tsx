import type { FC } from "react";
import { Composition, Still } from "remotion";
import { compositionIds, PIECES, SIZES, STUDIO_PROPS, type PieceId, type PieceProps } from "./pieces";
import { DRH, DRK, DRP, DRY } from "./pieces/DR";
import { F1 } from "./pieces/F1";
import { F2 } from "./pieces/F2";
import { F3 } from "./pieces/F3";
import { F4 } from "./pieces/F4";
import { F5 } from "./pieces/F5";
import { F6 } from "./pieces/F6";
import { IF1, IF2, IF3, IF4, IF5, IF6 } from "./pieces/IF";
import { IR1 } from "./pieces/IR1";
import { IS1, IS2, IS3, IS4, IS5, IS6 } from "./pieces/IS";
import { K1, K2 } from "./pieces/K";
import { KA1, KA2, KA3 } from "./pieces/KA";
import { L1 } from "./pieces/L1";
import { MA1, MA2, MA3 } from "./pieces/MA";
import { MZ1 } from "./pieces/MZ";
import { PF1 } from "./pieces/PF1";
import { PF2 } from "./pieces/PF2";
import { PR1 } from "./pieces/PR1";
import { PR2 } from "./pieces/PR2";
import { PS1 } from "./pieces/PS1";
import { PS2 } from "./pieces/PS2";
import { R1 } from "./pieces/R1";
import { R2 } from "./pieces/R2";
import { R3 } from "./pieces/R3";
import { S1 } from "./pieces/S1";
import { S2 } from "./pieces/S2";
import { S3 } from "./pieces/S3";
import { S4 } from "./pieces/S4";
import { TP1, TP2, TP3, TP4, TP5, TP6 } from "./pieces/TP";
import { WR1 } from "./pieces/WR1";
import { WS1, WS2, WS3 } from "./pieces/WS";
import { X1 } from "./pieces/X1";
import { T1, T1P } from "./t1/T1";
import { ReelMusic } from "./components/ReelMusic";

// Pieces that have a component so far. Missing ids are skipped by Studio and the render script.
export const COMPONENTS: Partial<Record<PieceId, FC<PieceProps>>> = { F1, F2, F3, F4, F5, F6, S1, S2, S3, S4, R1, R2, R3, X1, L1, PF1, PF2, PS1, PS2, PR1, PR2, T1, T1P, IF1, IF2, IF3, IF4, IF5, IF6, IS1, IS2, IS3, IS4, IS5, IS6, IR1, K1, K2, WS1, WS2, WS3, WR1, DRP, DRK, DRH, DRY, TP1, MA1, KA1, TP2, TP3, KA2, TP5, MA2, KA3, TP6, MA3, TP4, MZ1 };

export function Root() {
  return (
    <>
      {PIECES.flatMap((p) => {
        const component = COMPONENTS[p.id];
        if (!component) return [];
        const { width, height } = SIZES[p.format];
        return compositionIds(p).map((id, i) => {
          const defaultProps: PieceProps = p.cards ? { ...STUDIO_PROPS, card: i + 1 } : { ...STUDIO_PROPS };
          return p.video ? (
            <Composition key={id} id={id} component={p.video.music ? withMusic(component, p.video.music) : component} width={width} height={height} fps={p.video.fps} durationInFrames={p.video.durationInFrames} defaultProps={defaultProps} />
          ) : (
            <Still key={id} id={id} component={component} width={width} height={height} defaultProps={defaultProps} />
          );
        });
      })}
    </>
  );
}

// A reel's piece plus its music bed; one wrapper per piece, made once at module load.
const MUSIC_CACHE = new Map<FC<PieceProps>, FC<PieceProps>>();
function withMusic(Piece: FC<PieceProps>, track: "reelIgloo" | "reelBalkan"): FC<PieceProps> {
  const hit = MUSIC_CACHE.get(Piece);
  if (hit) return hit;
  const Wrapped: FC<PieceProps> = (props) => (
    <>
      <Piece {...props} />
      <ReelMusic track={track} />
    </>
  );
  MUSIC_CACHE.set(Piece, Wrapped);
  return Wrapped;
}
