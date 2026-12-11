import { HttpStatus } from "@nestjs/common";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DomainError } from "../../../common/errors/domain-error";
import { ErrorCode } from "../../../common/errors/error-code";
import { AdmobSsvService } from "./admob-ssv.service";

const SESSION = "11111111-1111-4111-8111-111111111111";
const USER = "22222222-2222-4222-8222-222222222222";

const domain = vi.hoisted(() => ({
  callback: {} as Record<string, string>,
  signed: true,
}));

vi.mock("../domain/admob-ssv", () => ({
  parseAdmobSsv: () => domain.callback,
  verifyAdmobSignature: () => domain.signed,
  parseAllowedRewardedUnits: () => ["123"],
}));

function repoWith(session: object | null) {
  const tx = {};
  return {
    tx,
    withServiceTx: vi.fn((fn: (t: unknown) => Promise<unknown>) => fn(tx)),
    acquireUserLock: vi.fn(),
    findOwned: vi.fn().mockResolvedValue(session),
    setStatus: vi.fn(),
    markRewarded: vi.fn(),
  };
}

function serviceWith(repo: ReturnType<typeof repoWith>, economy: object = {}) {
  return new AdmobSsvService(
    repo as never,
    { publicKeyPem: async () => "PEM" } as never,
    economy as never,
    { get: () => "123" } as never,
  );
}

describe("AdmobSsvService.settle", () => {
  beforeEach(() => {
    domain.signed = true;
    domain.callback = {
      message: "m", signature: "s", keyId: "1", adUnit: "123", customData: SESSION, userId: USER, transactionId: "t1",
    };
  });

  it("expires the session when the reservation runs out between the two expiry checks", async () => {
    const repo = repoWith({
      proofType: "SSV", status: "CREATED", expiresAt: new Date(Date.now() + 60_000), providerTransactionId: null,
    });
    const economy = {
      settleCoinGrantInServiceTx: vi.fn().mockRejectedValue(new DomainError(ErrorCode.BAD_REQUEST, HttpStatus.GONE)),
    };

    await expect(serviceWith(repo, economy).settle("q"))
      .rejects.toMatchObject({ code: ErrorCode.ADS_SSV_REJECTED, httpStatus: 400 });
    expect(repo.setStatus).toHaveBeenCalledWith(SESSION, "CREATED", "EXPIRED", repo.tx, "SESSION_EXPIRED");
    expect(repo.markRewarded).not.toHaveBeenCalled();
  });

  it.each([
    ["no user or session (AdMob's Verify URL probe)", { customData: "", userId: "" }],
    ["values our app never sets", { customData: "SAMPLE_CUSTOM_DATA_STRING", userId: "1234567" }],
  ])("answers a signed callback with %s without touching a session", async (_label, ids) => {
    domain.callback = { ...domain.callback, ...ids, adUnit: "9999" };
    const repo = repoWith(null);

    await expect(serviceWith(repo).settle("q")).resolves.toBe("IGNORED");
    expect(repo.withServiceTx).not.toHaveBeenCalled();
  });

  it("still refuses an unsigned callback without our ids", async () => {
    domain.callback = { ...domain.callback, customData: "", userId: "" };
    domain.signed = false;
    const repo = repoWith(null);

    await expect(serviceWith(repo).settle("q"))
      .rejects.toMatchObject({ code: ErrorCode.ADS_SSV_REJECTED, httpStatus: 400 });
    expect(repo.withServiceTx).not.toHaveBeenCalled();
  });
});
