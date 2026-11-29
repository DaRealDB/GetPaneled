import "server-only";
import { randomUUID } from "node:crypto";

/**
 * API key storage.
 * Desktop: the key lives in the Electron main process, encrypted with the OS credential store (safeStorage: DPAPI,
 * Keychain, libsecret). This server (an Electron utility process) asks for it over the parent message port and keeps it
 * only in memory. It never goes to the browser, the database, the settings file or logs.
 * Web: the operator's ANTHROPIC_API_KEY environment variable; there's no UI to change it.
 */

export type VaultStatus = { configured: boolean; secure: boolean; backend?: string; reason?: string };

type Port = { postMessage(m: unknown): void; on(ev: "message", fn: (e: { data: unknown }) => void): void };
const port = (process as unknown as { parentPort?: Port }).parentPort;
const desktopVault = process.env.GP_DESKTOP === "1" && !!port;

type Reply = { id: string; ok: boolean; error?: string; key?: string; status?: VaultStatus };
const pending = new Map<string, (r: Reply) => void>();
if (desktopVault)
  port!.on("message", (e) => {
    const r = e.data as Reply;
    if (r && typeof r.id === "string" && pending.has(r.id)) {
      pending.get(r.id)!(r);
      pending.delete(r.id);
    }
  });

function ask(op: "get" | "set" | "clear" | "status", key?: string): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const id = randomUUID();
    const timer = setTimeout(() => { pending.delete(id); reject(new Error("The desktop app didn't answer the key-storage request.")); }, 10_000);
    pending.set(id, (r) => { clearTimeout(timer); resolve(r); });
    port!.postMessage({ type: "vault", id, op, key });
  });
}

let cached: string | null | undefined; // undefined = not loaded yet

export async function getApiKey(): Promise<string | undefined> {
  if (!desktopVault) return process.env.ANTHROPIC_API_KEY || undefined;
  if (cached === undefined) {
    const r = await ask("get");
    if (!r.ok) throw new Error(r.error ?? "Couldn't read the API key from secure storage.");
    cached = r.key ?? null;
  }
  return cached ?? undefined;
}

export async function setApiKey(key: string) {
  if (!desktopVault) throw new Error("API keys can only be saved in the desktop app.");
  const r = await ask("set", key);
  if (!r.ok) throw new Error(r.error ?? "Couldn't save the API key securely.");
  cached = key;
}

export async function clearApiKey() {
  if (!desktopVault) throw new Error("API keys can only be removed in the desktop app.");
  const r = await ask("clear");
  if (!r.ok) throw new Error(r.error ?? "Couldn't remove the API key.");
  cached = null;
}

export async function vaultStatus(): Promise<VaultStatus> {
  if (!desktopVault) return { configured: !!process.env.ANTHROPIC_API_KEY, secure: true, backend: "environment" };
  const r = await ask("status");
  return r.status ?? { configured: false, secure: false, reason: r.error };
}
