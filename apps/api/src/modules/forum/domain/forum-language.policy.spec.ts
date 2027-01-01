import { describe, expect, it } from "vitest";
import { hasBlockedLanguage } from "./forum-language.policy";

describe("hasBlockedLanguage", () => {
  it.each([
    "siktir git",
    "SİKTİR GİT",
    "SIKTIR GIT",
    "(siktir!)",
    "siktiğimin sınavı",
    "Hepsini siktim",
    "sikimde değil",
    "orospuçocuğu",
    "Orospular",
    "amk ya",
    "amkkk",
    "ibneler",
    "puştluk",
    "amına koyayım",
    "amina koyayim",
    "göt gibi",
    "piçler",
    "What the FUCK",
    "SHIT",
    "niggas",
  ])("turns back %s", (text) => {
    expect(hasBlockedLanguage(text)).toBe(true);
  });

  // Ordinary study talk that sits a letter away from a swear word.
  it.each([
    "Sık sık tekrar ediyorum, biraz sıkıldım.",
    "Ders cok sikici, canimi sikiyor, sik sik mola veriyorum",
    "TRAFİK SIKIŞIKTI, CANINI SIKTIĞIM İÇİN ÜZGÜNÜM",
    "SOĞUK SIKIM YÖNTEMİ",
    "DİŞİMİ SIKTIM, ÇALIŞTIM",
    "NaCl(aq) + AgNO3(aq)",
    "AMINO ASIT konusu",
    "Amina konuyu çok iyi anlattı",
    "Kitabı götürdüm, götürü usulü iş",
    "İbni Sina ve İbn Haldun",
    "Klasik eserlerde eksik kaldım",
    "Vurun Kahpeye romanını kim yazdı?",
    "27 Mayıs cuntası ve cuntacılar",
    "Slutsky denklemi KPSS iktisatta çıkar mı?",
    "niggardly ne demek?",
    "İbnel Arabi, Puştunlar, AMKD sayı 12",
    "Moby Dick, got it, I am ready",
  ])("lets %s through", (text) => {
    expect(hasBlockedLanguage(text)).toBe(false);
  });
});
