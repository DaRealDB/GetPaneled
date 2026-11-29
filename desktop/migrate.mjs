// Applies prisma/migrations/*/migration.sql in order, once each. Replaces `prisma migrate deploy` so the app
// doesn't have to ship the Prisma CLI and its schema engine.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

export async function migrate(client, dir) {
  await client.query("CREATE TABLE IF NOT EXISTS _gp_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
  const done = new Set((await client.query("SELECT name FROM _gp_migrations")).rows.map((r) => r.name));
  const pending = readdirSync(dir).filter((d) => existsSync(path.join(dir, d, "migration.sql")) && !done.has(d)).sort();
  for (const name of pending) {
    const sql = readFileSync(path.join(dir, name, "migration.sql"), "utf8");
    await client.query("BEGIN");
    try {
      await client.query(sql); // no parameters: simple protocol, so multi-statement files run as-is
      await client.query("INSERT INTO _gp_migrations (name) VALUES ($1)", [name]);
      await client.query("COMMIT");
    } catch (e) {
      await client.query("ROLLBACK");
      throw new Error(`Migration ${name} failed: ${e.message}`);
    }
  }
  return pending;
}
