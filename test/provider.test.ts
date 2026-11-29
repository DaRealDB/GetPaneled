// AI gate and the Anthropic adapter with a fake client (no network): mode gating, validation, error mapping, redaction.
import Anthropic from "@anthropic-ai/sdk";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod/v4";

const schema = z.strictObject({ text: z.string() });
const req = { system: "s", prompt: "p", schema };

async function adapter(finalMessage: () => Promise<unknown>) {
  const { _adapters } = await import("@/lib/ai/provider");
  const a = new _adapters.AnthropicApiProvider("test-key", "claude-opus-5-5");
  const stream = vi.fn(() => ({ finalMessage }));
  (a as unknown as { client: unknown }).client = { beta: { messages: { stream } } };
  return { a, stream };
}

let saved: NodeJS.ProcessEnv;
beforeEach(() => (saved = { ...process.env }));
afterEach(() => (process.env = saved));

describe("getAI gate", () => {
  it("refuses outside AI-Enhanced Mode and names the provider/model it will use", async () => {
    vi.resetModules();
    delete process.env.AI_PROVIDER;
    const { getAI, StandardModeError } = await import("@/lib/ai/provider");
    expect(() => getAI({ mode: "standard", task: "defense_turn" })).toThrow(StandardModeError);
    expect(getAI({ mode: "ai", task: "defense_turn" }).label).toMatch(/^Claude Code · /);
    process.env.AI_PROVIDER = "anthropic";
    process.env.ANTHROPIC_MODEL = "claude-haiku-5-5";
    expect(getAI({ mode: "ai", task: "defense_turn" }).label).toBe("Anthropic · claude-haiku-5-5");
  });

  it("fails clearly without a key or with an unknown provider", async () => {
    vi.resetModules();
    process.env.AI_PROVIDER = "anthropic";
    delete process.env.ANTHROPIC_API_KEY;
    const { getAI } = await import("@/lib/ai/provider");
    await expect(getAI({ mode: "ai", task: "connection_test" }).generateJson(req)).rejects.toThrow(/No Anthropic API key/);
    process.env.AI_PROVIDER = "gpt";
    await expect(getAI({ mode: "ai", task: "connection_test" }).generateJson(req)).rejects.toThrow(/Unknown AI_PROVIDER/);
  });

  it("redacts keys from messages", async () => {
    const { redact } = await import("@/lib/ai/provider");
    expect(redact("bad key sk-ant-api03-AbC_123-xyz rejected")).toBe("bad key sk-ant-… rejected");
  });
});

describe("AnthropicApiProvider", () => {
  it("returns validated structured output with usage, and sends the documented request shape", async () => {
    const { a, stream } = await adapter(async () => ({ stop_reason: "end_turn", parsed_output: { text: "hi" }, usage: { input_tokens: 12, output_tokens: 3 } }));
    await expect(a.generateJson(req)).resolves.toEqual({ data: { text: "hi" }, usage: { input: 12, output: 3 } });
    expect(stream).toHaveBeenCalledWith(
      expect.objectContaining({ model: "claude-opus-5-5", system: "s", fallbacks: "default", betas: ["server-side-fallback-2026-07-01"] }),
    );
  });

  it("rejects refusals, truncation and malformed output", async () => {
    for (const msg of [
      { stop_reason: "refusal", parsed_output: null },
      { stop_reason: "max_tokens", parsed_output: null },
      { stop_reason: "end_turn", parsed_output: { wrong: 1 } },
    ]) {
      const { a } = await adapter(async () => msg);
      await expect(a.generateJson(req)).rejects.toThrow(/declined|cut off|expected format/);
    }
  });

  it("maps SDK errors to friendly messages", async () => {
    const cases: [unknown, RegExp][] = [
      [new Anthropic.AuthenticationError(401, undefined, "bad key", new Headers()), /missing, invalid or revoked/],
      [new Anthropic.RateLimitError(429, undefined, "slow down", new Headers()), /rate-limiting|credit/],
      [new Anthropic.NotFoundError(404, undefined, "no model", new Headers()), /model isn't available/],
    ];
    for (const [err, re] of cases) {
      const { a } = await adapter(async () => { throw err; });
      await expect(a.generateJson(req)).rejects.toThrow(re);
    }
  });
});

describe("desktop AI settings file", () => {
  it("overrides the environment and ignores any legacy plaintext key", async () => {
    const { mkdtempSync, writeFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const { tmpdir } = await import("node:os");
    const file = join(mkdtempSync(join(tmpdir(), "gp-")), "settings.json");
    process.env.GP_SETTINGS_FILE = file;
    process.env.AI_PROVIDER = "claude-cli";
    writeFileSync(file, JSON.stringify({ provider: "anthropic", model: "claude-haiku-5-5", apiKey: "sk-ant-legacy" }));
    vi.resetModules();
    const { aiConfig, readAISettings } = await import("@/lib/ai/settings");
    expect(aiConfig()).toMatchObject({ provider: "anthropic", model: "claude-haiku-5-5" });
    expect(readAISettings()).not.toHaveProperty("apiKey");
  });
});
