import fs from "node:fs";
import path from "node:path";
import { createAdminClient } from "../supabase/admin";

export interface GeminiCallParams {
  feature: string;
  refId?: string;
  prompt: string;
  systemInstruction?: string;
  model?: string;
  temperature?: number;
  maxOutputTokens?: number;
  jsonMode?: boolean;
}

export interface GeminiResult {
  text: string;
  promptTokens?: number;
  outputTokens?: number;
  latencyMs: number;
  model: string;
}

function readEnvValue(key: string): string | undefined {
  if (process.env[key]) return process.env[key]?.replace(/^["']|["']$/g, "").trim();
  try {
    const envPath = path.resolve(process.cwd(), ".env");
    if (fs.existsSync(envPath)) {
      const content = fs.readFileSync(envPath, "utf-8");
      const match = content.match(new RegExp(`^${key}=(.+)$`, "m"));
      if (match) {
        const cleaned = match[1].replace(/^["']|["']$/g, "").trim();
        process.env[key] = cleaned;
        return cleaned;
      }
    }
  } catch {
    // Non-fatal
  }
  return undefined;
}

async function callOpenRouter(params: GeminiCallParams, apiKey: string, start: number): Promise<GeminiResult> {
  const model = readEnvValue("OPENROUTER_MODEL") || "openai/gpt-4o-mini";
  const messages: Array<{ role: "system" | "user"; content: string }> = [];
  if (params.systemInstruction) {
    messages.push({ role: "system", content: params.systemInstruction });
  }
  messages.push({ role: "user", content: params.prompt });

  const payload: Record<string, unknown> = {
    model,
    messages,
    temperature: params.temperature ?? 0.3,
    ...(params.maxOutputTokens ? { max_tokens: params.maxOutputTokens } : {}),
    ...(params.jsonMode ? { response_format: { type: "json_object" } } : {}),
  };

  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://studio.okikeenterprises.com",
      "X-Title": "OKIKE Studio AI",
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(45_000),
  });

  const data = await res.json();
  if (!res.ok) {
    const errMsg = data?.error?.message || `OpenRouter API error (status ${res.status})`;
    throw new Error(errMsg);
  }

  const text = data?.choices?.[0]?.message?.content;
  if (typeof text !== "string" || !text.trim()) {
    throw new Error("OpenRouter returned empty content.");
  }

  return {
    text,
    promptTokens: data?.usage?.prompt_tokens,
    outputTokens: data?.usage?.completion_tokens,
    latencyMs: Date.now() - start,
    model,
  };
}

async function callGemini(params: GeminiCallParams, apiKey: string, start: number): Promise<GeminiResult> {
  const rawModel = params.model || readEnvValue("GEMINI_MODEL") || "gemini-2.5-flash";
  const primaryModel = rawModel === "gemini-3.5-flash" ? "gemini-2.5-flash" : rawModel;

  const body: Record<string, unknown> = {
    contents: [{ parts: [{ text: params.prompt }] }],
    generationConfig: {
      temperature: params.temperature ?? 0.3,
      ...(params.maxOutputTokens ? { maxOutputTokens: params.maxOutputTokens } : {}),
      ...(params.jsonMode ? { responseMimeType: "application/json" } : {}),
    },
  };

  if (params.systemInstruction) {
    body.systemInstruction = { parts: [{ text: params.systemInstruction }] };
  }

  const candidateModels = Array.from(
    new Set([primaryModel, "gemini-2.5-flash"].filter((m) => m !== "gemini-2.0-flash"))
  );
  let lastError: Error | null = null;

  for (const currentModel of candidateModels) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${currentModel}:generateContent`;
        const res = await fetch(endpoint, {
          method: "POST",
          headers: {
            "x-goog-api-key": apiKey,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(30_000),
        });

        const data = await res.json();
        if (!res.ok) {
          const errMsg = data?.error?.message || `Gemini API error (status ${res.status})`;
          if (res.status === 503 || res.status === 429) {
            await new Promise((r) => setTimeout(r, 900 * (attempt + 1)));
            continue;
          }
          throw new Error(errMsg);
        }

        const textPart = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (typeof textPart !== "string") {
          throw new Error("Gemini returned no text content.");
        }

        return {
          text: textPart,
          promptTokens: data.usageMetadata?.promptTokenCount,
          outputTokens: data.usageMetadata?.candidatesTokenCount,
          latencyMs: Date.now() - start,
          model: currentModel,
        };
      } catch (err: unknown) {
        lastError = err instanceof Error ? err : new Error(String(err));
      }
    }
  }

  throw lastError || new Error("Failed to generate content with Gemini.");
}

export async function generateGeminiContent(params: GeminiCallParams): Promise<GeminiResult> {
  const openRouterKey = readEnvValue("OPENROUTER_API_KEY");
  const geminiKey = readEnvValue("GEMINI_API_KEY");

  if (!openRouterKey && !geminiKey) {
    throw new Error("Neither OPENROUTER_API_KEY nor GEMINI_API_KEY is configured.");
  }

  const start = Date.now();
  let result: GeminiResult | null = null;
  let errorToLog: string | null = null;
  let usedModel = openRouterKey
    ? readEnvValue("OPENROUTER_MODEL") || "openai/gpt-4o-mini"
    : readEnvValue("GEMINI_MODEL") || "gemini-2.5-flash";

  try {
    // 1. Primary: OpenRouter (Coach Ziri / GPT-4o-mini) for fast, reliable responses
    if (openRouterKey) {
      try {
        result = await callOpenRouter(params, openRouterKey, start);
        usedModel = result.model;
        return result;
      } catch (orErr) {
        console.warn("OpenRouter failed, attempting Gemini fallback:", orErr);
        errorToLog = orErr instanceof Error ? orErr.message : String(orErr);
      }
    }

    // 2. Fallback: Google Gemini (gemini-2.5-flash / gemini-2.0-flash)
    if (geminiKey) {
      result = await callGemini(params, geminiKey, start);
      usedModel = result.model;
      errorToLog = null;
      return result;
    }

    throw new Error(errorToLog || "AI generation failed.");
  } catch (err) {
    errorToLog = err instanceof Error ? err.message : String(err);
    throw err;
  } finally {
    const latencyMs = Date.now() - start;
    try {
      const supabase = createAdminClient();
      await supabase.from("ai_runs").insert({
        feature: params.feature,
        model: usedModel,
        ref_id: params.refId ?? null,
        input_chars: params.prompt.length,
        output: result?.text ? { text: result.text.slice(0, 1000) } : null,
        prompt_tokens: result?.promptTokens ?? null,
        output_tokens: result?.outputTokens ?? null,
        latency_ms: latencyMs,
        ok: Boolean(result),
        error: errorToLog,
      });
    } catch {
      // Non-blocking log failure
    }
  }
}

export async function generateGeminiJson<T>(
  params: GeminiCallParams
): Promise<{ data: T; usage: GeminiResult }> {
  const system = [
    params.systemInstruction || "",
    "IMPORTANT: You MUST respond ONLY with valid JSON. Do not include markdown code fence formatting (e.g. no ```json). Return pure JSON text only.",
  ]
    .filter(Boolean)
    .join("\n\n");

  const result = await generateGeminiContent({
    ...params,
    systemInstruction: system,
    jsonMode: true,
  });

  let raw = result.text.trim();
  if (raw.startsWith("```json")) {
    raw = raw.replace(/^```json\s*/, "").replace(/\s*```$/, "");
  } else if (raw.startsWith("```")) {
    raw = raw.replace(/^```\s*/, "").replace(/\s*```$/, "");
  }

  const parsed = JSON.parse(raw) as T;
  return { data: parsed, usage: result };
}
