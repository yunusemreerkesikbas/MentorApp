import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isBuildSupported, updateScreenFor } from "./app-update.ts";

describe("oldest supported build", () => {
  it("stops only builds below the minimum", () => {
    assert.equal(isBuildSupported("16", 17), false);
    assert.equal(isBuildSupported("17", 17), true);
    assert.equal(isBuildSupported("18", 17), true);
    assert.equal(isBuildSupported("9", 10), false, "compares numbers, not text");
  });

  it("supports every build while the minimum is off or the API does not send one", () => {
    assert.equal(isBuildSupported("1", 0), true);
    assert.equal(isBuildSupported("1", undefined), true);
  });

  it("never stops a phone whose build number it cannot read", () => {
    for (const build of [null, "", "1.2.3", "abc"]) assert.equal(isBuildSupported(build, 17), true);
  });
});

describe("update screen", () => {
  it("has no way around it while signed out, where e-mail sign-in would be refused", () => {
    assert.equal(updateScreenFor({ supported: false, status: "anonymous", inside: false }), "locked");
    // Signing out after "Şimdi değil" leads to the same refused sign-in form.
    assert.equal(updateScreenFor({ supported: false, status: "anonymous", inside: true }), "locked");
  });

  it("can be closed when signed in, and does not come back over an app in use", () => {
    assert.equal(updateScreenFor({ supported: false, status: "authenticated", inside: false }), "dismissible");
    assert.equal(updateScreenFor({ supported: false, status: "authenticated", inside: true }), null);
  });

  it("waits for the session and leaves the offline screen alone", () => {
    assert.equal(updateScreenFor({ supported: false, status: "loading", inside: false }), null);
    assert.equal(updateScreenFor({ supported: false, status: "unreachable", inside: false }), null);
  });

  it("never shows on a supported build", () => {
    for (const status of ["loading", "anonymous", "authenticated", "unreachable"] as const)
      assert.equal(updateScreenFor({ supported: true, status, inside: false }), null);
  });
});
