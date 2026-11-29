import "server-only";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

export type AISettings = { provider?: "claude-cli" | "anthropic"; apiKey?: string; model?: string };

// Desktop only: the app points GP_SETTINGS_FILE at a JSON file in the user's app-data folder.
// Never enabled for the hosted web app, where a global key set from the UI would be shared by every user.
const FILE = process.env.GP_SETTINGS_FILE;

export function readAISettings(): AISettings {
  if (!FILE || !existsSync(FILE)) return {};
  try {
    return JSON.parse(readFileSync(FILE, "utf8")) as AISettings;
  } catch {
    return {};
  }
}

export function writeAISettings(s: AISettings) {
  if (!FILE) throw new Error("AI settings can only be changed in the desktop app.");
  // shortcut: key stored as plain JSON in the user's own app-data folder (like most CLIs); use the OS keychain if that's not enough.
  writeFileSync(FILE, JSON.stringify(s, null, 2), { mode: 0o600 });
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
    apiKey: f.apiKey || process.env.ANTHROPIC_API_KEY || undefined,
    model: f.model || process.env.ANTHROPIC_MODEL || "claude-opus-5-5",
    cliModel: process.env.CLAUDE_CLI_MODEL || "opus",
    cliPath: claudeCliPath(),
  };
}

/** Whether analysis can run at all; used to steer desktop users to setup instead of a failed job. */
export function aiReady(): boolean {
  const c = aiConfig();
  if (c.provider === "anthropic") return !!c.apiKey;
  return c.cliPath === "claude" || existsSync(c.cliPath);
}
