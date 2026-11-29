import assert from "node:assert/strict";
import test from "node:test";
import { isAuthLinkScreen, rewriteAuthLink, startAuthRequest } from "./auth-link.ts";
import { authLinkEn } from "../i18n/auth-en.ts";
import { authLinkTr } from "../i18n/auth-tr.ts";

test("rewrites only the two email routes across native link inputs", () => {
  const token = "fixture%2Btoken%2Fwith%3Fcharacters";
  const reset = `/sifre-sifirla?token=${token}&next=%2Fayarlar`;
  for (const path of [reset, `https://puhukoc.com${reset}`, `exp://127.0.0.1:8081/--${reset}`]) {
    assert.equal(rewriteAuthLink(path), `/reset-password?token=${token}`);
  }
  assert.equal(rewriteAuthLink("puhukoc://eposta-dogrula?token=abc"), "/verify-email?token=abc");
  assert.equal(rewriteAuthLink("puhukoc:///eposta-dogrula?token=abc"), "/verify-email?token=abc");
});

test("keeps unfamiliar and malformed links outside the auth rewrite", () => {
  for (const path of [
    "https://other.example/sifre-sifirla?token=abc",
    "https://puhukoc.com.example/eposta-dogrula",
    "https://person@puhukoc.com/eposta-dogrula",
    "//puhukoc.com/eposta-dogrula",
    "/sifre-sifirla/extra",
    "/davet/token",
    "puhukoc://google-auth-callback",
    "https://[malformed",
  ]) assert.equal(rewriteAuthLink(path), null, path);
});

test("drops missing, empty, and repeated tokens so the screen can show its invalid link", () => {
  for (const query of ["", "?token=", "?token=first&token=second", "?token=%E0%A4"]) {
    assert.equal(rewriteAuthLink(`/eposta-dogrula${query}`), "/verify-email");
  }
  assert.equal(rewriteAuthLink("/sifre-sifirla?token=word+word"), "/reset-password?token=word%20word");
});

test("only the token screens bypass the signed-in auth redirect", () => {
  assert.equal(isAuthLinkScreen("/reset-password"), true);
  assert.equal(isAuthLinkScreen("/verify-email"), true);
  assert.equal(isAuthLinkScreen("/login"), false);
  assert.equal(isAuthLinkScreen("/verify-email/other"), false);
});

test("reuses an in-flight or settled token request until explicitly reset", async () => {
  const request = { current: null } as { current: Promise<number> | null };
  let calls = 0;
  const run = async () => ++calls;
  const first = startAuthRequest(request, run);
  assert.equal(startAuthRequest(request, run), first);
  assert.equal(await first, 1);
  assert.equal(await startAuthRequest(request, run), 1);
  request.current = null;
  assert.equal(await startAuthRequest(request, run), 2);
});

test("replays the rejected verification result without consuming the same token again", async () => {
  const request = { current: null } as { current: Promise<void> | null };
  const failure = new Error("Token already used");
  const first = startAuthRequest(request, () => Promise.reject(failure));
  await assert.rejects(first, failure);
  assert.equal(startAuthRequest(request, () => Promise.resolve()), first);
  const nextToken = { current: null } as { current: Promise<void> | null };
  await startAuthRequest(nextToken, () => Promise.resolve());
});

test("keeps the two auth link catalogs aligned and in Companion voice", () => {
  for (const screen of ["resetPassword", "verifyEmail"] as const) {
    assert.deepEqual(Object.keys(authLinkTr[screen]).sort(), Object.keys(authLinkEn[screen]).sort());
    assert.ok(Object.values(authLinkTr[screen]).every((value) => !value.includes("!")));
  }
  assert.equal(authLinkEn.verifyEmail.success.endsWith("."), true);
});
