import { Body, Controller, Headers, HttpCode, Post } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { Public } from "../../../common/auth/public.decorator";
import { StoreSubscriptionsService } from "../application/store-subscriptions.service";

/**
 * RevenueCat webhook receiver (App Store / Google Play purchases). Public, authenticated by the
 * shared `Authorization` value set on the integration. Any non-200 makes RevenueCat retry (5 times
 * over ~80 minutes); a replayed event id is acknowledged without being applied again.
 */
@ApiTags("payments")
@Public()
@Controller("webhooks")
export class StoreWebhookController {
  constructor(private readonly store: StoreSubscriptionsService) {}

  @Post("revenuecat")
  @HttpCode(200)
  handle(
    @Headers("authorization") authorization: string | undefined,
    @Body() body: unknown,
  ): Promise<{ received: true; duplicate: boolean }> {
    return this.store.handleWebhook(authorization, body);
  }
}
