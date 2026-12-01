import type { CoachChatReplyDto, CoachChatStreamEvent } from "@mentor/types";

/** A streamed Puhu reply failed after the request was accepted (web `CoachStreamError`). */
export class CoachStreamError extends Error {
  readonly code: string;
  // No parameter property: node's type stripping (the spec runner) cannot erase it.
  constructor(code: string) {
    super(code);
    this.code = code;
    this.name = "CoachStreamError";
  }
}

/** Web `readCoachSseStream` as a push parser: frames end with a blank line, the partial tail waits. */
export function createSseParser(onDelta: (delta: string) => void) {
  let buffer = "";
  let done: CoachChatReplyDto | null = null;
  return {
    push(chunk: string) {
      buffer += chunk;
      const frames = buffer.split("\n\n");
      buffer = frames.pop() ?? "";
      for (const frame of frames) {
        const data = frame.split("\n").filter((line) => line.startsWith("data:")).map((line) => line.slice(5).trim()).join("");
        if (!data) continue;
        const event = JSON.parse(data) as CoachChatStreamEvent;
        if ("delta" in event) onDelta(event.delta);
        else if ("done" in event) done = event.done;
        else if ("error" in event) throw new CoachStreamError(event.error.code);
      }
    },
    finish(): CoachChatReplyDto {
      if (!done) throw new CoachStreamError("AI_PROVIDER_ERROR");
      return done;
    },
  };
}
