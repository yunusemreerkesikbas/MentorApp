import type { ForumCapabilities } from "@mentor/types";
import { updateForumPostSchema, updateForumThreadSchema } from "@mentor/validation";

export type CommunityEditContent = { kind: "thread"; title: string | null; body: string } | { kind: "post"; body: string };

export function communityContentActions(
  capabilities: Pick<ForumCapabilities, "canEdit" | "canModerate"> | undefined,
  kind: CommunityEditContent["kind"],
) {
  return {
    canEdit: capabilities?.canEdit === true,
    canPin: kind === "thread" && capabilities?.canModerate === true,
  };
}

export function communityEditPatch(original: CommunityEditContent, draft: { title: string; body: string }) {
  const body = draft.body.trim();
  if (!body) return null;
  const bodyChanged = body !== original.body.trim();
  if (original.kind === "post") {
    const parsed = updateForumPostSchema.safeParse({ body });
    return bodyChanged && parsed.success ? parsed.data : null;
  }

  const title = draft.title.trim() || null;
  const parsed = updateForumThreadSchema.safeParse({
    ...(bodyChanged ? { body } : {}),
    ...(title !== original.title ? { title } : {}),
  });
  return parsed.success ? parsed.data : null;
}
