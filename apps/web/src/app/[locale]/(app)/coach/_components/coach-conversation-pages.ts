import type { CoachConversationDto } from "@mentor/types";

export const CONVERSATION_PAGE_SIZE = 20;

type ChatPage = { items: CoachConversationDto[]; total: number };

/**
 * Page 1 on top of what is loaded. A loaded row that is newer than page 1's last row but missing
 * from page 1 was deleted on another device.
 */
export function mergeLatestChats(
  current: CoachConversationDto[],
  latest: CoachConversationDto[],
  total: number,
): CoachConversationDto[] {
  const last = latest.at(-1);
  if (!last || total <= latest.length) return latest;
  const ids = new Set(latest.map((chat) => chat.id));
  const older = current.filter(
    (chat) =>
      !ids.has(chat.id) &&
      Date.parse(chat.lastMessageAt) <= Date.parse(last.lastMessageAt),
  );
  return [...latest, ...older];
}

/**
 * The next chats that are not loaded yet; `items` holds only the new ones. Pages are found by the
 * number of loaded rows. `total` is the last known one: when it has shrunk, a chat was deleted on
 * another device and the rest moved up, so the page before is read again too.
 */
export async function loadOlderChats(
  current: CoachConversationDto[],
  total: number,
  fetchPage: (page: number) => Promise<ChatPage>,
  pageSize = CONVERSATION_PAGE_SIZE,
): Promise<ChatPage> {
  const ids = new Set(current.map((chat) => chat.id));
  let page = Math.floor(current.length / pageSize) + 1;
  for (;;) {
    const answer = await fetchPage(page);
    const moved = answer.total < total && page > 1 ? (await fetchPage(page - 1)).items : [];
    const items = [...moved, ...answer.items].filter((chat) => !ids.has(chat.id));
    if (items.length > 0 || page * pageSize >= answer.total) {
      return { items, total: answer.total };
    }
    page += 1;
  }
}
