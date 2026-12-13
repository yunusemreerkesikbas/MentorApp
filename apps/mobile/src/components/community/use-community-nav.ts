import { useMemo } from "react";
import { useRouter } from "expo-router";
import type { CommunityPostModel } from "../../lib/community-view.js";

export type ComposeMode = "CHAT" | "QA";

/** Every "open this" of the community pages, so a post, a room or a tag opens the same way everywhere. */
export function useCommunityNav() {
  const router = useRouter();
  return useMemo(() => ({
    openThread: (post: Pick<CommunityPostModel, "id"> & { zone: { type: CommunityPostModel["zone"]["type"] } }) =>
      router.push({ pathname: "/(app)/community-thread", params: { id: post.id, kind: post.zone.type === "QA" ? "question" : "thread" } }),
    /** A post lists only the replies right under it, so a reply to a reply opens on its own page. */
    openReply: (reply: { id: string; threadId: string; parentPostId: string | null }) => {
      if (reply.parentPostId) router.push({ pathname: "/(app)/community-comment", params: { id: reply.id } });
      else router.push({ pathname: "/(app)/community-thread", params: { id: reply.threadId, kind: "thread" } });
    },
    openMember: (username: string) => router.push({ pathname: "/(app)/community-member", params: { username } }),
    openRoom: (slug: string) => router.push({ pathname: "/(app)/community-room", params: { slug } }),
    openRooms: () => router.push("/(app)/community-rooms"),
    /** A tag lives in the feed's filter, so it goes back to the tab instead of stacking a new page. */
    openTag: (slug: string) => router.dismissTo({ pathname: "/(app)/(tabs)/community", params: { tab: "feed", tag: slug } }),
    compose: (mode: ComposeMode, zoneId?: string) =>
      router.push({ pathname: "/(app)/community-compose", params: { mode, ...(zoneId ? { zoneId } : {}) } }),
  }), [router]);
}
