import { mentorshipInviteCodeParamSchema } from "@mentor/validation";

export function parseCoachInvitationCode(code: unknown): string | null {
  const parsed = mentorshipInviteCodeParamSchema.safeParse({ code });
  return parsed.success ? parsed.data.code : null;
}

export function coachInvitationWebLink(code: string, locale: string): string {
  const path = locale === "en" ? "/en/coach-invitation" : "/kocluk-daveti";
  return `https://puhukoc.com${path}?code=${encodeURIComponent(code)}`;
}

export function coachInvitationAppLink(value: unknown): string | null {
  const code = parseCoachInvitationCode(value);
  return code ? `puhukoc://coach-invitation?code=${code}` : null;
}

export function coachInvitationCodeFromWebPath(path: string | null): string | null {
  const prefix = "/coach-invitation?";
  if (!path?.startsWith(prefix)) return null;
  const codes = new URLSearchParams(path.slice(prefix.length)).getAll("code");
  return codes.length === 1 ? parseCoachInvitationCode(codes[0]) : null;
}
