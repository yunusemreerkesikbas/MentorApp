import { describe, expect, it, vi } from "vitest";
import { InterruptedCompletionError } from "../../domain/interrupted-completion.error";
import type { LlmCompleteInput, LlmPort, LlmStreamEvent } from "../../domain/llm.port";
import {
  minimizeUserPrompt,
  PrivacyPreservingLlmAdapter,
} from "./privacy-preserving-llm.adapter";

describe("AI provider privacy boundary", () => {
  it("redacts common direct identifiers from Turkish free text", () => {
    const input = [
      "AdÄ±m Emre ErkesikbaÅŸ.",
      "E-posta emre@example.com, telefonum +90 532 123 45 67.",
      "TC 10000000146 ve IBAN TR33 0006 1005 1978 6457 8413 26.",
      "Kart 4111 1111 1111 1111, IP 192.168.1.22.",
      "@arkadas ve https://example.com/reset?token=secret",
    ].join(" ");

    const minimized = minimizeUserPrompt(input);

    expect(minimized).not.toContain("Emre ErkesikbaÅŸ");
    expect(minimized).not.toContain("emre@example.com");
    expect(minimized).not.toContain("532 123 45 67");
    expect(minimized).not.toContain("10000000146");
    expect(minimized).not.toContain("TR33");
    expect(minimized).not.toContain("4111 1111");
    expect(minimized).not.toContain("192.168.1.22");
    expect(minimized).not.toContain("token=secret");
    expect(minimized).toContain("[ad]");
    expect(minimized).toContain("[e-posta]");
    expect(minimized).toContain("[telefon]");
    expect(minimized).toContain("[kimlik]");
    expect(minimized).toContain("[IBAN]");
    expect(minimized).toContain("[kart]");
    expect(minimized).toContain("[IP]");
    expect(minimized).toContain("[kullanÄ±cÄ±]");
    expect(minimized).toContain("[baÄŸlantÄ±]");
  });

  it("sanitizes the live turn and history without changing grounded system content", async () => {
    const complete = vi.fn(async (_input: LlmCompleteInput) => ({
      text: "yanÄ±t",
      promptTokens: 1,
      completionTokens: 1,
      model: "stub",
    }));
    const delegate: LlmPort = {
      complete,
      async *completeStream(): AsyncIterable<LlmStreamEvent> {
        yield { final: { text: "yanÄ±t", promptTokens: 1, completionTokens: 1, model: "stub" } };
      },
      embed: vi.fn(async () => []),
    };
    const adapter = new PrivacyPreservingLlmAdapter(delegate, {
      acquire: vi.fn(async () => "budget-id"),
      release: vi.fn(async () => undefined),
    } as never, { get: async () => true } as never);
    const original = {
      system: "Verified source: https://osym.gov.tr/article",
      user: "Bana emre@example.com Ã¼zerinden yaz",
      history: [{ role: "user" as const, content: "Telefonum 0532 123 45 67" }],
    };

    await adapter.complete(original);

    expect(complete).toHaveBeenCalledWith({
      system: original.system,
      user: "Bana [e-posta] Ã¼zerinden yaz",
      history: [{ role: "user", content: "Telefonum [telefon]" }],
    });
    expect(original.user).toContain("emre@example.com");
  });

  it("passes editorial embedding content through unchanged and enforces the monthly budget guard", async () => {
    const embed = vi.fn(async () => [1]);
    const assertWithinBudget = vi.fn(async () => undefined);
    const delegate = {
      complete: vi.fn(),
      completeStream: vi.fn(),
      embed,
    } as unknown as LlmPort;
    const adapter = new PrivacyPreservingLlmAdapter(delegate, {
      acquire: vi.fn(async () => null),
      release: vi.fn(async () => undefined),
      assertWithinBudget,
    } as never, { get: async () => true } as never);

    await adapter.embed("Source: https://osym.gov.tr/contact@example.com");

    expect(assertWithinBudget).toHaveBeenCalledOnce();
    expect(embed).toHaveBeenCalledWith("Source: https://osym.gov.tr/contact@example.com");
  });

  it("replaces the single hold with the estimated cost of reported usage", async () => {
    const budget = { acquire: vi.fn(async () => "id"), recordInterruptedCost: vi.fn(), release: vi.fn() };
    const provider = { complete: vi.fn().mockRejectedValue(new InterruptedCompletionError(47)) };
    const adapter = new PrivacyPreservingLlmAdapter(provider as never, budget as never, { get: async () => true } as never);
    await expect(adapter.complete({ system: "system", user: "user" })).rejects.toMatchObject({ code: "AI_PROVIDER_ERROR" });
    expect(budget.acquire).toHaveBeenCalledWith("billing-month");
    expect(budget.recordInterruptedCost).toHaveBeenCalledTimes(1);
    expect(budget.recordInterruptedCost).toHaveBeenCalledWith("id", 47);
    expect(budget.release).not.toHaveBeenCalled();
  });

  it("retains the budget hold when provider usage is unknown", async () => {
    const release = vi.fn(async () => undefined);
    const adapter = new PrivacyPreservingLlmAdapter(
      {
        complete: vi.fn(async () => { throw new Error("provider down"); }),
        completeStream: vi.fn(),
        embed: vi.fn(),
      } as unknown as LlmPort,
      { acquire: vi.fn(async () => "budget-id"), release } as never,
      { get: async () => true } as never,
    );

    await expect(adapter.complete({ system: "system", user: "user" })).rejects.toThrow(
      "provider down",
    );
    expect(release).not.toHaveBeenCalled();
  });
});
