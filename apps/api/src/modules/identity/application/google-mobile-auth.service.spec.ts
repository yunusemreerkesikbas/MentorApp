import { describe, expect, it, vi } from "vitest";
import { googleMobileStartSchema } from "@mentor/validation";
import { ErrorCode } from "../../../common/errors/error-code";
import { GoogleMobileAuthService } from "./google-mobile-auth.service";
import type { GoogleSignInState } from "./google-oauth-state";
import { hashToken } from "./token.service";

function setup() {
  const state: GoogleSignInState = {
    mode: "login", locale: "tr", returnTo: "/panel", nonce: "test-nonce", kvkkAccepted: false,
    expiresAt: Date.now() + 60_000,
  };
  const profile = { sub: "provider-sub", email: "student@example.com", displayName: "Student", emailVerified: true };
  const session = { user: { id: "student" } };
  const google = {
    assertEnabled: vi.fn(async () => undefined),
    createStartFor: vi.fn(async ({ mobileAttemptId }: { mobileAttemptId: string }) => {
      state.mobileAttemptId = mobileAttemptId;
      return { state, cookieValue: "signed-state" };
    }),
    verifyState: vi.fn(() => state),
    verifiedProfile: vi.fn(async () => profile),
    authenticate: vi.fn(async () => session),
  };
  const attempts = {
    create: vi.fn(), open: vi.fn(), claimCallback: vi.fn(), complete: vi.fn(), redeem: vi.fn(),
  };
  const service = new GoogleMobileAuthService(
    { getOrThrow: () => "https://api.example.com/v1/auth/google/callback" } as never,
    google as never,
    attempts as never,
  );
  return { service, state, profile, session, google, attempts };
}

describe("mobile Google OAuth handoff", () => {
  it("requires every signup acknowledgement and allows passwordless login without them", () => {
    expect(googleMobileStartSchema.safeParse({ mode: "login", locale: "en" }).success).toBe(true);
    const signup = { mode: "signup", locale: "en", kvkkAccepted: true, termsAccepted: true, ageEligibilityConfirmed: true };
    expect(googleMobileStartSchema.safeParse(signup).success).toBe(true);
    expect(googleMobileStartSchema.safeParse({ ...signup, ageEligibilityConfirmed: false }).success).toBe(false);
  });

  it("keeps the private verifier off the browser URL and only stores its hash", async () => {
    const { service, attempts } = setup();
    const { browserUrl, id, verifier } = await service.start({ mode: "login", locale: "tr" });
    const url = new URL(browserUrl);
    expect(url.pathname).toBe("/v1/auth/google/mobile/browser");
    expect([...url.searchParams]).toEqual([["id", id]]);
    expect(attempts.create).toHaveBeenCalledWith(expect.objectContaining({ id, verifierHash: hashToken(verifier) }));
    expect(JSON.stringify(attempts.create.mock.calls)).not.toContain(verifier);
  });

  it("shares verified identity only after a claimed callback and bound redemption", async () => {
    const { service, state, profile, session, google, attempts } = setup();
    const { id, verifier } = await service.start({ mode: "login", locale: "tr" });
    attempts.claimCallback.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    await service.callback(state, "authorization-code");
    expect(attempts.complete).toHaveBeenCalledWith(id, { profile });
    expect(google.authenticate).not.toHaveBeenCalled();
    await expect(service.callback(state, "authorization-code")).rejects.toMatchObject({ code: ErrorCode.AUTH_GOOGLE_STATE_INVALID });

    attempts.redeem.mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce({ outcome: { profile }, signedState: "signed-state", nonce: state.nonce });
    await expect(service.redeem(id, "wrong-verifier")).rejects.toMatchObject({ code: ErrorCode.AUTH_GOOGLE_STATE_INVALID });
    await expect(service.redeem(id, verifier)).resolves.toBe(session);
    expect(attempts.redeem).toHaveBeenLastCalledWith(id, hashToken(verifier));
    expect(google.authenticate).toHaveBeenCalledTimes(1);
    expect(google.authenticate).toHaveBeenCalledWith(profile, state);
    await expect(service.redeem(id, verifier)).rejects.toMatchObject({ code: ErrorCode.AUTH_GOOGLE_STATE_INVALID });
  });

  it("returns cancelled without creating a session", async () => {
    const { service, state, google, attempts } = setup();
    const { id, verifier } = await service.start({ mode: "login", locale: "tr" });
    attempts.claimCallback.mockResolvedValue(true);
    await service.callback(state, undefined, "access_denied");
    expect(attempts.complete).toHaveBeenCalledWith(id, { cancelled: true });
    attempts.redeem.mockResolvedValue({ outcome: { cancelled: true }, signedState: "signed-state", nonce: state.nonce });
    await expect(service.redeem(id, verifier)).resolves.toBeNull();
    expect(google.authenticate).not.toHaveBeenCalled();
  });
});
