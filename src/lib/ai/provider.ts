import "server-only";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod/v4";
import { db } from "@/lib/db";
import { aiConfig, resolveApiKey } from "./settings";

export class AIUnavailableError extends Error {}
/** Thrown when anything tries to use AI outside AI-Enhanced Mode. Standard Mode must never reach a provider. */
export class StandardModeError extends AIUnavailableError {}

export type JsonRequest<T> = {
  /** Privileged instructions. Never put manuscript text here. */
  system: string;
  /** Untrusted content (manuscript excerpts, student answers) goes here, delimited by the caller. */
  prompt: string;
  /** Output schema: sent to the model as JSON Schema, then re-validated on our side. */
  schema: z.ZodType<T>;
};

type Usage = { input?: number; output?: number };
interface Adapter {
  generateJson<T>(req: JsonRequest<T>): Promise<{ data: T; usage?: Usage }>;
}

type TokenUsage = { input_tokens?: number | null; output_tokens?: number | null; cache_creation_input_tokens?: number | null; cache_read_input_tokens?: number | null };
/** Total input includes cached reads and writes, which providers report separately. */
const toUsage = (u?: TokenUsage): Usage | undefined =>
  u ? { input: (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0), output: u.output_tokens ?? undefined } : undefined;

/** Keys never belong in logs or stored error messages. */
export const redact = (s: string) => s.replace(/sk-ant-[A-Za-z0-9_-]+/g, "sk-ant-…");

/** Runs Claude through the local Claude Code CLI, billed to the signed-in Claude subscription. */
class ClaudeCliProvider implements Adapter {
  constructor(private bin: string, private model: string) {}

  async generateJson<T>(req: JsonRequest<T>) {
    if (process.platform === "win32" && !existsSync(this.bin))
      throw new AIUnavailableError(`Claude Code isn't installed at ${this.bin}. Install it and sign in, or add an Anthropic API key in Settings.`);
    const jsonSchema = z.toJSONSchema(req.schema) as Record<string, unknown>;
    delete jsonSchema.$schema;
    const args = [
      "-p",
      "--model", this.model,
      "--output-format", "json",
      "--tools", "", // no file/bash/web access: pure text-in, JSON-out
      "--setting-sources", "",
      "--system-prompt", req.system,
      "--json-schema", JSON.stringify(jsonSchema),
    ];
    const stdout = await new Promise<string>((resolve, reject) => {
      // No shell: arguments are passed verbatim, so prompt text can't inject commands.
      const child = spawn(this.bin, args, { cwd: process.env.TEMP || process.env.TMPDIR || undefined });
      let out = "";
      let err = "";
      const timer = setTimeout(() => child.kill(), 600_000); // whole-manuscript analysis can take minutes
      child.stdout.on("data", (d) => (out += d));
      child.stderr.on("data", (d) => (err += d));
      child.on("error", (e) => reject(new AIUnavailableError(`Could not start Claude CLI: ${e.message}`)));
      child.on("close", (code) => {
        clearTimeout(timer);
        if (out) resolve(out);
        else reject(new AIUnavailableError(`Claude CLI exited ${code}: ${err.slice(0, 300)}`));
      });
      child.stdin.end(req.prompt);
    });

    let result: { is_error?: boolean; result?: string; structured_output?: unknown; usage?: TokenUsage };
    try {
      result = JSON.parse(stdout);
    } catch {
      throw new AIUnavailableError("Claude CLI returned non-JSON output.");
    }
    if (result.is_error || result.structured_output === undefined)
      throw new AIUnavailableError(result.result || "The AI service returned an error.");
    const parsed = req.schema.safeParse(result.structured_output);
    if (!parsed.success) throw new AIUnavailableError("The AI response did not match the expected format.");
    return { data: parsed.data, usage: toUsage(result.usage) };
  }
}

/** Claude via the Anthropic API with the user's own key (BYOK) or the operator's key on a hosted site. */
class AnthropicApiProvider implements Adapter {
  private client: Anthropic;
  constructor(apiKey: string, private model: string) {
    this.client = new Anthropic({ apiKey, maxRetries: 2 }); // bounded retries: never loop on expensive requests
  }

  async generateJson<T>(req: JsonRequest<T>) {
    let message;
    try {
      // Streamed: whole-manuscript analysis has long input and output.
      message = await this.client.beta.messages
        .stream({
          model: this.model,
          max_tokens: 64000,
          system: req.system,
          messages: [{ role: "user", content: req.prompt }],
          output_config: { format: betaZodOutputFormat(req.schema), effort: "high" },
          // On a safety decline the API retries on a fallback model in the same call.
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
        })
        .finalMessage();
    } catch (e) {
      if (e instanceof Anthropic.AuthenticationError) throw new AIUnavailableError("The Anthropic API key is missing, invalid or revoked. Check it in Settings.");
      if (e instanceof Anthropic.PermissionDeniedError) throw new AIUnavailableError("This API key isn't allowed to use the selected model. Pick another model in Settings or check your Anthropic console.");
      if (e instanceof Anthropic.NotFoundError) throw new AIUnavailableError("The selected model isn't available to this API key. Pick another model in Settings.");
      if (e instanceof Anthropic.RateLimitError) throw new AIUnavailableError("Anthropic is rate-limiting this key, or its credit has run out. Try again later or check your Anthropic console.");
      if (e instanceof Anthropic.APIConnectionError) throw new AIUnavailableError("Couldn't reach Anthropic. Check your internet connection, or switch to Standard Mode for a new session.");
      if (e instanceof Anthropic.APIError) throw new AIUnavailableError(`Anthropic returned an error (${e.status}). Try again in a minute.`);
      throw e;
    }
    if (message.stop_reason === "refusal") throw new AIUnavailableError("The AI declined to process this content.");
    if (message.stop_reason === "max_tokens") throw new AIUnavailableError("The AI response was cut off. Try again.");
    const parsed = req.schema.safeParse(message.parsed_output);
    if (!parsed.success) throw new AIUnavailableError("The AI response did not match the expected format.");
    return { data: parsed.data, usage: toUsage(message.usage as TokenUsage | undefined) };
  }
}

export type AITask = "manuscript_profile" | "defense_turn" | "assist" | "presentation" | "connection_test";
export type AIContext = { mode: string | null | undefined; task: AITask; userId?: string | null };

/** Human-readable "who will process this", shown before requests and stored with AI results. */
export function aiIdentity() {
  const c = aiConfig();
  return c.provider === "anthropic"
    ? { provider: "Anthropic", model: c.model, label: `Anthropic · ${c.model}` }
    : { provider: "Claude Code", model: c.cliModel, label: `Claude Code · ${c.cliModel}` };
}

/**
 * The only way to reach an AI provider. Refuses unless the caller's mode is AI-Enhanced, so Standard Mode can't call a
 * provider by accident, and records every request (task, model, status, timing, token counts; never content or keys).
 */
export function getAI(ctx: AIContext) {
  if (ctx.mode !== "ai") throw new StandardModeError("Standard Mode doesn't use AI. Switch to AI-Enhanced Mode in Settings to use this.");
  const id = aiIdentity();
  return {
    ...id,
    async generateJson<T>(req: JsonRequest<T>): Promise<T> {
      const t0 = Date.now();
      try {
        const { data, usage } = await (await adapter()).generateJson(req);
        void logUsage(ctx, id, "ok", Date.now() - t0, usage);
        return data;
      } catch (e) {
        const msg = redact(e instanceof Error ? e.message : String(e));
        void logUsage(ctx, id, "error", Date.now() - t0, undefined, msg);
        throw e instanceof AIUnavailableError ? new AIUnavailableError(msg) : e;
      }
    },
  };
}

async function adapter(): Promise<Adapter> {
  const c = aiConfig();
  if (c.provider === "claude-cli") return new ClaudeCliProvider(c.cliPath, c.cliModel);
  if (c.provider === "anthropic") {
    const key = await resolveApiKey();
    if (!key) throw new AIUnavailableError("No Anthropic API key is set. Add one in Settings.");
    return new AnthropicApiProvider(key, c.model);
  }
  throw new AIUnavailableError(`Unknown AI_PROVIDER "${c.provider}". Use "claude-cli" or "anthropic".`);
}

async function logUsage(ctx: AIContext, id: { provider: string; model: string }, status: "ok" | "error", latencyMs: number, usage?: Usage, error?: string) {
  await db.aIUsageEvent
    .create({
      data: { userId: ctx.userId ?? null, provider: id.provider, model: id.model, task: ctx.task, status, error: error?.slice(0, 300), latencyMs, inputTokens: usage?.input ?? null, outputTokens: usage?.output ?? null },
    })
    .catch(() => {}); // logging must never break the request
}

/** Test seam: build an adapter directly (used by unit tests with a fake client). */
export const _adapters = { ClaudeCliProvider, AnthropicApiProvider };
