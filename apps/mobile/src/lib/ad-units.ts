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

export type BannerContext =
  | { placement: "knowledge.article.end"; contentSlug?: string }
  | { placement: "knowledge.index"; family?: string; category?: string; page?: number }
  | { placement: "community.question.end"; questionId?: string; contentRevision?: string }
  | { placement: "community.announcement.end"; threadId?: string; contentRevision?: string }
  | { placement: "community.overview"; contentRevision?: string };

/** Query params of the placement request (same names as the web's); null while a required field is missing. */
export function bannerParams(ctx: BannerContext): Record<string, string> | null {
  switch (ctx.placement) {
    case "knowledge.article.end":
      return ctx.contentSlug ? { contentSlug: ctx.contentSlug } : null;
    case "knowledge.index": {
      const params: Record<string, string> = {};
      if (ctx.family) {
        params.family = ctx.family;
        params.page = String(ctx.page ?? 1);
        if (ctx.category) params.category = ctx.category;
      }
      return params;
    }
    case "community.question.end":
      return ctx.questionId && ctx.contentRevision
        ? { questionId: ctx.questionId, contentRevision: ctx.contentRevision }
        : null;
    case "community.announcement.end":
      return ctx.threadId && ctx.contentRevision
        ? { threadId: ctx.threadId, contentRevision: ctx.contentRevision }
        : null;
    case "community.overview":
      return ctx.contentRevision ? { contentRevision: ctx.contentRevision } : null;
  }
}
