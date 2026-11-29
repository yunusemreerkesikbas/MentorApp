import type { authLinkTr } from "./auth-tr.ts";

export const authLinkEn = {
  resetPassword: {
    title: "Set new password",
    invalidLink: "Invalid link. Use the one in your email.",
    password: "New password (at least 8 characters, letters + numbers)",
    submit: "Update password",
    success: "Your password has been updated. You can now sign in with your new password.",
  },
  verifyEmail: {
    title: "Email verification",
    invalidLink: "Invalid link. Use the one in your email.",
    verifying: "Verifying…",
    success: "Your email has been verified. Welcome.",
  },
} satisfies typeof authLinkTr;
