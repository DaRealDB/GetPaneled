import "server-only";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { getApiKey, vaultStatus } from "./vault";

/** Non-secret AI preferences. The API key is never stored here; see vault.ts. */
export type AISettings = { provider?: "claude-cli" | "anthropic"; model?: string };

// Desktop only: the app points GP_SETTINGS_FILE at a JSON file in the user's app-data folder.
// Never enabled for the hosted web app, where a global setting changed from the UI would affect every user.
const FILE = process.env.GP_SETTINGS_FILE;

export function readAISettings(): AISettings {
  if (!FILE || !existsSync(FILE)) return {};
  try {
    const { provider, model } = JSON.parse(readFileSync(FILE, "utf8")) as AISettings & { apiKey?: unknown };
    return { provider, model }; // ignore any legacy plaintext apiKey; the desktop app migrates it to the vault
  } catch {
    return {};
  }
}

export function writeAISettings(s: AISettings) {
  if (!FILE) throw new Error("AI settings can only be changed in the desktop app.");
  writeFileSync(FILE, JSON.stringify({ provider: s.provider, model: s.model }, null, 2), { mode: 0o600 });
}

export function claudeCliPath() {
  return (
    process.env.CLAUDE_CLI_PATH ||
    (process.platform === "win32" && process.env.APPDATA
      ? path.join(process.env.APPDATA, "npm/node_modules/@anthropic-ai/claude-code/bin/claude.exe")
      : "claude")
  );
}

/** Effective AI config: the desktop settings file wins over environment variables. */
export function aiConfig() {
  const f = readAISettings();
  return {
    provider: f.provider ?? process.env.AI_PROVIDER ?? "claude-cli",
    model: f.model || process.env.ANTHROPIC_MODEL || "claude-opus-5-5",
    cliModel: process.env.CLAUDE_CLI_MODEL || "opus",
    cliPath: claudeCliPath(),
  };
}

export const resolveApiKey = getApiKey;

export const cliInstalled = () => {
  const p = claudeCliPath();
  return p === "claude" || existsSync(p);
};

/** Whether AI-Enhanced Mode can run at all with the current configuration. */
export async function aiReady(): Promise<boolean> {
  const c = aiConfig();
  if (c.provider === "anthropic") return (await vaultStatus()).configured;
  return cliInstalled();
}
