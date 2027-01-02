import { Logger } from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";
import type { Request } from "express";
import { describe, expect, it, vi } from "vitest";
import { ErrorCode } from "../../../common/errors/error-code";
import type { Env } from "../../../config/env.validation";
import {
  MobileClientShieldService,
  verifyHumanChallenge,
  type MobileAttestationVerifier,
} from "./mobile-client-shield.service";
import { TurnstileService } from "./turnstile.service";

function makeShield(opts: {
  allowed?: boolean;
  retryAfter?: number;
  mode?: "rate_limit_only" | "enforced";
  verifier?: MobileAttestationVerifier;
} = {}) {
  const rates = {
    consumeMobileIntake: vi.fn(async (_bucket: string) => ({ allowed: true, retryAfter: 0 })),
    consumeProof: vi.fn(async (_proof: string) => ({ allowed: true, retryAfter: 0 })),
    consumeIp: vi.fn(async () => ({
      allowed: opts.allowed ?? true,
      retryAfter: opts.retryAfter ?? 0,
    })),
  };
  const config = {
    get: vi.fn((key: keyof Env) => (key === "MOBILE_ATTESTATION_MODE" ? (opts.mode ?? "rate_limit_only") : undefined)),
  } as unknown as ConfigService<Env, true>;
  const shield = new MobileClientShieldService(rates as never, config, opts.verifier);
  return { shield, rates };
}

function makeTurnstileProd() {
  const config = {
    get: vi.fn((key: keyof Env) => {
      if (key === "NODE_ENV") return "production";
      if (key === "TURNSTILE_SECRET_KEY") return "secret";
      if (key === "TURNSTILE_EXPECTED_HOSTNAME") return "puhukoc.com";
      if (key === "TURNSTILE_EXPECTED_ACTION") return "signup";
      if (key === "TURNSTILE_VERIFY_TIMEOUT_MS") return 500;
      return undefined;
    }),
  } as unknown as ConfigService<Env, true>;
  return new TurnstileService(config);
}

const CLEAN_MOBILE_REQ = {
  headers: { "x-client-platform": "mobile" },
  ip: "203.0.113.10",
  socket: { remoteAddress: "203.0.113.10" },
} as unknown as Request;

describe("MobileClientShieldService", () => {
  it("rejects browser requests without token in production", async () => {
    const { shield, rates } = makeShield();
    const turnstile = makeTurnstileProd();
    const browserReq = { headers: { origin: "https://puhukoc.com" } } as unknown as Request;

    await expect(
      verifyHumanChallenge(turnstile, shield, undefined, "login", "login", browserReq),
    ).rejects.toMatchObject({ code: ErrorCode.AUTH_TURNSTILE_FAILED, httpStatus: 400 });
    expect(rates.consumeIp).not.toHaveBeenCalled();
  });

  it("rejects forged mobile header carrying Origin or Cookie", async () => {
    const { shield, rates } = makeShield();
    const turnstile = makeTurnstileProd();
    const withOrigin = { headers: { "x-client-platform": "mobile", origin: "https://evil.test" } } as unknown as Request;
    const withCookie = { headers: { "x-client-platform": "mobile", cookie: "sid=1" } } as unknown as Request;

    await expect(
      verifyHumanChallenge(turnstile, shield, undefined, "login", "login", withOrigin),
    ).rejects.toMatchObject({ code: ErrorCode.AUTH_TURNSTILE_FAILED, httpStatus: 400 });
    await expect(
      verifyHumanChallenge(turnstile, shield, undefined, "login", "login", withCookie),
    ).rejects.toMatchObject({ code: ErrorCode.AUTH_TURNSTILE_FAILED, httpStatus: 400 });
    expect(rates.consumeIp).not.toHaveBeenCalled();
  });

  it("bypasses Turnstile for strict mobile requests within mobile IP rate limit", async () => {
    const { shield, rates } = makeShield({ allowed: true });
    const turnstile = makeTurnstileProd();

    await expect(
      verifyHumanChallenge(turnstile, shield, undefined, "login", "login", CLEAN_MOBILE_REQ),
    ).resolves.toBeUndefined();
    expect(rates.consumeIp).toHaveBeenCalledWith("login", "203.0.113.10", "mobile:login");
  });

  it("rejects new mobile signup when the shared intake is full despite available IP quota", async () => {
    const { shield, rates } = makeShield();
    rates.consumeMobileIntake.mockResolvedValueOnce({ allowed: false, retryAfter: 17 });
    await expect(shield.verifyForTurnstileBypass(CLEAN_MOBILE_REQ, "signup"))
      .rejects.toMatchObject({ httpStatus: 429, details: { retryAfter: 17 } });
  });

  it.each(["signup", "waitlist", "forgot"] as const)("keeps the shared %s limit after successful device verification", async (bucket) => {
    const verify = vi.fn(async () => true);
    const { shield, rates } = makeShield({ mode: "enforced", verifier: { verify } });
    rates.consumeMobileIntake.mockResolvedValueOnce({ allowed: false, retryAfter: 17 });
    const req = { ...CLEAN_MOBILE_REQ, headers: { "x-client-platform": "mobile", "x-firebase-appcheck": "fixture" } } as unknown as Request;
    await expect(shield.verifyForTurnstileBypass(req, bucket)).rejects.toMatchObject({
      httpStatus: 429, details: { retryAfter: 17 },
    });
    expect(verify).toHaveBeenCalledWith(req, bucket);
    expect(rates.consumeMobileIntake).toHaveBeenCalledWith(bucket);
  });

  it("refuses a proof it accepted before, even while Firebase still calls it unused", async () => {
    const warn = vi.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);
    const { shield, rates } = makeShield({ mode: "enforced", verifier: { verify: async () => true } });
    const req = { ...CLEAN_MOBILE_REQ, headers: { "x-client-platform": "mobile", "x-firebase-appcheck": "fixture" } } as unknown as Request;
    await expect(shield.verifyForTurnstileBypass(req, "login")).resolves.toBe(true);
    rates.consumeProof.mockResolvedValueOnce({ allowed: false, retryAfter: 300 });
    await expect(shield.verifyForTurnstileBypass(req, "login")).rejects.toMatchObject({
      code: ErrorCode.AUTH_TURNSTILE_FAILED, httpStatus: 400,
    });
    expect(rates.consumeProof).toHaveBeenLastCalledWith("fixture");
    expect(warn.mock.calls).toEqual([[{ event: "app_check.refused.replayed" }]]);
    warn.mockRestore();
  });

  it("does not remember a proof that failed verification", async () => {
    const { shield, rates } = makeShield({ mode: "enforced", verifier: { verify: async () => false } });
    const req = { ...CLEAN_MOBILE_REQ, headers: { "x-client-platform": "mobile", "x-firebase-appcheck": "junk" } } as unknown as Request;
    await expect(shield.verifyForTurnstileBypass(req, "login")).rejects.toThrow();
    expect(rates.consumeProof).not.toHaveBeenCalled();
  });

  it("throws 429 TOO_MANY_REQUESTS when strict mobile request exceeds mobile IP rate limit", async () => {
    const { shield } = makeShield({ allowed: false, retryAfter: 42 });
    const turnstile = makeTurnstileProd();

    await expect(
      verifyHumanChallenge(turnstile, shield, undefined, "waitlist", "waitlist", CLEAN_MOBILE_REQ),
    ).rejects.toMatchObject({
      code: ErrorCode.TOO_MANY_REQUESTS,
      httpStatus: 429,
      details: { retryAfter: 42 },
    });
  });

  it("logs a phone without a proof when it is refused, and only then", async () => {
    const warn = vi.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);
    await makeShield().shield.verifyForTurnstileBypass(CLEAN_MOBILE_REQ, "login");
    expect(warn).not.toHaveBeenCalled();
    await expect(makeShield({ mode: "enforced" }).shield.verifyForTurnstileBypass(CLEAN_MOBILE_REQ, "login")).rejects.toThrow();
    expect(warn.mock.calls).toEqual([[{ event: "app_check.refused.missing" }]]);
    warn.mockRestore();
  });

  it("fails closed in enforced attestation mode without header or valid verifier", async () => {
    const { shield: noHeader } = makeShield({ mode: "enforced", verifier: { verify: async () => true } });
    await expect(noHeader.verifyForTurnstileBypass(CLEAN_MOBILE_REQ, "signup")).rejects.toMatchObject({
      code: ErrorCode.AUTH_TURNSTILE_FAILED,
      httpStatus: 400,
    });

    const reqWithAttest = {
      ...CLEAN_MOBILE_REQ,
      headers: { "x-client-platform": "mobile", "x-firebase-appcheck": "attest-token" },
    } as unknown as Request;
    const { shield: noVerifier } = makeShield({ mode: "enforced" });
    await expect(noVerifier.verifyForTurnstileBypass(reqWithAttest, "signup")).rejects.toMatchObject({
      code: ErrorCode.AUTH_TURNSTILE_FAILED,
      httpStatus: 400,
    });

    const { shield: valid } = makeShield({ mode: "enforced", verifier: { verify: async () => true } });
    await expect(valid.verifyForTurnstileBypass(reqWithAttest, "signup")).resolves.toBe(true);
  });
});
