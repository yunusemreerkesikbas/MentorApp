import { HttpStatus, Inject, Injectable } from "@nestjs/common";
import type { BlockedUser } from "@mentor/types";
import { DomainError, NotFoundError } from "../../../common/errors/domain-error";
import { ErrorCode } from "../../../common/errors/error-code";
import { STORAGE_PORT, type StoragePort } from "../../../shared/ports/storage.port";
import { ForumBlockRepository } from "../infrastructure/forum-block.repository";

/**
 * A member blocks another in the community (App Store guideline 1.2): the blocked member's threads
 * and replies disappear for the blocker. Reading the filter lives in the forum read policies and
 * ForumDiscoveryRepository; this service only keeps the list. Not behind `forum.enabled`: a list
 * must stay editable while the forum is off.
 */
@Injectable()
export class ForumBlockService {
  constructor(
    private readonly blocks: ForumBlockRepository,
    @Inject(STORAGE_PORT) private readonly storage: StoragePort,
  ) {}

  async block(blockerId: string, blockedId: string): Promise<void> {
    if (blockerId === blockedId) throw new DomainError(ErrorCode.BAD_REQUEST, HttpStatus.BAD_REQUEST);
    try {
      await this.blocks.add(blockerId, blockedId);
    } catch (err) {
      if (isForeignKeyViolation(err)) throw new NotFoundError();
      throw err;
    }
  }

  unblock(blockerId: string, blockedId: string): Promise<void> {
    return this.blocks.remove(blockerId, blockedId);
  }

  async list(blockerId: string): Promise<BlockedUser[]> {
    const rows = await this.blocks.list(blockerId);
    return rows.map((row) => ({
      userId: row.userId,
      displayName: row.displayName,
      username: row.username,
      avatarUrl: row.avatarStorageKey ? this.storage.getPublicUrl(row.avatarStorageKey) : null,
    }));
  }
}

function isForeignKeyViolation(err: unknown): boolean {
  const code = (err as { code?: string; cause?: { code?: string } } | null)?.code
    ?? (err as { cause?: { code?: string } } | null)?.cause?.code;
  return code === "23503";
}
