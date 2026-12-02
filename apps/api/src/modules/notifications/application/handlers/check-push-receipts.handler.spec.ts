import { describe, expect, it, vi } from "vitest";
import { CheckPushReceiptsHandler } from "./check-push-receipts.handler";

const userId = "10000000-0000-4000-8000-000000000001";
const db = { transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) => fn({ execute: vi.fn() })) };

describe("CheckPushReceiptsHandler", () => {
  it("drops only tokens whose receipt says DeviceNotRegistered", async () => {
    const getReceipts = vi.fn().mockResolvedValue(new Map([
      ["t-gone", { status: "error", error: "DeviceNotRegistered" }],
      ["t-ok", { status: "ok" }],
      ["t-big", { status: "error", error: "MessageTooBig" }],
    ]));
    const deleteByToken = vi.fn();
    const handler = new CheckPushReceiptsHandler(db as never, { getReceipts } as never, { deleteByToken } as never);

    await handler.handle({
      userId,
      tickets: [
        { token: "gone", ticketId: "t-gone" },
        { token: "ok", ticketId: "t-ok" },
        { token: "big", ticketId: "t-big" },
        { token: "pending", ticketId: "t-pending" },
      ],
    });

    expect(getReceipts).toHaveBeenCalledWith(["t-gone", "t-ok", "t-big", "t-pending"]);
    expect(deleteByToken).toHaveBeenCalledOnce();
    expect(deleteByToken).toHaveBeenCalledWith(expect.anything(), userId, "gone");
  });
});
