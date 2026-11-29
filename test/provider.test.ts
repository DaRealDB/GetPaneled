// The Anthropic API adapter with a fake client (no network): selection, validation and error mapping.
import Anthropic from "@anthropic-ai/sdk";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod/v4";

const schema = z.strictObject({ text: z.string() });
const req = { system: "s", prompt: "p", schema };

async function apiProvider(finalMessage: () => Promise<unknown>) {
  vi.resetModules();
  process.env.AI_PROVIDER = "anthropic";
  process.env.ANTHROPIC_API_KEY = "test-key";
  const { getAI } = await import("@/lib/ai/provider");
  const ai = getAI();
  const stream = vi.fn(() => ({ finalMessage }));
  (ai as unknown as { client: unknown }).client = { beta: { messages: { stream } } };
  return { ai, stream };
}

let saved: NodeJS.ProcessEnv;
beforeEach(() => (saved = { ...process.env }));
afterEach(() => (process.env = saved));

describe("getAI", () => {
  it("defaults to the Claude CLI and rejects unknown providers", async () => {
    vi.resetModules();
    delete process.env.AI_PROVIDER;
    const { getAI } = await import("@/lib/ai/provider");
    expect(getAI().constructor.name).toBe("ClaudeCliProvider");
    vi.resetModules();
    process.env.AI_PROVIDER = "gpt";
    const again = await import("@/lib/ai/provider");
    expect(() => again.getAI()).toThrow(/Unknown AI_PROVIDER/);
  });
});

describe("AnthropicApiProvider", () => {
  it("returns validated structured output and sends the documented request shape", async () => {
    const { ai, stream } = await apiProvider(async () => ({ stop_reason: "end_turn", parsed_output: { text: "hi" } }));
    await expect(ai.generateJson(req)).resolves.toEqual({ text: "hi" });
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
      const { ai } = await apiProvider(async () => msg);
      await expect(ai.generateJson(req)).rejects.toThrow(/declined|cut off|expected format/);
    }
  });

  it("maps SDK errors to friendly messages", async () => {
    const auth = new Anthropic.AuthenticationError(401, undefined, "bad key", new Headers());
    const { ai } = await apiProvider(async () => { throw auth; });
    await expect(ai.generateJson(req)).rejects.toThrow("The Anthropic API key is missing or invalid.");
  });
});

describe("desktop AI settings file", () => {
  it("overrides the environment and requires a key for the API provider", async () => {
    const { mkdtempSync, writeFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const { tmpdir } = await import("node:os");
    const file = join(mkdtempSync(join(tmpdir(), "gp-")), "settings.json");
    process.env.GP_SETTINGS_FILE = file;
    process.env.AI_PROVIDER = "claude-cli";
    delete process.env.ANTHROPIC_API_KEY;
    writeFileSync(file, JSON.stringify({ provider: "anthropic" }));
    vi.resetModules();
    const { getAI } = await import("@/lib/ai/provider");
    expect(() => getAI()).toThrow(/No Anthropic API key/);
    writeFileSync(file, JSON.stringify({ provider: "anthropic", apiKey: "k", model: "claude-haiku-5-5" }));
    const ai = getAI(); // re-read per call: no restart needed
    expect(ai.constructor.name).toBe("AnthropicApiProvider");
    expect((ai as unknown as { model: string }).model).toBe("claude-haiku-5-5");
  });
});
