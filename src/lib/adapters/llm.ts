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

function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return fenced && fenced[1] ? fenced[1].trim() : trimmed;
}

async function callWithRetry<T>(
  options: LLMGenerateOptions<T>,
  invokeText: (prompt: string) => Promise<string>
): Promise<T> {
  const firstRaw = await invokeText(options.userPrompt);
  const firstJson = extractJsonText(firstRaw);

  let firstParsed: unknown;
  try {
    firstParsed = JSON.parse(firstJson);
  } catch (err) {
    const retryPrompt = `${options.userPrompt}\n\nPREVIOUS OUTPUT FAILED JSON PARSE: ${
      err instanceof Error ? err.message : "Invalid JSON"
    }. Return ONLY valid JSON matching the requested schema.`;
    const secondRaw = await invokeText(retryPrompt);
    const secondParsed = JSON.parse(extractJsonText(secondRaw)) as unknown;
    return options.schema.parse(secondParsed);
  }

  const check = options.schema.safeParse(firstParsed);
  if (check.success) {
    return check.data;
  }

  const issuesSummary = check.error.issues
    .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
    .join("; ");
  const retryPrompt = `${options.userPrompt}\n\nPREVIOUS OUTPUT FAILED SCHEMA VALIDATION: ${issuesSummary}. Fix all issues and return ONLY valid JSON.`;
  const secondRaw = await invokeText(retryPrompt);
  const secondParsed = JSON.parse(extractJsonText(secondRaw)) as unknown;
  return options.schema.parse(secondParsed);
}

class GoogleAiStudioAdapter implements LLMAdapter {
  readonly provider: LLMProviderKind = "google-ai-studio";
  private readonly apiKey: string;
  private readonly model: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
    this.model = process.env.GOOGLE_AI_MODEL ?? "gemini-2.0-flash";
  }

  async generateStructured<T>(options: LLMGenerateOptions<T>): Promise<T> {
    return callWithRetry(options, async (prompt) => {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent?key=${encodeURIComponent(this.apiKey)}`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: options.systemPrompt }] },
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: options.temperature ?? 0.2,
            responseMimeType: "application/json",
          },
        }),
      });
      if (!res.ok) {
        throw new Error(`Google AI Studio request failed (HTTP ${res.status}).`);
      }
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) {
        throw new Error("Google AI Studio returned an empty response.");
      }
      return text;
    });
  }

  async embed(texts: string[]): Promise<number[][]> {
    const embedModel = process.env.GOOGLE_AI_EMBED_MODEL ?? "gemini-embedding-001";
    const vectors: number[][] = [];
    for (const text of texts) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${embedModel}:embedContent?key=${encodeURIComponent(this.apiKey)}`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: { parts: [{ text }] },
          outputDimensionality: 768,
        }),
      });
      if (!res.ok) {
        throw new Error(`Google AI Studio embedding failed (HTTP ${res.status}).`);
      }
      const data = (await res.json()) as { embedding?: { values?: number[] } };
      if (!data.embedding?.values) {
        throw new Error("Google AI Studio returned empty embedding vector.");
      }
      vectors.push(data.embedding.values);
    }
    return vectors;
  }
}

class OpenRouterAdapter implements LLMAdapter {
  readonly provider: LLMProviderKind = "openrouter";
  private readonly apiKey: string;
  private readonly model: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
    this.model = process.env.OPENROUTER_MODEL ?? "meta-llama/llama-3.2-3b-instruct:free";
  }

  async generateStructured<T>(options: LLMGenerateOptions<T>): Promise<T> {
    return callWithRetry(options, async (prompt) => {
      const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          temperature: options.temperature ?? 0.2,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: options.systemPrompt },
            { role: "user", content: prompt },
          ],
        }),
      });
      if (!res.ok) {
        throw new Error(`OpenRouter request failed (HTTP ${res.status}).`);
      }
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const text = data.choices?.[0]?.message?.content;
      if (!text) {
        throw new Error("OpenRouter returned an empty response.");
      }
      return text;
    });
  }

  async embed(): Promise<number[][]> {
    throw new Error(
      "OpenRouter free tier does not provide embeddings. Configure GOOGLE_AI_API_KEY or Ollama for pgvector embeddings."
    );
  }
}

class OllamaAdapter implements LLMAdapter {
  readonly provider: LLMProviderKind = "ollama";
  private readonly baseUrl: string;
  private readonly model: string;

  constructor() {
    this.baseUrl = (process.env.OLLAMA_BASE_URL ?? "http://localhost:11434").replace(/\/$/, "");
    this.model = process.env.OLLAMA_MODEL ?? "llama3.2";
  }

  async generateStructured<T>(options: LLMGenerateOptions<T>): Promise<T> {
    return callWithRetry(options, async (prompt) => {
      const res = await fetch(`${this.baseUrl}/api/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: this.model,
          system: options.systemPrompt,
          prompt,
          format: "json",
          stream: false,
          options: { temperature: options.temperature ?? 0.2 },
        }),
      });
      if (!res.ok) {
        throw new Error(`Ollama request failed (HTTP ${res.status}).`);
      }
      const data = (await res.json()) as { response?: string };
      if (!data.response) {
        throw new Error("Ollama returned an empty response.");
      }
      return data.response;
    });
  }

  async embed(texts: string[]): Promise<number[][]> {
    const embedModel = process.env.OLLAMA_EMBED_MODEL ?? "nomic-embed-text";
    const res = await fetch(`${this.baseUrl}/api/embed`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: embedModel, input: texts }),
    });
    if (!res.ok) {
      throw new Error(`Ollama embedding failed (HTTP ${res.status}).`);
    }
    const data = (await res.json()) as { embeddings?: number[][] };
    if (!data.embeddings) {
      throw new Error("Ollama returned empty embeddings.");
    }
    return data.embeddings;
  }
}

/**
 * Single AI isolation boundary for SankhyaKarm.
 * Fails closed if provider or API key is missing — never silently falls back to mock data.
 */
export function resolveLLMAdapter(): LLMAdapter {
  const provider = process.env.LLM_PROVIDER;
  if (provider === "google-ai-studio") {
    const key = process.env.GOOGLE_AI_API_KEY;
    if (!key) {
      throw new Error("GOOGLE_AI_API_KEY is required when LLM_PROVIDER=google-ai-studio.");
    }
    return new GoogleAiStudioAdapter(key);
  }
  if (provider === "openrouter") {
    const key = process.env.OPENROUTER_API_KEY;
    if (!key) {
      throw new Error("OPENROUTER_API_KEY is required when LLM_PROVIDER=openrouter.");
    }
    return new OpenRouterAdapter(key);
  }
  if (provider === "ollama") {
    return new OllamaAdapter();
  }
  throw new Error(
    `LLM_PROVIDER must be configured as "google-ai-studio", "openrouter", or "ollama" (received: ${String(provider)}). No silent mock fallback is permitted.`
  );
}
