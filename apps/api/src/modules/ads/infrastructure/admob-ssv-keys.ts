import { Injectable, Logger } from "@nestjs/common";

const KEYS_URL = "https://www.gstatic.com/admob/reward/verifier-keys.json";
const REFETCH_AFTER_SUCCESS_MS = 60_000;
const RETRY_AFTER_FAILURE_MS = 5_000;
const FETCH_TIMEOUT_MS = 5_000;

@Injectable()
export class AdmobSsvKeys {
  private readonly logger = new Logger(AdmobSsvKeys.name);
  private readonly cache = new Map<string, string>();
  private nextFetchAt = 0;
  private inflight: Promise<void> | null = null;

  async publicKeyPem(keyId: string): Promise<string | null> {
    const cached = this.cache.get(keyId);
    if (cached) return cached;
    if (this.inflight) {
      await this.inflight;
      return this.cache.get(keyId) ?? null;
    }
    if (Date.now() < this.nextFetchAt) return null;
    this.inflight = this.refresh().finally(() => {
      this.inflight = null;
    });
    await this.inflight;
    return this.cache.get(keyId) ?? null;
  }

  private async refresh(): Promise<void> {
    try {
      const response = await fetch(KEYS_URL, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
      if (!response.ok) {
        this.nextFetchAt = Date.now() + RETRY_AFTER_FAILURE_MS;
        this.logger.warn(`AdMob verifier keys fetch failed (status ${response.status})`);
        return;
      }
      const body = (await response.json()) as { keys?: Array<{ keyId?: number | string; pem?: string }> };
      for (const key of body.keys ?? []) {
        if (key.keyId !== undefined && typeof key.pem === "string" && key.pem) this.cache.set(String(key.keyId), key.pem);
      }
      this.nextFetchAt = Date.now() + REFETCH_AFTER_SUCCESS_MS;
    } catch (error) {
      this.nextFetchAt = Date.now() + RETRY_AFTER_FAILURE_MS;
      this.logger.warn(`AdMob verifier keys fetch failed (${error instanceof Error ? error.name : "unknown error"})`);
    }
  }
}
