"use strict";

/**
 * Starts TT without Docker: PostgreSQL from the embedded-postgres npm binaries,
 * the FastAPI backend with a given Python, and the web server.
 * Used by native.js (install without Docker) and main.js (Windows desktop app).
 */

const { spawn, spawnSync } = require("child_process");
const fs = require("fs");
const net = require("net");
const os = require("os");
const path = require("path");

const PG_USER = "hauspokal";
const PG_DB = "hauspokal";

/** Folder with initdb/postgres/pg_ctl. Windows always takes the x64 build (also runs on ARM). */
function pgBinDir() {
  const a = process.arch;
  const pkg = process.platform === "win32" ? "windows-x64"
    : process.platform === "darwin" ? (a === "arm64" ? "darwin-arm64" : "darwin-x64")
    : a === "arm64" ? "linux-arm64" : a === "arm" ? "linux-arm" : a === "ia32" ? "linux-ia32" : "linux-x64";
  return path.join(__dirname, "node_modules", "@embedded-postgres", pkg, "native", "bin");
}

const exe = (dir, name) => path.join(dir, process.platform === "win32" ? `${name}.exe` : name);

function waitForPort(port, timeoutMs = 120000) {
  const deadline = Date.now() + timeoutMs;
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const sock = net.connect(port, "127.0.0.1");
      sock.once("connect", () => { sock.destroy(); resolve(); });
      sock.once("error", () => {
        sock.destroy();
        if (Date.now() > deadline) reject(new Error(`Port ${port} antwortet nicht`));
        else setTimeout(attempt, 300);
      });
    };
    attempt();
  });
}

/** True if nothing listens on the port (checked on all interfaces). */
function portFree(port) {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.once("error", () => resolve(false));
    srv.listen(port, () => srv.close(() => resolve(true)));
  });
}

async function freePort(start) {
  let p = start;
  while (!(await portFree(p))) p++;
  return p;
}

function lanIp() {
  for (const list of Object.values(os.networkInterfaces())) {
    for (const i of list || []) {
      if (i.family === "IPv4" && !i.internal && !i.address.startsWith("172.") && !i.address.startsWith("169.254.")) return i.address;
    }
  }
  return null;
}

function pipe(child, tag, log) {
  const out = (d) => d.toString().split(/\r?\n/).filter(Boolean).forEach((l) => log(`[${tag}] ${l}`));
  child.stdout?.on("data", out);
  child.stderr?.on("data", out);
}

/** Kills a child and everything it started (npx/next on Windows run in a shell). */
function killTree(child) {
  if (!child || child.exitCode !== null) return;
  if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
  else child.kill("SIGTERM");
}

/**
 * Initialises the cluster on first use (incl. database »hauspokal«), then starts it.
 * Returns { stop() } — stop() shuts PostgreSQL down cleanly.
 */
async function startPostgres({ dataDir, port, password, log }) {
  const bin = pgBinDir();
  if (process.platform !== "win32") {
    if (process.getuid && process.getuid() === 0) throw new Error("PostgreSQL startet nicht als root. Bitte als normaler Benutzer starten.");
    for (const n of ["initdb", "postgres", "pg_ctl"]) try { fs.chmodSync(exe(bin, n), 0o755); } catch {}
  }
  // Ausgabe nie über Pipes: postgres erbt sie von pg_ctl start, spawnSync käme sonst nie zurück.
  const pgCtl = (...args) => spawnSync(exe(bin, "pg_ctl"), [...args, "-D", dataDir], { stdio: "ignore" });
  const fresh = !fs.existsSync(path.join(dataDir, "PG_VERSION"));
  if (fresh) {
    log(`[pg] Lege Datenbank an in ${dataDir}`);
    fs.mkdirSync(dataDir, { recursive: true });
    const pwFile = path.join(os.tmpdir(), `tt-pg-${process.pid}`);
    fs.writeFileSync(pwFile, password + "\n", { mode: 0o600 });
    try {
      const init = spawnSync(exe(bin, "initdb"), ["-D", dataDir, "-U", PG_USER, `--pwfile=${pwFile}`,
        "--auth=scram-sha-256", "--encoding=UTF8", "--locale=C"], { encoding: "utf8" });
      if (init.status !== 0) throw new Error(`initdb: ${init.stderr || init.error}`);
    } finally { fs.rmSync(pwFile, { force: true }); }
  } else if (pgCtl("status").status === 0) {
    // Läuft noch von einem abgebrochenen Start (evtl. auf anderem Port): sauber beenden.
    pgCtl("stop", "-m", "fast", "-w");
  }

  // pg_ctl statt postgres direkt: es startet auch aus einem Administrator-Konto
  // (postgres.exe selbst verweigert das) und läuft unabhängig vom Aufrufer.
  const logFile = path.join(path.dirname(dataDir), "postgres.log");
  const start = pgCtl("start", "-w", "-t", "60", "-l", logFile, "-o", `-p ${port} -c listen_addresses=127.0.0.1`);
  if (start.status !== 0) throw new Error(`PostgreSQL startet nicht, siehe ${logFile}`);
  log(`[pg] läuft auf 127.0.0.1:${port}`);

  const { Client } = require("pg");
  const c = new Client({ host: "127.0.0.1", port, user: PG_USER, password, database: "postgres" });
  await c.connect();
  try {
    const { rowCount } = await c.query("SELECT 1 FROM pg_database WHERE datname = $1", [PG_DB]);
    if (!rowCount) await c.query(`CREATE DATABASE ${PG_DB}`);
  } finally { await c.end(); }
  return {
    url: `postgresql://${PG_USER}:${encodeURIComponent(password)}@127.0.0.1:${port}/${PG_DB}`,
    stop() { pgCtl("stop", "-m", "fast", "-w"); },
  };
}

/**
 * Starts uvicorn. `root` holds the api/ package (data/ lies next to it, the API
 * finds its files relative to api/). `cwd` must not contain the install's .env:
 * the API's settings refuse its unknown keys (APP_PORT, ...).
 */
function startApi({ python, root, cwd, port, env, log }) {
  const extraPath = [];
  if (process.platform === "win32") {
    // LibreOffice (PDF/ODT-Export) liegt unter Windows nicht im PATH.
    for (const d of [process.env.ProgramFiles, process.env["ProgramFiles(x86)"]]) {
      const p = d && path.join(d, "LibreOffice", "program");
      if (p && fs.existsSync(p)) extraPath.push(p);
    }
  }
  const proc = spawn(python, ["-m", "uvicorn", "api.main:app", "--host", "127.0.0.1", "--port", String(port)], {
    cwd,
    env: {
      ...process.env,
      ...env,
      PYTHONPATH: root,
      PYTHONUNBUFFERED: "1",
      PATH: [...extraPath, process.env.PATH].join(path.delimiter),
    },
  });
  pipe(proc, "api", log);
  return proc;
}

module.exports = { startPostgres, startApi, waitForPort, portFree, freePort, lanIp, pipe, killTree, pgBinDir };
