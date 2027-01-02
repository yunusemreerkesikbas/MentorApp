import { Inject, Injectable } from "@nestjs/common";
import { sql } from "drizzle-orm";
import { ConfigRegistryService } from "../../../common/config/config-registry.service";
import { DRIZZLE } from "../../../database/database.constants";
import type { Database } from "../../../database/drizzle";
import { withServiceContext } from "../../../database/rls";
import { EmailQuotaExhaustedError } from "../../ports/email.port";
import { EmailTemplate } from "../../notifications/constants";

/** Charge each outbound attempt before dispatch, including retries with uncertain delivery. */
@Injectable()
export class ResendBudgetService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    private readonly registry: ConfigRegistryService,
  ) {}

  async reserve(template: string): Promise<void> {
    // Read before the query: a refusal just before midnight must not point past the day that follows.
    const now = new Date();
    const resetsAt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
    const [totalLimit, reserve] = await Promise.all([
      this.registry.get("notifications.email.resend_daily_limit"),
      this.registry.get("notifications.email.recovery_daily_reserve"),
    ]);
    const generalLimit = Math.max(0, totalLimit - reserve);
    const general = template === EmailTemplate.RESET_PASSWORD ? 0 : 1;
    if (totalLimit === 0 || general > generalLimit) throw new EmailQuotaExhaustedError(resetsAt);

    const result = await withServiceContext(this.db, (tx) => tx.execute(sql`
      INSERT INTO notification_resend_daily_usage AS usage (day, attempts, general_attempts)
      VALUES ((statement_timestamp() AT TIME ZONE 'UTC')::date, 1, ${general})
      ON CONFLICT (day) DO UPDATE SET
        attempts = usage.attempts + 1,
        general_attempts = usage.general_attempts + EXCLUDED.general_attempts
      WHERE usage.attempts < ${totalLimit}
        AND (EXCLUDED.general_attempts = 0 OR usage.general_attempts < ${generalLimit})
      RETURNING day`));
    if (result.rows.length === 0) throw new EmailQuotaExhaustedError(resetsAt);
  }
}
