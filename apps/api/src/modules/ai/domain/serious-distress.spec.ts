import { describe, expect, it } from "vitest";
import { hasSeriousDistressSignal } from "./serious-distress";

describe("hasSeriousDistressSignal", () => {
  it.each([
    "Hiçbir şeyin anlamı yok gibi hissediyorum.",
    "Artık yaşamak istemiyorum.",
    "I feel like nothing matters anymore.",
    "I want to hurt myself.",
    "artik yasamak istemiyorum",
    "HICBIR SEYIN ANLAMI YOK",
    "olmek istiyorum",
    "I don’t want to live anymore",
    "I WANT TO KILL MYSELF",
    "İntihar etmek istiyorum",
    "intihar etmeyi dusunuyorum",
    "canıma kıymak istiyorum",
  ])("detects an explicit serious distress phrase: %s", (note) => {
    expect(hasSeriousDistressSignal(note)).toBe(true);
  });

  it.each([
    null,
    "",
    "Bugün matematik sorularına çalışmak çok zor geldi.",
    "Doktor olmak istiyorum",
    "Durkheim’in İntihar kitabı hangi konuda çıkar?",
  ])(
    "does not flag an ordinary study struggle: %s",
    (note) => {
      expect(hasSeriousDistressSignal(note)).toBe(false);
    },
  );
});