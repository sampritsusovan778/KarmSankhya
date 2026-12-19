import type { z } from "zod";

export type LLMProviderKind = "google-ai-studio" | "openrouter" | "ollama";

export interface LLMGenerateOptions<T> {
  systemPrompt: string;
  userPrompt: string;
  schema: z.ZodType<T>;
  temperature?: number;
}

export interface LLMAdapter {
  readonly provider: LLMProviderKind;
  generateStructured<T>(options: LLMGenerateOptions<T>): Promise<T>;
  embed(texts: string[]): Promise<number[][]>;
}

/**
 * Single AI isolation boundary for SankhyaKarm.
 * All LLM calls MUST flow through this adapter with strict Zod output validation,
 * one validation-feedback retry, and fail-closed errors (never silent mocks).
 */
export function resolveLLMAdapter(): LLMAdapter {
  const provider = process.env.LLM_PROVIDER;
  if (provider !== "google-ai-studio" && provider !== "openrouter" && provider !== "ollama") {
    throw new Error(
      `LLM_PROVIDER must be one of "google-ai-studio" | "openrouter" | "ollama" (received: ${String(provider)}).`
    );
  }

  throw new Error(
    `LLM adapter for provider "${provider}" will be wired in Phase 5.`
  );
}
