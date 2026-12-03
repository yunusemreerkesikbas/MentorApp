import type { authFormTr, authLinkTr } from "./auth-tr.ts";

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

export const authFormEn = {
  hidePassword: "Hide password",
  showPassword: "Show password",
  or: "or",
  signupPassword: "Password (at least 8 characters, letters + numbers)",
  kvkk: "KVKK privacy notice",
  kvkkStatement: "I have read the {link}.",
  terms: "terms of use",
  termsStatement: "I accept the {link} and I am 13 or older.",
  waitlistLoginPrompt: "Already have an account?",
  waitlistEditPrompt: "Need to fix the address?",
  waitlistInvitePrompt: "Received an invite email?",
  waitlistInviteLink: "Continue to sign up",
  reauthNotice: "Sign in again for security.",
  emailChangedNotice: "Your email was updated. Sign in with your new address and verify it from the email we sent.",
  pilotInviteSubtitle: "If you received an invite email, accept the terms below and continue with Google or Apple.",
} satisfies typeof authFormTr;
