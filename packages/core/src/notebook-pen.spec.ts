import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { NotebookInkStroke } from "@mentor/types";
import { NOTEBOOK_INK_TOOLS } from "@mentor/types";
import {
  INK_PALETTE,
  INK_SIZE_MAX,
  INK_SIZE_MIN,
  INK_TOOLS,
  finalizeStroke,
  simplifyPoints,
  strokeToPath,
} from "../dist/notebook-pen.js";
import { NOTEBOOK_INK_MAX_POINTS } from "@mentor/validation";
import { hitStroke, strokeBounds } from "../dist/notebook-ink.js";

/** A straight horizontal stroke, three samples, full pressure. */
function stroke(patch: Partial<NotebookInkStroke> = {}): NotebookInkStroke {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    tool: "pen",
    color: "#111111",
    size: 8,
    opacity: 1,
    points: [0, 0, 0.5, 50, 0, 0.5, 100, 0, 0.5],
    ...patch,
  };
}

describe("INK_TOOLS", () => {
  it("covers every tool in the shared enum", () => {
    // A missing preset would render that tool's strokes as `undefined` options at runtime, and the
    // enum is append-only, so this is the check that a new pen was wired up rather than just named.
    for (const tool of NOTEBOOK_INK_TOOLS) {
      assert.notEqual(INK_TOOLS[tool], undefined);
    }
    assert.equal(Object.keys(INK_TOOLS).length, NOTEBOOK_INK_TOOLS.length);
  });

  it("keeps every default size inside the slider range", () => {
    for (const tool of NOTEBOOK_INK_TOOLS) {
      assert.ok(INK_TOOLS[tool].size >= INK_SIZE_MIN);
      assert.ok(INK_TOOLS[tool].size <= INK_SIZE_MAX);
    }
  });

  it("gives the highlighter a multiply blend so overlapping text stays readable", () => {
    assert.equal(INK_TOOLS.highlighter.blend, "multiply");
    assert.ok(INK_TOOLS.highlighter.opacity < 1);
  });

  it("holds the fineliner to a constant width", () => {
    assert.equal(INK_TOOLS.fineliner.thinning, 0);
  });

  it("gives only the fountain pen a nib angle", () => {
    assert.equal(typeof INK_TOOLS.fountain.nibAngle, "number");
    const others = NOTEBOOK_INK_TOOLS.filter((tool) => tool !== "fountain");
    for (const tool of others) {
      assert.equal(INK_TOOLS[tool].nibAngle, undefined);
    }
  });
});

describe("INK_PALETTE", () => {
  it("is all six-digit hex, which is what the schema accepts", () => {
    for (const color of INK_PALETTE) {
      assert.match(color, /^#[0-9a-f]{6}$/);
    }
  });

  it("has no duplicates — two identical swatches is a dead tap target", () => {
    assert.equal(new Set(INK_PALETTE).size, INK_PALETTE.length);
  });
});

describe("simplifyPoints", () => {
  it("drops samples that sit on the line between their neighbours", () => {
    // Five collinear samples; only the endpoints carry information.
    const points = [0, 0, 0.5, 25, 0, 0.5, 50, 0, 0.5, 75, 0, 0.5, 100, 0, 0.5];
    assert.deepEqual(simplifyPoints(points, 1), [0, 0, 0.5, 100, 0, 0.5]);
  });

  it("keeps a corner that a straight line would cut", () => {
    const points = [0, 0, 0.5, 50, 50, 0.5, 100, 0, 0.5];
    assert.deepEqual(simplifyPoints(points, 1), points);
  });

  it("never returns fewer than the two samples the schema requires", () => {
    assert.equal(simplifyPoints([0, 0, 0.5, 100, 0, 0.5], 1000).length, 6);
  });

  it("carries each kept sample's own pressure, not a recomputed one", () => {
    const points = [0, 0, 0.1, 50, 50, 0.9, 100, 0, 0.3];
    assert.deepEqual(simplifyPoints(points, 1), points);
  });
});

describe("finalizeStroke", () => {
  it("rounds coordinates to one decimal and pressure to two", () => {
    assert.deepEqual(finalizeStroke([1.234_56, 2.345_67, 0.123_45, 90.987, 3.21, 0.876]), [
      1.2, 2.3, 0.12, 91, 3.2, 0.88,
    ]);
  });

  it("turns a single tap into two samples so it renders as a dot", () => {
    // One sample is not a stroke to the outline algorithm, and the schema rejects it outright.
    const finalized = finalizeStroke([10, 20, 0.5]);
    assert.deepEqual(finalized, [10, 20, 0.5, 10, 20, 0.5]);
  });

  it("returns null for nothing at all", () => {
    assert.equal(finalizeStroke([]), null);
  });

  it("simplifies before rounding, so a drawn line stores far fewer samples", () => {
    const dense = Array.from({ length: 200 }, (_, i) => [i, 0, 0.5]).flat();
    const finalized = finalizeStroke(dense);
    assert.notEqual(finalized, null);
    assert.ok(finalized!.length < dense.length / 10);
  });

  it("thins an endless scribble until the page can be saved, ends untouched", () => {
    // The server refuses a page with a longer stroke, and then nothing on that page saves.
    const scribble = Array.from({ length: 3000 }, (_, i) => [i % 2 ? 900 : 100, i / 2, 0.5]).flat();
    const finalized = finalizeStroke(scribble)!;
    assert.ok(finalized.length <= NOTEBOOK_INK_MAX_POINTS * 3);
    assert.ok(finalized.length > 30);
    assert.deepEqual(finalized.slice(0, 3), [100, 0, 0.5]);
    assert.deepEqual(finalized.slice(-3), [900, 1499.5, 0.5]);
  });
});

describe("strokeToPath", () => {
  it("produces a closed, finite path for every tool", () => {
    for (const tool of NOTEBOOK_INK_TOOLS) {
      const d = strokeToPath(stroke({ tool }));
      assert.equal(d.startsWith("M"), true);
      assert.equal(d.endsWith("Z"), true);
      assert.doesNotMatch(d, /NaN|Infinity/);
    }
  });

  it("gives the fountain pen a different outline from the pen at the same size", () => {
    // The nib is the whole reason that tool exists; if the two agree, it fell back to the
    // pressure algorithm and nobody would notice from the toolbar.
    assert.notEqual(strokeToPath(stroke({ tool: "fountain" })), strokeToPath(stroke({ tool: "pen" })));
  });

  it("keeps the corners of a 7 whose straight legs were stored as their ends", () => {
    const raw: number[] = [];
    for (let i = 0; i <= 15; i += 1) raw.push(i * 10, 0, 0.5);
    for (let i = 1; i <= 20; i += 1) raw.push(150 - i * 5, i * 10, 0.5);
    for (const tool of NOTEBOOK_INK_TOOLS) {
      const path = strokeToPath(stroke({ tool, points: finalizeStroke(raw)! }));
      const numbers = path.match(/-?[\d.]+(?:e-?\d+)?/g)!.map(Number);
      const top = numbers.filter((_, i) => i % 2 === 0 && numbers[i + 1]! < 20);
      assert.ok(Math.max(...top) > 140, `${tool}: the corner at 150 was drawn at ${Math.max(...top)}`);
    }
  });

  it("returns an empty path rather than throwing on a stroke with no samples", () => {
    assert.equal(strokeToPath(stroke({ points: [] })), "");
  });
});

describe("strokeBounds", () => {
  it("covers the samples plus the nib's own half-width", () => {
    const bounds = strokeBounds(stroke({ size: 10 }));
    assert.ok(bounds.minX <= -5);
    assert.ok(bounds.maxX >= 105);
    assert.ok(bounds.minY <= -5);
    assert.ok(bounds.maxY >= 5);
  });

  it("grows with the nib, which is what makes it a safe eraser pre-filter", () => {
    const thin = strokeBounds(stroke({ size: 4 }));
    const thick = strokeBounds(stroke({ size: 40 }));
    assert.ok(thick.maxX - thick.minX > thin.maxX - thin.minX);
    assert.ok(thick.maxY - thick.minY > thin.maxY - thin.minY);
  });
});

describe("hitStroke", () => {
  it("hits a point sitting on the line", () => {
    assert.equal(hitStroke(stroke(), 50, 0, 4), true);
  });

  it("hits between two samples, not just at them", () => {
    // The eraser walks segments; testing only at samples would pass on a broken implementation
    // that compares against sample points alone.
    assert.equal(hitStroke(stroke({ points: [0, 0, 0.5, 100, 0, 0.5] }), 73, 0, 2), true);
  });

  it("misses a point beyond the eraser radius and the nib", () => {
    assert.equal(hitStroke(stroke({ size: 8 }), 50, 200, 4), false);
  });

  it("counts the stroke's own width, so a fat highlighter is easier to catch", () => {
    const at = 20;
    assert.equal(hitStroke(stroke({ size: 4 }), 50, at, 2), false);
    assert.equal(hitStroke(stroke({ size: 60 }), 50, at, 2), true);
  });

  it("misses past the ends rather than treating the stroke as an infinite line", () => {
    assert.equal(hitStroke(stroke(), 400, 0, 4), false);
  });
});
