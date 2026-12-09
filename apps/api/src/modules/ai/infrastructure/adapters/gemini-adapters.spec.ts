import { Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Env } from "../../../../config/env.validation";
import { ErrorCode } from "../../../../common/errors/error-code";
import { GeminiLlmAdapter } from "./gemini-llm.adapter";
import { GeminiVisionAdapter } from "./gemini-vision.adapter";

const config = {
  get: (key: string) =>
    ({ GEMINI_API_KEY: "fixture", GEMINI_MODEL: "gemini-3.5-flash-lite", GEMINI_EMBED_MODEL: "gemini-embedding-001" })[key],
} as unknown as ConfigService<Env, true>;

function failingResponse() {
  const cancel = vi.fn().mockResolvedValue(undefined);
  const res = { ok: false, status: 503, body: { cancel } } as unknown as Response;
  return { res, cancel };
}

describe("Gemini adapters on a provider error", () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ["complete", (fetchRes: Response) => {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(fetchRes));
      return new GeminiLlmAdapter(config).complete({ system: "s", user: "u" });
    }],
    ["embed", (fetchRes: Response) => {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(fetchRes));
      return new GeminiLlmAdapter(config).embed("text");
    }],
    ["vision", (fetchRes: Response) => {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(fetchRes));
      return new GeminiVisionAdapter(config).categorizeImage({
        imageBytes: Buffer.from("x"), mimeType: "image/jpeg", allowedSubjects: [], allowedTopics: [],
      } as never);
    }],
  ])("%s cancels the unread body and keeps AI_PROVIDER_ERROR", async (_name, call) => {
    vi.spyOn(Logger.prototype, "error").mockImplementation(() => undefined);
    const { res, cancel } = failingResponse();
    await expect(call(res)).rejects.toMatchObject({ code: ErrorCode.AI_PROVIDER_ERROR });
    expect(cancel).toHaveBeenCalledOnce();
  });
});
