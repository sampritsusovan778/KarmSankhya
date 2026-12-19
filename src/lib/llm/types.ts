import type { z } from "zod";

export type LLMProviderKind = "mock" | "google-ai-studio" | "openrouter" | "ollama";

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
