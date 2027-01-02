import { Logger } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import type { Request } from "express";
import { FirebaseAppCheckVerifier } from "./firebase-app-check.verifier";

const { verifyToken } = vi.hoisted(() => ({ verifyToken: vi.fn() }));
vi.mock("firebase-admin/app", () => ({
  applicationDefault: () => ({}), getApps: () => [], initializeApp: () => ({}),
}));
vi.mock("firebase-admin/app-check", () => ({ getAppCheck: () => ({ verifyToken }) }));

const ids = {
  FIREBASE_APP_CHECK_PROJECT_ID: "pilot",
  FIREBASE_APP_CHECK_IOS_APP_ID: "1:123:ios:a1",
  FIREBASE_APP_CHECK_ANDROID_APP_ID: "1:123:android:b2",
};
const verifier = new FirebaseAppCheckVerifier({ get: (key: keyof typeof ids) => ids[key] } as never);
const req = { headers: { "x-firebase-appcheck": "fixture" } } as unknown as Request;
const warn = vi.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);

describe("Firebase App Check admission", () => {
  it.each([
    [ids.FIREBASE_APP_CHECK_IOS_APP_ID, false, true],
    [ids.FIREBASE_APP_CHECK_ANDROID_APP_ID, false, true],
    [ids.FIREBASE_APP_CHECK_IOS_APP_ID, true, false],
    [ids.FIREBASE_APP_CHECK_ANDROID_APP_ID, undefined, false],
    ["unregistered", false, false],
  ] as const)("checks app %s and consumption %s", async (appId, alreadyConsumed, accepted) => {
    verifyToken.mockResolvedValueOnce({ appId, alreadyConsumed });
    await expect(verifier.verify(req)).resolves.toBe(accepted);
    expect(verifyToken).toHaveBeenLastCalledWith("fixture", { consume: true });
  });

  it("denies provider failures", async () => {
    verifyToken.mockRejectedValueOnce(new Error("unavailable"));
    await expect(verifier.verify(req)).resolves.toBe(false);
  });

  it.each([
    ["replayed", async () => ({ appId: ids.FIREBASE_APP_CHECK_IOS_APP_ID, alreadyConsumed: true })],
    ["wrong_app", async () => ({ appId: "unregistered", alreadyConsumed: false })],
    ["permission_denied", () => Promise.reject(Object.assign(new Error(), { code: "app-check/permission-denied" }))],
    ["unavailable", () => Promise.reject(new Error("no credentials"))],
  ])("logs why a proof was refused: %s", async (reason, answer) => {
    warn.mockClear();
    verifyToken.mockImplementationOnce(answer);
    await expect(verifier.verify(req)).resolves.toBe(false);
    expect(warn.mock.calls).toEqual([[{ event: `app_check.refused.${reason}` }]]);
  });
});
