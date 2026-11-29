import "server-only";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod/v4";
import { aiConfig } from "./settings";

export class AIUnavailableError extends Error {}

export type JsonRequest<T> = {
  /** Privileged instructions. Never put manuscript text here. */
  system: string;
  /** Untrusted content (manuscript excerpts, student answers) goes here, delimited by the caller. */
  prompt: string;
  /** Output schema: sent to the model as JSON Schema, then re-validated on our side. */
  schema: z.ZodType<T>;
};

export interface AIProvider {
  generateJson<T>(req: JsonRequest<T>): Promise<T>;
}

/** Runs Claude through the local Claude Code CLI, billed to the signed-in Claude subscription. */
class ClaudeCliProvider implements AIProvider {
  constructor(private bin: string, private model: string) {}

  async generateJson<T>(req: JsonRequest<T>): Promise<T> {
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

    let result: { is_error?: boolean; result?: string; structured_output?: unknown };
    try {
      result = JSON.parse(stdout);
    } catch {
      throw new AIUnavailableError("Claude CLI returned non-JSON output.");
    }
    if (result.is_error || result.structured_output === undefined)
      throw new AIUnavailableError(result.result || "The AI service returned an error.");
    const parsed = req.schema.safeParse(result.structured_output);
    if (!parsed.success) throw new AIUnavailableError("The AI response did not match the expected format.");
    return parsed.data;
  }
}

/** Claude via the Anthropic API (ANTHROPIC_API_KEY or `ant auth login` credentials). For hosted, multi-user use. */
class AnthropicApiProvider implements AIProvider {
  private client: Anthropic;
  constructor(apiKey: string | undefined, private model: string) {
    this.client = new Anthropic({ apiKey });
  }

  async generateJson<T>(req: JsonRequest<T>): Promise<T> {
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
      if (e instanceof Anthropic.AuthenticationError) throw new AIUnavailableError("The Anthropic API key is missing or invalid.");
      if (e instanceof Anthropic.RateLimitError) throw new AIUnavailableError("The AI service is busy (rate limited). Try again in a minute.");
      if (e instanceof Anthropic.APIConnectionError) throw new AIUnavailableError("Couldn't reach the AI service. Check your connection.");
      if (e instanceof Anthropic.APIError) throw new AIUnavailableError(`The AI service returned an error (${e.status}).`);
      throw e;
    }
    if (message.stop_reason === "refusal") throw new AIUnavailableError("The AI declined to process this content.");
    if (message.stop_reason === "max_tokens") throw new AIUnavailableError("The AI response was cut off. Try again.");
    const parsed = req.schema.safeParse(message.parsed_output);
    if (!parsed.success) throw new AIUnavailableError("The AI response did not match the expected format.");
    return parsed.data;
  }
}

/** Built per call (cheap) so a key saved in desktop Settings applies without a restart. */
export function getAI(): AIProvider {
  const c = aiConfig();
  if (c.provider === "claude-cli") return new ClaudeCliProvider(c.cliPath, c.cliModel);
  if (c.provider === "anthropic") {
    if (!c.apiKey) throw new AIUnavailableError("No Anthropic API key is set. Add one in Settings.");
    return new AnthropicApiProvider(c.apiKey, c.model);
  }
  throw new AIUnavailableError(`Unknown AI_PROVIDER "${c.provider}". Use "claude-cli" or "anthropic".`);
}
