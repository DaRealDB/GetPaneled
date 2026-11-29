// API key vault for the Electron main process. The key is encrypted with the OS credential store via safeStorage
// (Windows DPAPI, macOS Keychain, Linux libsecret/kwallet) and written as an opaque blob. Never logged.
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";

/** @param {{ isEncryptionAvailable(): boolean, encryptString(s: string): Buffer, decryptString(b: Buffer): string, getSelectedStorageBackend?: () => string }} safeStorage */
export function createVault(safeStorage, file, platform = process.platform) {
  const backend = () => (platform === "linux" && safeStorage.getSelectedStorageBackend ? safeStorage.getSelectedStorageBackend() : "os");
  // On Linux without a keyring, Electron falls back to a hard-coded key ("basic_text"): that's obfuscation, not security.
  const secure = () => safeStorage.isEncryptionAvailable() && backend() !== "basic_text";

  return {
    status() {
      return {
        configured: existsSync(file),
        secure: secure(),
        backend: backend(),
        reason: secure() ? undefined : "No secure credential store is available (on Linux, install and unlock GNOME Keyring or KWallet).",
      };
    },
    get() {
      return existsSync(file) ? safeStorage.decryptString(readFileSync(file)) : undefined;
    },
    set(key) {
      if (typeof key !== "string" || !key.trim()) throw new Error("Empty API key.");
      if (!secure()) throw new Error("This computer has no secure credential store, so the key wasn't saved. On Linux, install and unlock GNOME Keyring or KWallet.");
      writeFileSync(file, safeStorage.encryptString(key.trim()), { mode: 0o600 });
    },
    clear() {
      rmSync(file, { force: true });
    },
    /** Answers one request from the server process. Errors are returned, never thrown, and never include the key. */
    handle(msg) {
      try {
        if (msg.op === "status") return { id: msg.id, ok: true, status: this.status() };
        if (msg.op === "get") return { id: msg.id, ok: true, key: this.get() };
        if (msg.op === "set") { this.set(msg.key); return { id: msg.id, ok: true }; }
        if (msg.op === "clear") { this.clear(); return { id: msg.id, ok: true }; }
        return { id: msg.id, ok: false, error: "Unknown vault operation." };
      } catch (e) {
        return { id: msg.id, ok: false, error: e instanceof Error ? e.message : "Key storage failed." };
      }
    },
  };
}

/** Moves a key left in plaintext settings.json by version 0.1.0 into the vault, and strips it from the file. */
export function migrateLegacyKey(vault, settingsFile, log) {
  if (!existsSync(settingsFile)) return;
  try {
    const s = JSON.parse(readFileSync(settingsFile, "utf8"));
    if (!s.apiKey) return;
    if (vault.status().secure) vault.set(s.apiKey);
    else log("legacy API key dropped: no secure credential store; the user must re-enter it");
    delete s.apiKey;
    writeFileSync(settingsFile, JSON.stringify(s, null, 2), { mode: 0o600 });
    log("legacy API key moved out of settings.json");
  } catch (e) {
    log("legacy key migration failed:", e.message);
  }
}
