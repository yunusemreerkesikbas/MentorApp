import { fetch as expoFetch } from "expo/fetch";
import { httpRaw, throwApiClientError } from "@mentor/api-client";
import type { CoachChatReplyDto } from "@mentor/types";
import { sendCoachMessage } from "./coach-api.js";
import { CoachStreamError, createSseParser } from "./coach-sse.js";

export { CoachStreamError };

// RN's global fetch cannot stream a response body; expo/fetch can.
const streamingFetch = expoFetch as unknown as typeof fetch;

async function readStream(res: Response, onDelta: (delta: string) => void): Promise<CoachChatReplyDto> {
  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  const parser = createSseParser(onDelta);
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    parser.push(decoder.decode(value, { stream: true }));
  }
  return parser.finish();
}

/** Web `streamCoachMessage`: same body as `sendCoachMessage`, text arrives as it is written. */
export async function streamCoachMessage(
  input: Parameters<typeof sendCoachMessage>[0],
  onDelta: (delta: string) => void,
): Promise<CoachChatReplyDto> {
  const { message, ...context } = input;
  const body = Object.fromEntries(Object.entries({ message, ...context }).filter(([, value]) => value));
  const res = await httpRaw("/v1/coach/chat/stream", { method: "POST", body: JSON.stringify(body) }, streamingFetch);
  if (!res.ok) await throwApiClientError(res);
  if (!res.body) return sendCoachMessage(input);
  return readStream(res, onDelta);
}

/** Web `streamRegenerate`: rewrites the thread's last Puhu reply. */
export async function streamRegenerate(conversationId: string, onDelta: (delta: string) => void): Promise<CoachChatReplyDto> {
  const res = await httpRaw(`/v1/coach/conversations/${conversationId}/regenerate/stream`, { method: "POST" }, streamingFetch);
  if (!res.ok) await throwApiClientError(res);
  if (!res.body) throw new CoachStreamError("AI_PROVIDER_ERROR");
  return readStream(res, onDelta);
}
