"use strict";

/**
 * electron-builder afterPack: copies the staged runtime (build.ps1 → desktop/stage)
 * into resources/. Done here instead of extraResources because electron-builder
 * filters node_modules and .next out of those.
 */

const { cpSync, existsSync } = require("fs");
const path = require("path");

exports.default = async function afterPack(context) {
  const stage = path.join(context.packager.projectDir, "stage");
  const resources = path.join(context.appOutDir, "resources");
  for (const dir of ["web", "python", "server"]) {
    const src = path.join(stage, dir);
    if (!existsSync(src)) throw new Error(`[afterPack] ${src} fehlt — build.ps1 zuerst ausführen`);
    console.log(`[afterPack] kopiere ${dir} ...`);
    cpSync(src, path.join(resources, dir), { recursive: true });
  }
};
