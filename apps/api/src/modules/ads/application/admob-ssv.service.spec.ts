import { HttpStatus } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import { DomainError } from "../../../common/errors/domain-error";
import { ErrorCode } from "../../../common/errors/error-code";
import { AdmobSsvService } from "./admob-ssv.service";

const SESSION = "11111111-1111-4111-8111-111111111111";
const USER = "22222222-2222-4222-8222-222222222222";

vi.mock("../domain/admob-ssv", () => ({
  parseAdmobSsv: () => ({
    message: "m", signature: "s", keyId: "1", adUnit: "123", customData: SESSION, userId: USER, transactionId: "t1",
  }),
  verifyAdmobSignature: () => true,
  parseAllowedRewardedUnits: () => ["123"],
}));

describe("AdmobSsvService.settle", () => {
  it("expires the session when the reservation runs out between the two expiry checks", async () => {
    const tx = {};
    const repo = {
      withServiceTx: (fn: (t: unknown) => Promise<unknown>) => fn(tx),
      acquireUserLock: vi.fn(),
      findOwned: vi.fn().mockResolvedValue({
        proofType: "SSV", status: "CREATED", expiresAt: new Date(Date.now() + 60_000), providerTransactionId: null,
      }),
      setStatus: vi.fn(),
      markRewarded: vi.fn(),
    };
    const economy = {
      settleCoinGrantInServiceTx: vi.fn().mockRejectedValue(new DomainError(ErrorCode.BAD_REQUEST, HttpStatus.GONE)),
    };
    const service = new AdmobSsvService(
      repo as never,
      { publicKeyPem: async () => "PEM" } as never,
      economy as never,
      { get: () => "123" } as never,
    );

    await expect(service.settle("q")).rejects.toMatchObject({ code: ErrorCode.ADS_SSV_REJECTED, httpStatus: 400 });
    expect(repo.setStatus).toHaveBeenCalledWith(SESSION, "CREATED", "EXPIRED", tx, "SESSION_EXPIRED");
    expect(repo.markRewarded).not.toHaveBeenCalled();
  });
});
