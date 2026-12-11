import { HttpStatus, Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Env } from "../../../config/env.validation";
import { DomainError } from "../../../common/errors/domain-error";
import { ErrorCode } from "../../../common/errors/error-code";
import type { RevenueCatSubscriber } from "../domain/store-subscription";

const TIMEOUT_MS = 10_000;

/**
 * RevenueCat REST v1, read-only: the customer snapshot a webhook or the app's sync asks for.
 * `GET /v1/subscribers/{id}` creates an empty customer when none exists, which is harmless here:
 * we only ever ask for ids of our own users.
 */
@Injectable()
export class RevenueCatClient {
  private readonly logger = new Logger(RevenueCatClient.name);

  constructor(private readonly config: ConfigService<Env, true>) {}

  get configured(): boolean {
    return Boolean(this.config.get("REVENUECAT_SECRET_API_KEY", { infer: true }));
  }

  async getSubscriber(appUserId: string): Promise<RevenueCatSubscriber> {
    const key = this.config.get("REVENUECAT_SECRET_API_KEY", { infer: true });
    if (!key) throw new DomainError(ErrorCode.PAYMENT_DISABLED, HttpStatus.SERVICE_UNAVAILABLE);
    const base = this.config.get("REVENUECAT_API_BASE_URL", { infer: true });
    let res: Response;
    try {
      res = await fetch(`${base}/v1/subscribers/${encodeURIComponent(appUserId)}`, {
        headers: { Authorization: `Bearer ${key}`, Accept: "application/json" },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (err) {
      this.logger.error(`RevenueCat unreachable: ${String(err)}`);
      throw new DomainError(ErrorCode.PAYMENT_PROVIDER_ERROR, HttpStatus.BAD_GATEWAY);
    }
    if (!res.ok) {
      this.logger.error(`RevenueCat GET subscriber answered ${res.status}`);
      throw new DomainError(ErrorCode.PAYMENT_PROVIDER_ERROR, HttpStatus.BAD_GATEWAY);
    }
    const body = (await res.json()) as { subscriber?: Partial<RevenueCatSubscriber> };
    return {
      entitlements: body.subscriber?.entitlements ?? {},
      subscriptions: body.subscriber?.subscriptions ?? {},
    };
  }
}
