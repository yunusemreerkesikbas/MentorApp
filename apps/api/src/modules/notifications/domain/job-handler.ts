/** Handler function registered by name on the job runner. Must be idempotent. */
export type JobHandler = (payload: unknown) => Promise<void>;

/** Thrown by a handler that knows when a retry can work. It uses up an attempt like any other failure. */
export class RetryLaterError extends Error {
  constructor(message: string, readonly retryAt: Date) {
    super(message);
  }
}
