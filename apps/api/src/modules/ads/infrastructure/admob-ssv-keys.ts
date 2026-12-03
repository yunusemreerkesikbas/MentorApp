import { Injectable, Logger } from "@nestjs/common";

const KEYS_URL = "https://www.gstatic.com/admob/reward/verifier-keys.json";
const REFETCH_MIN_INTERVAL_MS = 60_000;
const FETCH_TIMEOUT_MS = 5_000;

@Injectable()
export class AdmobSsvKeys {
  private readonly logger = new Logger(AdmobSsvKeys.name);
  private readonly cache = new Map<string, string>();
  private lastFetchAt = 0;

  async publicKeyPem(keyId: string): Promise<string | null> {
    const cached = this.cache.get(keyId);
    if (cached) return cached;
    const now = Date.now();
    if (this.lastFetchAt && now - this.lastFetchAt < REFETCH_MIN_INTERVAL_MS) return null;
    this.lastFetchAt = now;
    await this.refresh();
    return this.cache.get(keyId) ?? null;
  }

  private async refresh(): Promise<void> {
    try {
      const response = await fetch(KEYS_URL, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
      if (!response.ok) {
        this.logger.warn(`AdMob verifier keys fetch failed (status ${response.status})`);
        return;
      }
      const body = (await response.json()) as { keys?: Array<{ keyId?: number | string; pem?: string }> };
      for (const key of body.keys ?? []) {
        if (key.keyId !== undefined && typeof key.pem === "string" && key.pem) this.cache.set(String(key.keyId), key.pem);
      }
    } catch (error) {
      this.logger.warn(`AdMob verifier keys fetch failed (${error instanceof Error ? error.name : "unknown error"})`);
    }
  }
}
