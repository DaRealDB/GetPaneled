// electron-builder always drops node_modules from extraResources, so copy the standalone server in after packing
// (before the installer is made, and before macOS signing).
const { cpSync, existsSync } = require("node:fs");
const path = require("node:path");

exports.default = async (ctx) => {
  const src = path.join(__dirname, "server");
  if (!existsSync(path.join(src, "server.js"))) throw new Error("desktop/server is missing. Run `npm run build:server` first.");
  const resources = ctx.electronPlatformName === "darwin"
    ? path.join(ctx.appOutDir, `${ctx.packager.appInfo.productFilename}.app`, "Contents", "Resources")
    : path.join(ctx.appOutDir, "resources");
  cpSync(src, path.join(resources, "server"), { recursive: true });
  cpSync(path.join(__dirname, "..", "THIRD_PARTY_NOTICES.md"), path.join(resources, "THIRD_PARTY_NOTICES.md"));
};
