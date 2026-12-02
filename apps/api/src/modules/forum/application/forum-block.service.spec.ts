import { HttpStatus } from "@nestjs/common";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ForumBlockService } from "./forum-block.service";

const ME = "11111111-1111-4111-8111-111111111111";
const THEM = "22222222-2222-4222-8222-222222222222";
const blocks = { add: vi.fn(), remove: vi.fn(), list: vi.fn() };
const storage = { getPublicUrl: vi.fn((key: string) => `https://cdn.test/${key}`) };
const service = () => new ForumBlockService(blocks as never, storage as never);

describe("ForumBlockService", () => {
  beforeEach(() => vi.clearAllMocks());

  it("refuses to block yourself", async () => {
    await expect(service().block(ME, ME)).rejects.toMatchObject({ httpStatus: HttpStatus.BAD_REQUEST });
    expect(blocks.add).not.toHaveBeenCalled();
  });

  it("answers 404 for a member that does not exist", async () => {
    blocks.add.mockRejectedValue(Object.assign(new Error("fk"), { cause: { code: "23503" } }));
    await expect(service().block(ME, THEM)).rejects.toMatchObject({ httpStatus: HttpStatus.NOT_FOUND });
  });

  it("lists blocked members with public avatar urls", async () => {
    blocks.list.mockResolvedValue([
      { userId: THEM, displayName: "Ada", username: "ada", avatarStorageKey: "a.png" },
      { userId: ME, displayName: "", username: null, avatarStorageKey: null },
    ]);
    expect(await service().list(ME)).toEqual([
      { userId: THEM, displayName: "Ada", username: "ada", avatarUrl: "https://cdn.test/a.png" },
      { userId: ME, displayName: "", username: null, avatarUrl: null },
    ]);
  });
});
