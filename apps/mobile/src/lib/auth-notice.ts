export type AuthNoticeReason = "reauth" | "emailchanged";

export interface AuthNotice {
  reason: AuthNoticeReason;
  message?: string;
}

let pendingNotice: AuthNotice | null = null;

/** Stores a single-use notice across `logout()` -> `(auth)/login` navigation. */
export function setAuthNotice(notice: AuthNotice): void {
  pendingNotice = notice;
}

export function peekAuthNotice(): AuthNotice | null {
  return pendingNotice;
}

export function consumeAuthNotice(): AuthNotice | null {
  const current = pendingNotice;
  pendingNotice = null;
  return current;
}
