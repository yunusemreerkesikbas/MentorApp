import { describe, expect, it } from "vitest";
import { hasBlockedLanguage } from "./forum-language.policy";

describe("hasBlockedLanguage", () => {
  it.each([
    "siktir git",
    "SİKTİR GİT",
    "SIKTIR GIT",
    "(siktir!)",
    "siktiğimin sınavı",
    "orospuçocuğu",
    "Orospular",
    "amk ya",
    "amına koyayım",
    "amina koyayim",
    "göt gibi",
    "piçler",
    "What the FUCK",
    "SHIT",
  ])("turns back %s", (text) => {
    expect(hasBlockedLanguage(text)).toBe(true);
  });

  // Ordinary study talk that sits a letter away from a swear word.
  it.each([
    "Sık sık tekrar ediyorum, biraz sıkıldım.",
    "Ders cok sikici, canimi sikiyor, sik sik mola veriyorum",
    "TRAFİK SIKIŞIKTI, CANINI SIKTIĞIM İÇİN ÜZGÜNÜM",
    "NaCl(aq) + AgNO3(aq)",
    "AMINO ASIT konusu",
    "Amina konuyu çok iyi anlattı",
    "Kitabı götürdüm, götürü usulü iş",
    "İbni Sina ve İbn Haldun",
    "Klasik eserlerde eksik kaldım",
    "Moby Dick, got it, I am ready",
  ])("lets %s through", (text) => {
    expect(hasBlockedLanguage(text)).toBe(false);
  });
});
