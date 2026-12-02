import { Body, Controller, Get, Headers, HttpCode, Post } from "@nestjs/common";
import { ApiBearerAuth, ApiOkResponse, ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import type {
  CheckoutSession,
  PlanDto,
  PromotionOffersView,
  SubscriptionView,
} from "@mentor/types";
import { promotionOffersSchema } from "@mentor/validation";
import { CurrentUser, type RequestUser } from "../../../common/auth/current-user";
import { Public } from "../../../common/auth/public.decorator";
import { createZodDto } from "../../../common/validation/zod-dto";
import { UsersService } from "../../identity/application/users.service";
import {
  SubscriptionsService,
  type CheckoutUser,
} from "../application/subscriptions.service";
import { StoreSubscriptionsService } from "../application/store-subscriptions.service";

import { CheckoutDto, SubscriptionViewResponseDto } from "./subscription.dto";
class PromotionOffersDto extends createZodDto(promotionOffersSchema) {}

@ApiTags("payments")
@Controller()
export class SubscriptionsController {
  constructor(
    private readonly subscriptions: SubscriptionsService,
    private readonly users: UsersService,
    private readonly store: StoreSubscriptionsService,
  ) {}

  /** Public plan catalog (VAT-inclusive prices; PLACEHOLDER until Phase-0 research). */
  @Public()
  @Get("plans")
  listPlans(): Promise<PlanDto[]> {
    return this.subscriptions.listPlans();
  }

  @ApiBearerAuth()
  @Get("subscription")
  @ApiOkResponse({ type: SubscriptionViewResponseDto })
  getMine(@CurrentUser() user: RequestUser): Promise<SubscriptionView> {
    return this.subscriptions.getView(user.id, user.roles);
  }

  /**
   * Per-plan price after promotions. Omit `code` for the automatically applied offer; send one to
   * try a coupon. POST, not GET: a coupon attempt does not belong in a URL or a proxy cache.
   *
   * ponytail: route throttle only. Add a per-user failed-attempt lockout if the logs ever show
   * someone walking the code space — public campaign codes are meant to be shared, and the real
   * abuse ceiling is `max_redemptions`, not secrecy.
   */
  @ApiBearerAuth()
  @Post("subscription/offers")
  @HttpCode(200)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  async offers(
    @CurrentUser() user: RequestUser,
    @Body() dto: PromotionOffersDto,
    @Headers("accept-language") acceptLanguage?: string,
  ): Promise<PromotionOffersView> {
    return this.subscriptions.resolveOffers(
      await this.checkoutUser(user),
      dto.code,
      acceptLanguage?.toLowerCase().startsWith("en") ? "en" : "tr",
    );
  }

  @ApiBearerAuth()
  @Post("subscription/checkout")
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async checkout(
    @CurrentUser() user: RequestUser,
    @Body() dto: CheckoutDto,
  ): Promise<CheckoutSession> {
    return this.subscriptions.checkout(await this.checkoutUser(user), dto.planId, dto.code, dto.useTrial);
  }

  /** Email + signup date come from identity's public service (cross-module rule §AGENTS-2). */
  private async checkoutUser(user: RequestUser): Promise<CheckoutUser> {
    const me = await this.users.getMe(user.id);
    return {
      id: user.id,
      email: me.email,
      createdAt: new Date(me.createdAt),
      orgId: user.orgId,
    };
  }

  @ApiBearerAuth()
  @Post("subscription/cancel")
  @ApiOkResponse({ type: SubscriptionViewResponseDto })
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  cancel(@CurrentUser() user: RequestUser): Promise<SubscriptionView> {
    return this.subscriptions.cancel(user.id, user.roles);
  }

  /**
   * The app calls this right after a store purchase or a restore: the server re-reads the buyer from
   * RevenueCat and answers with the updated view, without waiting for the webhook.
   *
   * 30 a minute: back from the store's own sheet the app asks every 3 s for up to 90 s (the store
   * tells RevenueCat 5–15 s late), beside its 15 s poll and the sync on resume.
   */
  @ApiBearerAuth()
  @Post("subscription/store/sync")
  @ApiOkResponse({ type: SubscriptionViewResponseDto })
  @HttpCode(200)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  async syncStore(@CurrentUser() user: RequestUser): Promise<SubscriptionView> {
    await this.store.syncUser(user.id);
    return this.subscriptions.getView(user.id, user.roles);
  }
}
