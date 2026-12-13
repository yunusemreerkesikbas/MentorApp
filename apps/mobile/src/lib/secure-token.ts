/**
 * Hardware-backed refresh token storage adapter (`expo-secure-store`).
 * Access tokens NEVER touch storage (in-memory only).
 * Refresh tokens live exclusively in iOS Keychain / Android EncryptedSharedPreferences.
 */
export const REFRESH_TOKEN_STORAGE_KEY = "mentor.auth.refresh_token.v1" as const;

/** Reads that may fail before the token counts as lost; the retry screen offers no way to sign in. */
const MAX_FAILED_READS = 3;

export interface SecureTokenStorePort {
  /** Rejects when storage cannot be read right now: null means signed out and deletes the token. */
  getRefreshToken(): Promise<string | null>;
  setRefreshToken(token: string): Promise<void>;
  clearRefreshToken(): Promise<void>;
}

/** In-memory cache of the refresh token so synchronous `getRefreshToken()` in `@mentor/api-client` works. */
let cachedRefreshToken: string | null = null;

export function getCachedRefreshToken(): string | null {
  return cachedRefreshToken;
}

export function createSecureTokenStore(driver: {
  getItemAsync: (key: string) => Promise<string | null>;
  setItemAsync: (key: string, value: string) => Promise<void>;
  deleteItemAsync: (key: string) => Promise<void>;
}): SecureTokenStorePort {
  let hydrated = false;
  let failedReads = 0;
  let lastWrite = Promise.resolve();

  function writeInOrder(write: () => Promise<void>) {
    const pending = lastWrite.then(write);
    lastWrite = pending.catch(() => {});
    return pending;
  }

  return {
    async getRefreshToken(): Promise<string | null> {
      if (hydrated) return cachedRefreshToken;
      const value = await driver.getItemAsync(REFRESH_TOKEN_STORAGE_KEY).catch((error: unknown) => {
        if (!hydrated && ++failedReads < MAX_FAILED_READS) throw error;
        return null;
      });
      if (!hydrated) {
        cachedRefreshToken = value;
        hydrated = true;
      }
      return cachedRefreshToken;
    },
    async setRefreshToken(token: string): Promise<void> {
      hydrated = true;
      cachedRefreshToken = token;
      await writeInOrder(() => driver.setItemAsync(REFRESH_TOKEN_STORAGE_KEY, token));
    },
    async clearRefreshToken(): Promise<void> {
      hydrated = true;
      cachedRefreshToken = null;
      await writeInOrder(() => driver.deleteItemAsync(REFRESH_TOKEN_STORAGE_KEY)).catch(() => {});
    },
  };
}
