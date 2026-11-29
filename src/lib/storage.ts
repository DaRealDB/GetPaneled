import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

// shortcut: local private disk; move to private object storage + signed URLs before multi-server deploy.
const ROOT = path.resolve(process.env.UPLOAD_DIR ?? "./storage/uploads");

function resolveKey(key: string) {
  const full = path.resolve(ROOT, key);
  if (!full.startsWith(ROOT + path.sep)) throw new Error("Invalid storage key");
  return full;
}

export async function saveFile(projectId: string, ext: string, data: Buffer) {
  const key = `${projectId}/${randomUUID()}.${ext}`;
  const full = resolveKey(key);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, data);
  return key;
}

export const readStoredFile = (key: string) => readFile(resolveKey(key));

export async function deleteProjectFiles(projectId: string) {
  await rm(resolveKey(projectId), { recursive: true, force: true });
}

export async function deleteStoredFile(key: string) {
  await rm(resolveKey(key), { force: true });
}
