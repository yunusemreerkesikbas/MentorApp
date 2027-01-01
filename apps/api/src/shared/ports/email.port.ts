/**
 * Email port (§8) — Resend adapter behind it (transactional).
 * Usage: verification, password reset, invoice notice, dunning, trial reminder.
 */
export const EMAIL_PORT = Symbol("EMAIL_PORT");

/** The daily sending quota is used up; nothing can be sent before `resetsAt`. */
export class EmailQuotaExhaustedError extends Error {
  constructor(readonly resetsAt: Date) {
    super("Resend daily budget exhausted");
  }
}

export interface EmailPort {
  sendTransactional(input: {
    to: string;
    template: string;
    variables?: Record<string, unknown>;
  }): Promise<void>;
}
