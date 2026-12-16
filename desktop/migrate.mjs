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

/**
 * Older installs created the database in the Windows code page (WIN1252), which rejects characters like "→".
 * Copies it into a new UTF-8 database and swaps the names; the old one is kept as `<name>_win1252_<time>`.
 * `connect(db)` returns a connected pg client for that database.
 */
export async function ensureUtf8(connect, name, migrationsDir, log = () => {}) {
  const admin = await connect("postgres");
  try {
    const { rows } = await admin.query("SELECT pg_encoding_to_char(encoding) AS enc FROM pg_database WHERE datname = $1", [name]);
    if (rows[0]?.enc === "UTF8") return false;
    log(`converting database ${name} from ${rows[0]?.enc} to UTF8`);
    const tmp = `${name}_utf8`, old = `${name}_win1252_${Date.now()}`;
    await admin.query(`DROP DATABASE IF EXISTS "${tmp}"`); // leftover from an interrupted attempt
    await admin.query(`CREATE DATABASE "${tmp}" TEMPLATE template0 ENCODING 'UTF8' LC_COLLATE 'C' LC_CTYPE 'C'`);
    const src = await connect(name), dst = await connect(tmp);
    try {
      await migrate(src, migrationsDir);
      await migrate(dst, migrationsDir);
      const tables = (await src.query("SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_gp_migrations'")).rows.map((r) => `"${r.tablename}"`);
      await dst.query("BEGIN");
      await dst.query("SET LOCAL session_replication_role = replica"); // skip FK checks so table order doesn't matter
      // shortcut: each table goes through one JSON value in memory; fine for a single user's data, batch it if tables get huge.
      for (const t of tables) {
        const { rows: [{ j }] } = await src.query(`SELECT coalesce(json_agg(x), '[]'::json) AS j FROM ${t} x`);
        await dst.query(`INSERT INTO ${t} SELECT * FROM json_populate_recordset(NULL::${t}, $1::json)`, [JSON.stringify(j)]);
      }
      await dst.query("COMMIT");
    } finally {
      await src.end();
      await dst.end();
    }
    await admin.query(`ALTER DATABASE "${name}" RENAME TO "${old}"`);
    await admin.query(`ALTER DATABASE "${tmp}" RENAME TO "${name}"`);
    log(`database converted; previous copy kept as ${old}`);
    return true;
  } finally {
    await admin.end();
  }
}
