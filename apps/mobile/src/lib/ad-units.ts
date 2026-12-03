export type AdSlot =
  | "rewarded"
  | "article_end"
  | "knowledge_index"
  | "question_end"
  | "announcement_end"
  | "community_overview";

/** Production uses the configured unit (or none); every other build gets Google's test units only. */
export function resolveAdUnitId(
  slot: AdSlot,
  os: "ios" | "android",
  appEnv: string,
  units: Partial<Record<string, string>>,
  testIds: { banner: string; rewarded: string },
): string | null {
  if (appEnv === "production") return units[`${slot}_${os}`] ?? null;
  return slot === "rewarded" ? testIds.rewarded : testIds.banner;
}
