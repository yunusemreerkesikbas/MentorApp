import { HttpStatus, Injectable } from "@nestjs/common";
import { DomainError } from "../../../common/errors/domain-error";
import { ErrorCode } from "../../../common/errors/error-code";
import { ConfigRegistryService } from "../../../common/config/config-registry.service";
import { AiUsageRepository } from "../infrastructure/ai-usage.repository";
import { AiBudgetReservationRepository } from "../infrastructure/ai-budget-reservation.repository";

/** 1 US cent = 10_000 micro-USD (ai_usage.cost_micros unit). */
const MICROS_PER_CENT = 10_000;
/** Cache the month-to-date spend so the guard doesn't aggregate on every AI request. */
const CACHE_TTL_MS = 30_000;
const RESERVATION_TTL_MS = 2 * 60_000;

export interface AiBudgetStatus {
  /** Monthly cap in micro-USD (0 = no cap). */
  capMicros: number;
  /** Calendar-month-to-date spend in micro-USD. */
  spentMicros: number;
  /** True when a cap is set and month-to-date spend has reached it. */
  exceeded: boolean;
}

/**
 * Global monthly AI budget guard (Â§7). Blocks ALL LLM calls once calendar-month spend reaches the
 * admin-configured cap (`ai.budget.monthly_cap_usd_cents`), auto-recovering when the month rolls
 * over or the cap is raised. Month-to-date spend is cached briefly to avoid a per-request aggregation;
 * the cache is per-instance, so overspend is bounded by (TTL Ã— request rate Ã— instances).
 */
@Injectable()
export class AiBudgetGuard {
  private cache: { spentMicros: number; at: number } | null = null;

  constructor(
    private readonly config: ConfigRegistryService,
    private readonly usage: AiUsageRepository,
    private readonly reservations: AiBudgetReservationRepository,
  ) {}

  /** UTC first-of-month â€” the budget window resets here. */
  private startOfMonth(): Date {
    const now = new Date();
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  }

  private async capMicros(): Promise<number> {
    const cents = await this.config.get("ai.budget.monthly_cap_usd_cents");
    return cents * MICROS_PER_CENT;
  }

  private async spentThisMonth(): Promise<number> {
    const now = Date.now();
    if (this.cache && now - this.cache.at < CACHE_TTL_MS)
      return this.cache.spentMicros;
    const window = await this.usage.windowSince(this.startOfMonth());
    this.cache = { spentMicros: window.costMicros, at: now };
    return window.costMicros;
  }

  /** False only when a cap is set and month-to-date spend has reached it. */
  async isWithinBudget(): Promise<boolean> {
    const capMicros = await this.capMicros();
    if (capMicros <= 0) return true; // 0 = no cap
    return (await this.spentThisMonth()) < capMicros;
  }

  /** Throw AI_BUDGET_EXCEEDED (503) when over budget â€” call before any billable LLM request. */
  async assertWithinBudget(): Promise<void> {
    if (!(await this.isWithinBudget())) {
      throw new DomainError(
        ErrorCode.AI_BUDGET_EXCEEDED,
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
  }

  /** Uncached offer check, including active holds and the configured per-request allowance. */
  async hasCapacity(): Promise<boolean> {
    const capMicros = await this.capMicros();
    if (capMicros <= 0) return true;
    const cents = await this.config.get("ai.budget.reservation_usd_cents");
    return this.reservations.hasCapacity({
      capMicros,
      amountMicros: cents * MICROS_PER_CENT,
      windowStart: this.startOfMonth(),
    });
  }

  /** Atomically holds a conservative allowance so concurrent calls cannot all pass the same cap. */
  async acquire(lifetime: "short" | "billing-month" = "short"): Promise<string | null> {
    const capMicros = await this.capMicros();
    if (capMicros <= 0) return null;
    const reservationCents = await this.config.get(
      "ai.budget.reservation_usd_cents",
    );
    const windowStart = this.startOfMonth();
    const expiresAt = lifetime === "billing-month"
      ? new Date(Date.UTC(windowStart.getUTCFullYear(), windowStart.getUTCMonth() + 1, 1))
      : new Date(Date.now() + RESERVATION_TTL_MS);
    const id = await this.reservations.reserveIfAvailable({
      capMicros,
      amountMicros: reservationCents * MICROS_PER_CENT,
      windowStart,
      expiresAt,
    });
    if (!id) {
      throw new DomainError(
        ErrorCode.AI_BUDGET_EXCEEDED,
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
    return id;
  }

  async recordInterruptedCost(id: string | null, amountMicros: number): Promise<void> {
    if (id) await this.reservations.setAmount(id, amountMicros);
  }

  async release(id: string | null | undefined): Promise<void> {
    if (id) await this.reservations.release(id);
  }

  /** Budget snapshot for the admin cost dashboard banner. */
  async getStatus(): Promise<AiBudgetStatus> {
    const capMicros = await this.capMicros();
    const spentMicros = await this.spentThisMonth();
    return {
      capMicros,
      spentMicros,
      exceeded: capMicros > 0 && spentMicros >= capMicros,
    };
  }
}
