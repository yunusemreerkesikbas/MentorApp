import * as Sentry from "@sentry/react-native";
import Constants from "expo-constants";
import type { ComponentType } from "react";
import { crashReportingOptions, crashReportingUser } from "./crash-reporting-options.js";

// The DSN is inlined at bundle time from the EAS environment, so an OTA update carries its own.
const options = crashReportingOptions(
  process.env.EXPO_PUBLIC_SENTRY_DSN,
  (Constants.expoConfig?.extra as { appEnv?: string } | undefined)?.appEnv ?? "development",
  __DEV__,
);

/** Once, at module scope of the root layout, so a crash during the first render is reported too. */
export function initCrashReporting(): void {
  if (options) Sentry.init(options);
}

/** The root component, wrapped for touch breadcrumbs only when reporting is on. */
export function withCrashReporting(Root: ComponentType<Record<string, unknown>>): ComponentType<Record<string, unknown>> {
  return options ? Sentry.wrap(Root) : Root;
}

/** For an error the app recovers from, so it never reaches the crash handler. */
export function reportHandledError(error: unknown): void {
  if (options) Sentry.captureException(error);
}

export function setCrashReportingUser(user: { id: string } | null): void {
  if (options) Sentry.setUser(crashReportingUser(user));
}
