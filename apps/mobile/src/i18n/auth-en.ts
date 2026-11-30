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
  termsStatement: "I accept the {link} and confirm that I am at least 13 years old.",
  waitlistLoginPrompt: "Already have an account?",
  waitlistEditPrompt: "Need to fix the address?",
} satisfies typeof authFormTr;
