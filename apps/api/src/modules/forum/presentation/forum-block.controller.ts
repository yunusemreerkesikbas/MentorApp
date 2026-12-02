import { Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Put } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import type { BlockedUser } from "@mentor/types";
import { CurrentUser, type RequestUser } from "../../../common/auth/current-user";
import { ForumBlockService } from "../application/forum-block.service";

/** The viewer's community block list. PUT/DELETE on the member's id are idempotent. */
@ApiTags("forum")
@ApiBearerAuth()
@Controller("forum/blocks")
export class ForumBlockController {
  constructor(private readonly blocks: ForumBlockService) {}

  @Get()
  list(@CurrentUser() user: RequestUser): Promise<BlockedUser[]> {
    return this.blocks.list(user.id);
  }

  @Put(":userId")
  @HttpCode(204)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  block(@CurrentUser() user: RequestUser, @Param("userId", ParseUUIDPipe) userId: string): Promise<void> {
    return this.blocks.block(user.id, userId);
  }

  @Delete(":userId")
  @HttpCode(204)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  unblock(@CurrentUser() user: RequestUser, @Param("userId", ParseUUIDPipe) userId: string): Promise<void> {
    return this.blocks.unblock(user.id, userId);
  }
}
