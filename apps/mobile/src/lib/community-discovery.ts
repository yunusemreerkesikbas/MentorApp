import type { ForumFeedScope, ForumFeedSort, ForumSearchView } from "@mentor/types";

export type CommunityFeedRank = "featured" | "recent" | "top" | "following";
export type CommunityFeedContent = "all" | "posts" | "questions" | "waiting";
export type CommunityFeedFilter = { rank: CommunityFeedRank; content: CommunityFeedContent; tag: string | null };
export type CommunitySearchGroup = "all" | keyof ForumSearchView;

const feedRanking: Record<CommunityFeedRank, { scope: ForumFeedScope; sort: ForumFeedSort }> = {
  featured: { scope: "relevant", sort: "trending" },
  recent: { scope: "relevant", sort: "recent" },
  top: { scope: "relevant", sort: "top" },
  following: { scope: "following", sort: "recent" },
};

export const DEFAULT_FEED_FILTER: CommunityFeedFilter = { rank: "featured", content: "all", tag: null };

export function isDefaultFeed({ rank, content, tag }: CommunityFeedFilter): boolean {
  return rank === DEFAULT_FEED_FILTER.rank && content === DEFAULT_FEED_FILTER.content && tag === null;
}

export const COMMUNITY_TABS = ["feed", "tables", "league"] as const;
export type CommunityTab = (typeof COMMUNITY_TABS)[number];

export function communityTabAt(x: number, width: number): CommunityTab {
  const index = Math.round(x / width);
  return COMMUNITY_TABS[Math.min(Math.max(0, index), COMMUNITY_TABS.length - 1)] ?? "feed";
}

export function communityFeedQuery(rank: CommunityFeedRank, content: CommunityFeedContent, tag: string | null) {
  const contentType = content === "waiting" ? "questions" : content;
  return {
    ...feedRanking[rank],
    ...(tag ? { tag } : {}),
    ...(contentType !== "all" ? { contentType } : {}),
    ...(content === "waiting" ? { unanswered: true } : {}),
  };
}

export function normalizeCommunityRecentSearches(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const searches: string[] = [];
  for (const item of value) {
    if (typeof item !== "string") continue;
    const query = item.trim();
    const key = query.toLocaleLowerCase();
    if (!query || seen.has(key)) continue;
    seen.add(key);
    searches.push(query);
    if (searches.length === 5) break;
  }
  return searches;
}

export function addCommunityRecentSearch(current: string[], query: string): string[] {
  return normalizeCommunityRecentSearches([query, ...current]);
}

export function communitySearchGroups(results: ForumSearchView, filter: CommunitySearchGroup) {
  const groups = [
    { id: "zones", items: results.zones },
    { id: "threads", items: results.threads.filter((thread) => thread.zoneType !== "QA") },
    { id: "questions", items: results.questions },
    { id: "tags", items: results.tags },
    { id: "people", items: results.people },
  ] as const;
  return groups.filter(({ id, items }) => items.length > 0 && (filter === "all" || id === filter));
}

export function communityTagChoices<T extends { id: string; name: string; slug: string; isActive: boolean }>(
  tags: readonly T[], selected: readonly string[], trending: readonly string[], query: string,
) {
  const order = new Map([...new Set([...selected, ...trending])].map((id, index) => [id, index]));
  const name = query.trim().replace(/^#+/, "").trim();
  const needle = name.toLocaleLowerCase();
  const matches = tags
    .filter((tag) => tag.isActive && `${tag.name} ${tag.slug}`.toLocaleLowerCase().includes(needle))
    .sort((a, b) => (order.get(a.id) ?? order.size) - (order.get(b.id) ?? order.size))
    .slice(0, 6);
  return { matches, suggestionName: matches.length === 0 && name.length >= 2 ? name : null };
}
