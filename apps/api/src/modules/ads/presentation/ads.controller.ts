import { Body, Controller, Get, Headers, Param, ParseUUIDPipe, Post, Query, Req } from "@nestjs/common";
import type { Request } from "express";
import { SkipThrottle, Throttle } from "@nestjs/throttler";
import { ApiBearerAuth, ApiParam, ApiTags } from "@nestjs/swagger";
import { ExamType } from "@mentor/types";
import { CurrentUser, type RequestUser } from "../../../common/auth/current-user";
import { Public } from "../../../common/auth/public.decorator";
import { IdempotencyKey } from "../../../common/http/idempotency-key.decorator";
import { adClientFromHeader } from "../domain/ad-policy";
import { AdmobSsvService } from "../application/admob-ssv.service";
import { AdsService } from "../application/ads.service";
import {
  AdPlacementParamsDto,
  AdPlacementQueryDto,
  CreateAdRewardSessionDto,
} from "./ads.dto";

@ApiTags("ads")
@Controller("ads")
export class AdsController {
  constructor(
    private readonly ads: AdsService,
    private readonly ssv: AdmobSsvService,
  ) {}

  @Public()
  @Get("public/placements/:placementId")
  @ApiParam({ name: "placementId", type: String })
  publicPlacement(
    @Param() params: AdPlacementParamsDto,
    @Query() query: AdPlacementQueryDto,
    @Headers("cf-ipcountry") countryCode?: string,
  ) {
    return this.ads.getPublicPlacement(
      params.placementId,
      query.contentSlug ?? null,
      (query.examType as ExamType | undefined) ?? null,
      countryCode ?? null,
      query.family ? { family: query.family, category: query.category, page: query.page ?? 1 } : undefined,
      query.questionId && query.contentRevision ? { questionId: query.questionId, contentRevision: query.contentRevision } : undefined,
    );
  }

  @ApiBearerAuth()
  @Get("placements/:placementId")
  @ApiParam({ name: "placementId", type: String })
  placement(
    @Param() params: AdPlacementParamsDto,
    @Query() query: AdPlacementQueryDto,
    @CurrentUser() user: RequestUser,
    @Headers("cf-ipcountry") countryCode?: string,
    @Headers("x-client-platform") clientPlatform?: string,
  ) {
    return this.ads.getPlacement(
      params.placementId,
      user.id,
      user.roles,
      query.contentSlug ?? null,
      countryCode ?? null,
      query.family ? { family: query.family, category: query.category, page: query.page ?? 1 } : undefined,
      query.questionId && query.contentRevision ? { questionId: query.questionId, contentRevision: query.contentRevision } : undefined,
      query.contentRevision,
      query.threadId && query.contentRevision ? { threadId: query.threadId, contentRevision: query.contentRevision } : undefined,
      adClientFromHeader(clientPlatform),
    );
  }

  @ApiBearerAuth()
  @Get("reward-offers/:placementId")
  @ApiParam({ name: "placementId", type: String })
  rewardOffer(
    @Param() params: AdPlacementParamsDto,
    @CurrentUser() user: RequestUser,
    @Headers("cf-ipcountry") countryCode?: string,
    @Headers("x-client-platform") clientPlatform?: string,
  ) {
    return this.ads.getRewardOffer(
      params.placementId, user.id, user.roles, countryCode ?? null, adClientFromHeader(clientPlatform),
    );
  }

  @ApiBearerAuth()
  @Throttle({ default: { limit: 6, ttl: 60_000 } })
  @Post("reward-sessions")
  createRewardSession(
    @Body() dto: CreateAdRewardSessionDto,
    @CurrentUser() user: RequestUser,
    // Validated inside the decorator, because a header can be validated nowhere else: a Zod DTO
    // on `@Headers()` is never reached and `@Headers` takes no pipes. See the decorator's comment.
    @IdempotencyKey() idempotencyKey?: string,
    @Headers("cf-ipcountry") countryCode?: string,
  ) {
    return this.ads.createRewardSession(dto.placementId, user, countryCode ?? null, idempotencyKey, dto.platform);
  }

  @ApiBearerAuth()
  @Throttle({ default: { limit: 12, ttl: 60_000 } })
  @Post("reward-sessions/:id/complete")
  complete(@Param("id") id: string, @CurrentUser() user: RequestUser) {
    return this.ads.completeRewardSession(id, user.id);
  }

  @ApiBearerAuth()
  @Post("reward-sessions/:id/close")
  close(@Param("id") id: string, @CurrentUser() user: RequestUser) {
    return this.ads.closeRewardSession(id, user.id);
  }

  /** Google's signed server-side verification callback. Authenticated by its signature, not a session. */
  @Public()
  // Every callback comes from Google's few addresses, so a per-IP limit would refuse real rewards; the signature is the gate.
  @SkipThrottle()
  @Get("admob/ssv")
  async admobSsv(@Req() req: Request) {
    const cut = req.originalUrl.indexOf("?");
    await this.ssv.settle(cut < 0 ? "" : req.originalUrl.slice(cut + 1));
    return { ok: true };
  }

  @ApiBearerAuth()
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Get("reward-sessions/:id")
  @ApiParam({ name: "id", type: String })
  rewardSession(@Param("id", new ParseUUIDPipe()) id: string, @CurrentUser() user: RequestUser) {
    return this.ads.getRewardSession(id, user.id);
  }
}
