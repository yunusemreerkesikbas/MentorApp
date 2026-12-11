/**
 * Sentry settings for the mobile app (owner decisions 2026-12-06): errors only, no performance traces,
 * no default PII. No DSN, or a development bundle, keeps crash reporting off.
 */
export interface CrashReportingOptions {
  dsn: string;
  environment: string;
  sendDefaultPii: false;
}

export function crashReportingOptions(
  dsn: string | undefined,
  appEnv: string,
  isDev: boolean,
): CrashReportingOptions | null {
  const value = dsn?.trim();
  if (!value || isDev) return null;
  return { dsn: value, environment: appEnv, sendDefaultPii: false };
}

/** Only the account id goes with a report, so a support request can be matched to its crash. */
export function crashReportingUser(user: { id: string } | null): { id: string } | null {
  return user ? { id: user.id } : null;
}
