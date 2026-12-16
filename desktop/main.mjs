// GetPaneled desktop shell: bundled Postgres + the Next.js server, shown in an app window.
import { app, BrowserWindow, dialog, safeStorage, session, shell, utilityProcess } from "electron";
import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import EmbeddedPostgres from "embedded-postgres";
import pg from "pg";
import { ensureUtf8, migrate } from "./migrate.mjs";
import { createVault, migrateLegacyKey } from "./vault.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
// Packaged: the Next.js standalone server is copied to resources/server. Dev (`npm start`): desktop/server.
const serverDir = app.isPackaged ? path.join(process.resourcesPath, "server") : path.join(here, "server");
const data = app.getPath("userData");
const logFile = path.join(data, "getpaneled.log");
const log = (...a) => { try { appendFileSync(logFile, `[${new Date().toISOString()}] ${a.join(" ")}\n`); } catch {} };

let win = null;
let db = null;
let dbDir = null;
let server = null;
let quitting = false;

const primary = app.requestSingleInstanceLock();
if (!primary) app.quit();
app.on("second-instance", () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer().once("error", reject);
    s.listen(0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => resolve(port)); });
  });
}

/** A random secret created on first run and kept in the app-data folder. */
function secret(name) {
  const file = path.join(data, name);
  if (existsSync(file)) return readFileSync(file, "utf8").trim();
  const v = randomBytes(24).toString("hex");
  writeFileSync(file, v, { mode: 0o600 });
  return v;
}

const status = (msg) => win?.webContents.executeJavaScript(`document.getElementById("msg").textContent = ${JSON.stringify(msg)}`).catch(() => {});

async function startDatabase() {
  const dir = (dbDir = path.join(data, "postgres"));
  const password = secret("db-password");
  const port = await freePort();
  db = new EmbeddedPostgres({ databaseDir: dir, user: "getpaneled", password, port, persistent: true, initdbFlags: ["--encoding=UTF8", "--locale=C"], onLog: (m) => log("[pg]", m), onError: (m) => log("[pg:err]", m) });
  const fresh = !existsSync(path.join(dir, "PG_VERSION"));
  if (fresh) { status("Setting up your local database (first run only)…"); await db.initialise(); }
  await db.start();
  if (fresh) await db.createDatabase("getpaneled");
  const urlFor = (name) => `postgresql://getpaneled:${password}@127.0.0.1:${port}/${name}`;
  const url = urlFor("getpaneled");
  const connect = async (name) => { const c = new pg.Client({ connectionString: urlFor(name) }); await c.connect(); return c; };
  if (!fresh) {
    status("Updating your local database…");
    await ensureUtf8(connect, "getpaneled", path.join(serverDir, "prisma", "migrations"), log);
  }
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    const applied = await migrate(client, path.join(serverDir, "prisma", "migrations"));
    if (applied.length) log("migrations applied:", applied.join(", "));
  } finally {
    await client.end();
  }
  return url;
}

let vault = null;

async function startServer(databaseUrl, token) {
  vault = createVault(safeStorage, path.join(data, "api-key.bin"));
  migrateLegacyKey(vault, path.join(data, "settings.json"), log);
  const port = await freePort();
  const uploads = path.join(data, "uploads");
  mkdirSync(uploads, { recursive: true });
  server = utilityProcess.fork(path.join(serverDir, "server.js"), [], {
    cwd: serverDir,
    stdio: "pipe",
    serviceName: "GetPaneled server",
    env: {
      ...process.env,
      NODE_ENV: "production",
      PORT: String(port),
      HOSTNAME: "127.0.0.1",
      DATABASE_URL: databaseUrl,
      UPLOAD_DIR: uploads,
      GP_DESKTOP: "1",
      GP_DESKTOP_TOKEN: token,
      GP_SETTINGS_FILE: path.join(data, "settings.json"),
      GP_DATA_DIR: data,
    },
  });
  // The server asks the main process for the API key; it's decrypted here and sent only over this private channel.
  server.on("message", (msg) => { if (msg && msg.type === "vault") server.postMessage(vault.handle(msg)); });
  server.stdout?.on("data", (d) => log("[server]", String(d).trimEnd()));
  server.stderr?.on("data", (d) => log("[server:err]", String(d).trimEnd()));
  server.on("exit", (code) => {
    log("server exited", code);
    if (!quitting) fail(new Error(`The GetPaneled server stopped unexpectedly (code ${code}).`));
  });
  const url = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 120; i++) {
    try { if ((await fetch(`${url}/login`)).ok) return url; } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("The GetPaneled server didn't start within 60 seconds.");
}

function fail(err) {
  log("FATAL", err.stack || err.message);
  dialog.showErrorBox("GetPaneled couldn't start", `${err.message}\n\nDetails are in:\n${logFile}`);
  app.quit();
}

async function boot() {
  win = new BrowserWindow({
    width: 1280, height: 860, minWidth: 380, minHeight: 600, backgroundColor: "#070b16", autoHideMenuBar: true, title: "GetPaneled",
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  await win.loadFile(path.join(here, "loading.html"));
  status("Starting the database…");
  const databaseUrl = await startDatabase();
  status("Starting GetPaneled…");
  const token = randomBytes(32).toString("hex");
  const url = await startServer(databaseUrl, token);
  await session.defaultSession.cookies.set({ url, name: "gp_desktop", value: token, httpOnly: true, sameSite: "strict" });

  // Links to other sites open in the normal browser; the app window stays on the local server.
  win.webContents.setWindowOpenHandler(({ url: target }) => {
    if (/^https?:\/\//.test(target) && !target.startsWith(url)) shell.openExternal(target);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (e, target) => {
    if (!target.startsWith(url)) { e.preventDefault(); if (/^https?:\/\//.test(target)) shell.openExternal(target); }
  });
  await win.loadURL(`${url}/dashboard`);
}

/** Clean shutdown with pg_ctl (the library force-kills on Windows, which forces crash recovery on the next start). */
async function stopDatabase() {
  if (!db) return;
  try {
    const plat = process.platform === "win32" ? "windows" : process.platform;
    const { pg_ctl } = await import(`@embedded-postgres/${plat}-${process.arch}`);
    await new Promise((resolve, reject) => execFile(pg_ctl, ["stop", "-D", dbDir, "-m", "fast", "-w", "-t", "20"], (err) => (err ? reject(err) : resolve())));
  } catch (err) {
    log("pg_ctl stop failed, force-stopping:", err.message);
    try { await db.stop(); } catch (e) { log("db stop failed", e.message); }
  }
}

app.whenReady().then(() => primary && boot().catch(fail));
app.on("window-all-closed", () => app.quit());
app.on("before-quit", async (e) => {
  if (quitting) return;
  quitting = true;
  e.preventDefault();
  server?.kill();
  await stopDatabase();
  app.exit(0);
});
