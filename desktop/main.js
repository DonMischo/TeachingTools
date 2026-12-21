"use strict";

/**
 * TT - Teaching Tools als Windows-App: startet PostgreSQL, API und Web auf diesem
 * Rechner und zeigt TT im Fenster. Schüler·innen erreichen es im selben Netz unter
 * http://<IP dieses Rechners>:<Port> (steht im Fenstertitel).
 *
 * resources/   web/ (Next.js standalone), python/ (Python + Pakete), server/ (Vorlage: api/, data/)
 * %APPDATA%/TT - Teaching Tools/
 *              server/   api/ (bei jedem neuen Build ersetzt), data/ (Uploads, bleibt), features.yml
 *              pgdata/   Datenbank
 *              config.json  Port, Schlüssel, beamer (nur dieser Rechner, ohne Anmeldung)
 *              tt.log
 */

const { app, BrowserWindow, Menu, dialog, shell } = require("electron");
const { spawn } = require("child_process");
const crypto = require("crypto");
const fs = require("fs");
const http = require("http");
const path = require("path");
const httpProxy = require("http-proxy");
const { startPostgres, startApi, waitForPort, freePort, lanIp, pipe, killTree, libreOfficeDir, installFontsWindows } = require("./stack");

// Fest, weil next build die /api-Rewrites mit diesem Port einbrennt (build.ps1).
const API_PORT = 18339;

const RES = process.resourcesPath;
const USER = app.getPath("userData");
const SERVER = path.join(USER, "server");
const LOG_FILE = path.join(USER, "tt.log");

fs.mkdirSync(USER, { recursive: true });
const logStream = fs.createWriteStream(LOG_FILE, { flags: "w" });
const log = (m) => logStream.write(`${new Date().toISOString()} ${m}\n`);

if (!app.requestSingleInstanceLock()) app.quit();

let win = null;
let pg = null;
let proxy = null;
const children = [];

function loadConfig() {
  const file = path.join(USER, "config.json");
  let cfg = {};
  try { cfg = JSON.parse(fs.readFileSync(file, "utf8")); } catch {}
  let changed = false;
  if (!cfg.port) { cfg.port = 1339; changed = true; }
  // Port von der Installer-Seite (installer.nsh): gilt ab jetzt, die Datei ist nur der Übergabeweg.
  const portFile = path.join(path.dirname(process.execPath), "port.txt");
  if (fs.existsSync(portFile)) {
    const p = parseInt(fs.readFileSync(portFile, "utf8"), 10);
    if (p >= 1 && p <= 65535) { cfg.port = p; changed = true; log(`[setup] Port ${p} aus dem Installer`); }
    fs.rmSync(portFile, { force: true });
  }
  // Beamer-Modus von derselben Installer-Seite: »1« oder »0«.
  const beamerFile = path.join(path.dirname(process.execPath), "beamer.txt");
  if (fs.existsSync(beamerFile)) {
    cfg.beamer = fs.readFileSync(beamerFile, "utf8").trim() === "1"; changed = true;
    log(`[setup] Beamer-Modus ${cfg.beamer ? "an" : "aus"} aus dem Installer`);
    fs.rmSync(beamerFile, { force: true });
  }
  if (!cfg.secretKey) { cfg.secretKey = crypto.randomBytes(48).toString("hex"); changed = true; }
  if (!cfg.pgPassword) { cfg.pgPassword = crypto.randomBytes(24).toString("hex"); changed = true; }
  if (!cfg.pgPort) { cfg.pgPort = 18341; changed = true; }
  if (changed) fs.writeFileSync(file, JSON.stringify(cfg, null, 2));
  return cfg;
}

/** api/ kommt aus dem Build, data/ gehört dem Benutzer: neue Dateien dazu, nichts überschreiben. */
function prepareServerDir() {
  const tpl = path.join(RES, "server");
  const build = fs.readFileSync(path.join(tpl, "BUILD"), "utf8");
  const stamp = path.join(SERVER, "BUILD");
  if (fs.existsSync(stamp) && fs.readFileSync(stamp, "utf8") === build) return;
  log(`[setup] Server-Dateien für Build ${build.trim()}`);
  fs.rmSync(path.join(SERVER, "api"), { recursive: true, force: true });
  fs.cpSync(path.join(tpl, "api"), path.join(SERVER, "api"), { recursive: true });
  fs.cpSync(path.join(tpl, "data"), path.join(SERVER, "data"), { recursive: true, force: false, errorOnExist: false });
  fs.copyFileSync(path.join(tpl, "features.yml"), path.join(SERVER, "features.yml"));
  // Modul-Manifeste (api/module.py): mit jedem Build ersetzt, wie api/
  const module = path.join("frontend", "src", "module");
  fs.rmSync(path.join(SERVER, module), { recursive: true, force: true });
  fs.cpSync(path.join(tpl, module), path.join(SERVER, module), { recursive: true });
  fs.writeFileSync(stamp, build);
}

/** beamer: nur 127.0.0.1, keine LAN-Adresse für QR-Codes. */
function startProxy(port, nextPort, beamer) {
  const p = httpProxy.createProxyServer({ proxyTimeout: 300000, timeout: 300000 });
  p.on("error", (_e, _req, res) => {
    if (res && res.writeHead && !res.headersSent) res.writeHead(502).end("Bad gateway");
    else if (res && res.destroy) res.destroy();
  });
  // Wie frontend/server-wrapper.js: /server-ip für QR-Codes, WebSockets direkt an die API.
  const server = http.createServer((req, res) => {
    if (req.url === "/server-ip") {
      const host = (req.headers.host || "").replace(/:\d+$/, "");
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ip: beamer || (/[a-z]/i.test(host) && host !== "localhost") ? null : lanIp() }));
      return;
    }
    p.web(req, res, { target: `http://127.0.0.1:${nextPort}` });
  });
  server.on("upgrade", (req, socket, head) => p.ws(req, socket, head, { target: `http://127.0.0.1:${API_PORT}` }));
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, beamer ? "127.0.0.1" : "0.0.0.0", () => resolve(server));
  });
}

async function startAll() {
  const cfg = loadConfig();
  prepareServerDir();
  installFontsWindows(path.join(SERVER, "api", "fonts"), log);

  pg = await startPostgres({ dataDir: path.join(USER, "pgdata"), port: await freePort(cfg.pgPort), password: cfg.pgPassword, log });

  const api = startApi({
    python: path.join(RES, "python", "python.exe"),
    root: SERVER,
    cwd: SERVER,
    port: API_PORT,
    env: { DATABASE_URL: pg.url, SECRET_KEY: cfg.secretKey, TT_BEAMER: cfg.beamer ? "1" : "0" },
    log,
  });
  children.push(api);

  const nextPort = await freePort(18340);
  const web = spawn(process.execPath, [path.join(RES, "web", "server.js")], {
    cwd: path.join(RES, "web"),
    env: { ...process.env, ELECTRON_RUN_AS_NODE: "1", NODE_ENV: "production", PORT: String(nextPort), HOSTNAME: "127.0.0.1" },
  });
  pipe(web, "web", log);
  children.push(web);

  for (const [name, c] of [["API", api], ["Web", web]]) {
    c.once("exit", (code) => {
      if (app.isQuitting) return;
      log(`${name} beendet (Code ${code})`);
      dialog.showErrorBox("TT - Teaching Tools", `${name} wurde unerwartet beendet.\nProtokoll: ${LOG_FILE}`);
      app.quit();
    });
  }

  await Promise.all([waitForPort(API_PORT), waitForPort(nextPort)]);
  const port = await freePort(cfg.port);
  if (port !== cfg.port) log(`[app] Port ${cfg.port} ist belegt, nehme ${port}`);
  proxy = await startProxy(port, nextPort, !!cfg.beamer);
  log(`[app] bereit auf Port ${port}${cfg.beamer ? " (Beamer-Modus: nur dieser Rechner)" : ""}`);
  return { port, beamer: !!cfg.beamer };
}

function buildMenu(port, beamer) {
  const ip = lanIp();
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    {
      label: "TT",
      submenu: [
        { label: "Im Browser öffnen", click: () => shell.openExternal(`http://localhost:${port}`) },
        beamer
          ? { label: "Beamer-Modus: nur dieser Rechner, ohne Anmeldung", enabled: false }
          : { label: `Adresse für Schüler·innen: http://${ip || "localhost"}:${port}`, enabled: false },
        libreOfficeDir()
          ? { label: "PDF-Export: LibreOffice gefunden", enabled: false }
          : { label: "PDF-Export: LibreOffice installieren …", click: () => shell.openExternal("https://de.libreoffice.org/download/download/") },
        { type: "separator" },
        { label: "Datenordner öffnen", click: () => shell.openPath(USER) },
        { label: "Protokoll öffnen", click: () => shell.openPath(LOG_FILE) },
        { type: "separator" },
        { role: "quit", label: "Beenden" },
      ],
    },
    { label: "Ansicht", submenu: [{ role: "reload" }, { role: "togglefullscreen" }, { role: "zoomIn" }, { role: "zoomOut" }, { role: "resetZoom" }, { role: "toggleDevTools" }] },
  ]));
}

app.whenReady().then(async () => {
  win = new BrowserWindow({ width: 1400, height: 900, title: "TT - Teaching Tools", show: true });
  win.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(
    `<body style="font-family:Segoe UI,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0">
     <div style="text-align:center"><h2>TT - Teaching Tools startet …</h2><p>Der erste Start legt die Datenbank an und dauert etwas länger.</p></div></body>`));
  try {
    const { port, beamer } = await startAll();
    buildMenu(port, beamer);
    const local = `http://localhost:${port}`;
    // Fremde Seiten im Standardbrowser, eigene Fenster (Beamer, Host) in der App
    win.webContents.setWindowOpenHandler(({ url }) => {
      if (url.startsWith(local)) return { action: "allow" };
      shell.openExternal(url);
      return { action: "deny" };
    });
    await win.loadURL(local);
    win.setTitle(beamer
      ? "TT - Teaching Tools — Beamer-Modus (nur dieser Rechner)"
      : `TT - Teaching Tools — Schüler·innen: http://${lanIp() || "localhost"}:${port}`);
    win.on("page-title-updated", (e) => e.preventDefault());
  } catch (e) {
    log(`[app] Start fehlgeschlagen: ${e.stack || e}`);
    dialog.showErrorBox("TT - Teaching Tools", `Start fehlgeschlagen:\n${e.message}\n\nProtokoll: ${LOG_FILE}`);
    app.quit();
  }
});

app.on("second-instance", () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on("window-all-closed", () => app.quit());

app.on("before-quit", () => {
  app.isQuitting = true;
  proxy?.close();
  children.forEach(killTree);
  pg?.stop();
});
