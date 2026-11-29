// Desktop API-key vault (main process) with a fake OS credential store.
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createVault, migrateLegacyKey } from "../desktop/vault.mjs";

const fakeStore = (available = true, backend = "gnome_libsecret") => ({
  isEncryptionAvailable: () => available,
  encryptString: (s: string) => Buffer.from(`ENC:${Buffer.from(s).toString("base64")}`),
  decryptString: (b: Buffer) => Buffer.from(b.toString().slice(4), "base64").toString(),
  getSelectedStorageBackend: () => backend,
});
const dir = () => mkdtempSync(join(tmpdir(), "gp-vault-"));

describe("desktop vault", () => {
  it("stores the key encrypted, returns it, and removes it", () => {
    const file = join(dir(), "api-key.bin");
    const v = createVault(fakeStore(), file);
    expect(v.handle({ id: "1", op: "set", key: "sk-ant-secret" })).toEqual({ id: "1", ok: true });
    expect(readFileSync(file, "utf8")).not.toContain("sk-ant-secret"); // never plaintext on disk
    expect(v.handle({ id: "2", op: "get" }).key).toBe("sk-ant-secret");
    expect(v.handle({ id: "3", op: "status" }).status?.configured).toBe(true);
    v.handle({ id: "4", op: "clear" });
    expect(v.handle({ id: "5", op: "status" }).status?.configured).toBe(false);
  });

  it("refuses to save without a secure store (Linux basic_text fallback) and never echoes the key in errors", () => {
    const v = createVault(fakeStore(true, "basic_text"), join(dir(), "k"), "linux");
    const r = v.handle({ id: "1", op: "set", key: "sk-ant-secret" });
    expect(r.ok).toBe(false);
    expect(JSON.stringify(r)).not.toContain("sk-ant-secret");
    expect(v.status().secure).toBe(false);
  });

  it("moves a legacy plaintext key out of settings.json", () => {
    const d = dir();
    const settings = join(d, "settings.json");
    writeFileSync(settings, JSON.stringify({ provider: "anthropic", model: "claude-haiku-5-5", apiKey: "sk-ant-old" }));
    const v = createVault(fakeStore(), join(d, "api-key.bin"));
    migrateLegacyKey(v, settings, () => {});
    expect(JSON.parse(readFileSync(settings, "utf8"))).toEqual({ provider: "anthropic", model: "claude-haiku-5-5" });
    expect(v.get()).toBe("sk-ant-old");
  });
});
