import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  clampStaggerDelay,
  lightboxScale,
  projectVelocity,
  rubberbandOffset,
  sheetBackdropOpacity,
  shouldDismissLightbox,
  shouldDismissSheet,
  STAGGER_MAX_DELAY_MS,
  STAGGER_STEP_MS,
  toastMs,
} from "./sheet-motion.ts";

describe("toastMs", () => {
  it("keeps a short note brief and a two-sentence one up long enough to read", () => {
    assert.equal(toastMs("+10 Coin"), 2600);
    assert.ok(toastMs("Metninde toplulukta yer vermediğimiz bir söz var. Onu değiştirip tekrar dener misin?") >= 5000);
  });
});

describe("projectVelocity", () => {
  it("returns 0 when velocity is 0 and preserves sign", () => {
    assert.equal(projectVelocity(0), 0);
    assert.ok(projectVelocity(1000) > 400);
    assert.ok(projectVelocity(-1000) < -400);
  });
});

describe("rubberbandOffset", () => {
  it("returns 0 at rest and strictly damps overshoot monotonically", () => {
    assert.equal(rubberbandOffset(0, 400), 0);
    const small = rubberbandOffset(-40, 400);
    const large = rubberbandOffset(-200, 400);
    assert.ok(small < 0 && small > -40);
    assert.ok(large < small && large > -200);
  });

  it("falls back safely when dimension is 0 or negative", () => {
    const res = rubberbandOffset(-50, 0);
    assert.ok(Number.isFinite(res) && res < 0 && res > -50);
  });
});

describe("shouldDismissSheet", () => {
  it("snaps back on a short slow drag", () => {
    assert.equal(shouldDismissSheet(32, 40, 420), false);
    assert.equal(shouldDismissSheet(0, 0, 420), false);
  });

  it("dismisses on a quick short downward flick", () => {
    assert.equal(shouldDismissSheet(24, 1100, 480), true);
  });

  it("dismisses when dragged past threshold for both short and tall sheets", () => {
    assert.equal(shouldDismissSheet(110, 0, 200), true);
    assert.equal(shouldDismissSheet(190, 0, 700), true);
  });

  it("never dismisses on upward drags", () => {
    assert.equal(shouldDismissSheet(-40, -1200, 400), false);
    assert.equal(shouldDismissSheet(-10, 1200, 400), false);
  });
});

describe("shouldDismissLightbox", () => {
  it("dismisses on flick or sufficient downward drag and ignores upward drags", () => {
    assert.equal(shouldDismissLightbox(20, 800, 800), true);
    assert.equal(shouldDismissLightbox(200, 0, 800), true);
    assert.equal(shouldDismissLightbox(40, 20, 800), false);
    assert.equal(shouldDismissLightbox(-60, -900, 800), false);
  });
});

describe("sheetBackdropOpacity & lightboxScale", () => {
  it("clamps backdrop opacity between 0 and 1", () => {
    assert.equal(sheetBackdropOpacity(-20, 400), 1);
    assert.equal(sheetBackdropOpacity(0, 400), 1);
    assert.equal(sheetBackdropOpacity(200, 400), 0.5);
    assert.equal(sheetBackdropOpacity(600, 400), 0);
  });

  it("clamps lightbox scale between 0.88 and 1", () => {
    assert.equal(lightboxScale(-20, 800), 1);
    assert.equal(lightboxScale(0, 800), 1);
    assert.ok(lightboxScale(400, 800) < 1 && lightboxScale(400, 800) > 0.88);
    assert.equal(lightboxScale(1200, 800), 0.88);
  });
});

describe("clampStaggerDelay", () => {
  it("clamps stagger delay from 0 up to the max cap", () => {
    assert.equal(clampStaggerDelay(-1), 0);
    assert.equal(clampStaggerDelay(0), 0);
    assert.equal(clampStaggerDelay(2), STAGGER_STEP_MS * 2);
    assert.equal(clampStaggerDelay(20), STAGGER_MAX_DELAY_MS);
  });
});
