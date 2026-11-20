import "server-only";
import type { z } from "zod";

export type Effort = "none" | "low";

type Route = {
  name: string;
  url: string;
  key: string | undefined;
  model: string;
  /** Provider-specific parameters (token limit, temperature, reasoning). */
  params: (e: Effort) => Record<string, unknown>;
};

/**
 * Fallback chain (see docs/PRD.md §5):
 * 1. Luna via OpenRouter  2. Claude Haiku via OpenRouter  3. Luna via OpenAI directly (last resort)
 * Routes whose API key is missing are skipped, so OPENAI_API_KEY is optional.
 */
function routes(): Route[] {
  const or = (model: string): Route => ({
    name: `openrouter:${model}`,
    url: "https://openrouter.ai/api/v1/chat/completions",
    key: process.env.OPENROUTER_API_KEY,
    model,
    params: (e) => ({ max_tokens: 3000, temperature: 0.8, reasoning: { effort: e } }),
  });
  return [
    or("openai/gpt-6-luna"),
    or("anthropic/claude-haiku-5.5"),
    {
      name: "openai:gpt-6-luna",
      url: "https://api.openai.com/v1/chat/completions",
      key: process.env.OPENAI_API_KEY,
      model: "gpt-6-luna",
      // OpenAI's reasoning models take max_completion_tokens and only the default temperature.
      params: (e: Effort) => ({ max_completion_tokens: 4000, reasoning_effort: e }),
    },
  ].filter((r) => r.key);
}

export class LLMError extends Error {}

type Msg = { role: "system" | "user" | "assistant"; content: string };

async function callOnce(route: Route, messages: Msg[], effort: Effort, timeoutMs: number) {
  const res = await fetch(route.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${route.key}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://ai-storefront-generator.vercel.app",
      "X-Title": "AI Storefront Generator",
    },
    body: JSON.stringify({
      model: route.model,
      messages,
      response_format: { type: "json_object" },
      ...route.params(effort),
    }),
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.choices?.[0]?.message?.content) {
    throw new LLMError(`${route.name} HTTP ${res.status}: ${JSON.stringify(data?.error ?? data)?.slice(0, 200)}`);
  }
  return data.choices[0].message.content as string;
}

function parseJson(text: string): unknown {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  return JSON.parse(cleaned);
}

/**
 * Calls the model and returns output that passed `schema` and `check`.
 * Per route: one attempt, plus one repair attempt with the validation errors fed back.
 * Then moves to the next route. Throws LLMError only if every route fails.
 */
export async function generateJSON<T>(opts: {
  system: string;
  user: string;
  schema: z.ZodType<T>;
  /** Business rules beyond the schema. Return a list of problems (empty = ok). */
  check?: (value: T) => string[];
  effort: Effort;
  timeoutMs: number;
}): Promise<{ value: T; route: string; attempts: number }> {
  const all = routes();
  if (all.length === 0) throw new LLMError("No LLM API keys configured");
  let attempts = 0;
  const failures: string[] = [];
  // Hard ceiling across all routes so the creator never waits forever.
  const deadline = Date.now() + opts.timeoutMs * 2.5;

  for (const route of all) {
    const messages: Msg[] = [
      { role: "system", content: opts.system },
      { role: "user", content: opts.user },
    ];
    for (let attempt = 0; attempt < 2; attempt++) {
      const remaining = deadline - Date.now();
      if (remaining < 4000) break;
      attempts++;
      let text: string;
      try {
        text = await callOnce(route, messages, opts.effort, Math.min(opts.timeoutMs, remaining));
      } catch (e) {
        failures.push(String(e instanceof Error ? e.message : e));
        break; // network / provider problem → next route, don't retry same one
      }
      let problems: string[] = [];
      let value: T | undefined;
      try {
        const parsed = opts.schema.safeParse(parseJson(text));
        if (parsed.success) {
          value = parsed.data;
          problems = opts.check?.(parsed.data) ?? [];
        } else {
          problems = parsed.error.issues
            .slice(0, 8)
            .map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`);
        }
      } catch {
        problems = ["Response was not valid JSON."];
      }
      if (value !== undefined && problems.length === 0) {
        return { value, route: route.name, attempts };
      }
      failures.push(`${route.name}: ${problems.join("; ")}`);
      messages.push(
        { role: "assistant", content: text },
        {
          role: "user",
          content: `Your JSON had these problems:\n- ${problems.join("\n- ")}\nReturn the full corrected JSON only.`,
        },
      );
    }
  }
  console.error("LLM chain failed", failures);
  throw new LLMError("All model routes failed");
}
