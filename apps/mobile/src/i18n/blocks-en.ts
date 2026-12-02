import type { blocksTr } from "./blocks-tr.ts";

export const blocksEn: Record<keyof typeof blocksTr, string> = {
  block_action: "Block user",
  block_title: "Block {name}?",
  block_body: "You won't see their posts and replies anymore. You can unblock them in Settings.",
  block_confirm: "Block",
  block_done: "{name} is blocked.",
  list_title: "Blocked users",
  list_hint: "You don't see posts and replies from people you blocked in the community.",
  list_empty: "You haven't blocked anyone.",
  unblock: "Unblock",
  unblock_done: "{name} is unblocked.",
  load_failed: "Couldn't load the list.",
  retry: "Try again",
  failed: "That didn't work, try again in a moment.",
  back: "Back",
  unnamed: "A member",
};
