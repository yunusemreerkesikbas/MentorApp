import type { inviteTr } from "./invite-tr.ts";

export const inviteEn: Record<keyof typeof inviteTr, string> = {
  title: "{name} invited you!",
  body: "Want to study together on PuhuKoç?",
  code_label: "Your invite code",
  disclosure: "{name} will see that you joined. If you go Premium, they get Coin.",
  start: "Get started",
  login: "I already have an account",
  accept: "Accept the invite",
  accepted: "Nice, you two are together now!",
  accept_failed: "That did not go through just now. Let's try again in a moment.",
  go_panel: "Go to your panel",
  redeemed_state: "You came with {name}'s invite!",
  invalid_title: "This invite link isn't working.",
  invalid_body: "You can ask whoever sent it for a new link.",
  invalid_cta: "Get started anyway",
  closed_title: "This invite is for newcomers.",
  closed_body: "An invite code works in your first days after signing up, before your first payment.",
  failed_title: "The invite did not load just now.",
  failed_body: "Let's try again in a moment.",
  retry: "Try again",
};
