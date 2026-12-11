/**
 * Per-model price in micro-USD per token (input/output). Used to estimate `cost_micros` per call
 * (§7 cost visibility). `fake` is zero-cost. Update when models/pricing change.
 */
export const MODEL_PRICING_MICROS_PER_TOKEN: Record<
  string,
  { input: number; output: number }
> = {
  "gpt-4o-mini": { input: 0.15, output: 0.6 },
  // OpenAI standard pricing, USD per 1M tokens: $1.25 input / $10 output.
  "gpt-5": { input: 1.25, output: 10 },
  "gpt-5-2025-08-07": { input: 1.25, output: 10 },
  // 2026-12 list prices (USD per 1M tokens). Reasoning tokens bill as output.
  "gpt-6-luna": { input: 0.1, output: 0.5 },
  "gpt-5.6-luna": { input: 0.2, output: 1.2 },
  fake: { input: 0, output: 0 },
  "fake-vision": { input: 0, output: 0 },
  // No gemini-2.0-flash: Google shut it down 2026-06-01, and an unpriced model fails boot validation.
  "gemini-3.5-flash-lite": { input: 0.3, output: 2.5 },
};

export function estimateCostMicros(
  model: string,
  promptTokens: number,
  completionTokens: number,
): number {
  if (!Object.hasOwn(MODEL_PRICING_MICROS_PER_TOKEN, model)) throw new Error("Missing AI model pricing");
  const p = MODEL_PRICING_MICROS_PER_TOKEN[model]!;
  return Math.round(promptTokens * p.input + completionTokens * p.output);
}
