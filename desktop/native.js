"use strict";

/**
 * TT ohne Docker (install.bat -NoDocker / ./install.sh --no-docker).
 *
 *   node desktop/native.js start   Postgres + API + Frontend im Vordergrund (Strg+C beendet)
 *   node desktop/native.js stop    beendet einen laufenden Start
 *
 * Liest Ports und Schlüssel aus .env im Repo. Datenbank und Laufzeitdateien
 * liegen in .native/, Python in .venv/, das Frontend baut server-wrapper.js
 * wie im Container bei jeder Quelländerung neu.
 */

const { spawn, spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const { startPostgres, startApi, waitForPort, freePort, lanIp, pipe, killTree, installFontsWindows } = require("./stack");

const ROOT = path.resolve(__dirname, "..");
const STATE = path.join(ROOT, ".native");
const PID_FILE = path.join(STATE, "tt.pid");
const log = (m) => console.log(m);

function readEnv() {
  const env = {};
  const file = path.join(ROOT, ".env");
  if (!fs.existsSync(file)) return env;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) env[m[1]] = m[2].trim();
  }
  return env;
}

function python() {
  const p = process.platform === "win32"
    ? path.join(ROOT, ".venv", "Scripts", "python.exe")
    : path.join(ROOT, ".venv", "bin", "python");
  if (!fs.existsSync(p)) throw new Error(".venv fehlt — bitte zuerst install.bat -NoDocker bzw. ./install.sh --no-docker ausführen.");
  return p;
}

function running() {
  if (!fs.existsSync(PID_FILE)) return null;
  const pid = Number(fs.readFileSync(PID_FILE, "utf8"));
  try { process.kill(pid, 0); return pid; } catch { return null; }
}

async function start() {
  if (running()) throw new Error(`TT läuft schon (PID ${running()}). Erst stop ausführen.`);
  fs.mkdirSync(STATE, { recursive: true });
  fs.writeFileSync(PID_FILE, String(process.pid));

  const env = readEnv();
  const appPort = Number(env.APP_PORT || 1339);
  const apiPort = Number(env.API_PORT || 8000);
  const dbPort = Number(env.DB_PORT || 5435);
  // Beamer-Modus (install.sh --beamer): ohne Anmeldung, nur auf 127.0.0.1.
  const beamer = env.TT_BEAMER === "1";
  const children = [];
  let pg = null;
  let stopping = false;

  const shutdown = (code = 0) => {
    if (stopping) return;
    stopping = true;
    log("\nBeende TT - Teaching Tools ...");
    children.forEach(killTree);
    pg?.stop();
    fs.rmSync(PID_FILE, { force: true });
    process.exit(code);
  };
  process.on("SIGINT", () => shutdown());
  process.on("SIGTERM", () => shutdown());
  process.on("SIGHUP", () => shutdown());

  try {
    installFontsWindows(path.join(ROOT, "api", "fonts"), log);
    pg = await startPostgres({
      dataDir: path.join(STATE, "pgdata"),
      port: dbPort,
      password: env.POSTGRES_PASSWORD || "hauspokal",
      log,
    });

    const api = startApi({
      python: python(),
      // Ein eigenes cwd ohne .env (die API-Einstellungen lehnen fremde Schlüssel ab);
      // PYTHONPATH zeigt auf das Repo, data/ liegt dort neben api/.
      root: ROOT,
      cwd: STATE,
      port: apiPort,
      env: { DATABASE_URL: pg.url, SECRET_KEY: env.SECRET_KEY || "", SECRET_KEY_ALT: env.SECRET_KEY_ALT || "", TT_BEAMER: beamer ? "1" : "0" },
      log,
    });
    children.push(api);

    // Die /api-Rewrites werden in den Build geschrieben: anderer API-Port ⇒ neu bauen.
    const frontend = path.join(ROOT, "frontend");
    const stamp = path.join(STATE, "build-api");
    const target = `127.0.0.1:${apiPort}`;
    if (!fs.existsSync(stamp) || fs.readFileSync(stamp, "utf8") !== target) {
      fs.rmSync(path.join(frontend, ".next", "BUILD_ID"), { force: true });
      fs.writeFileSync(stamp, target);
    }
    const web = spawn(process.execPath, ["server-wrapper.js"], {
      cwd: frontend,
      env: {
        ...process.env,
        PORT: String(appPort),
        NEXT_PORT: String(await freePort(appPort + 10000)),
        API_HOST: "127.0.0.1",
        API_PORT: String(apiPort),
        NEXT_SKIP_TYPECHECK: env.NEXT_SKIP_TYPECHECK || "1",
        HOST_IP: env.HOST_IP || lanIp() || "",
        ...(beamer ? { LISTEN_HOST: "127.0.0.1" } : {}),
      },
    });
    pipe(web, "web", log);
    children.push(web);

    for (const [name, c] of [["API", api], ["Frontend", web]]) {
      c.once("exit", (code) => { if (!stopping) { log(`${name} beendet (Code ${code}).`); shutdown(1); } });
    }

    await waitForPort(apiPort);
    // Der erste Start baut das Frontend (einige Minuten).
    await waitForPort(appPort, 30 * 60 * 1000);
    log("");
    log("TT - Teaching Tools läuft:");
    log(`  Frontend  >  http://${beamer ? "localhost" : lanIp() || "localhost"}:${appPort}${beamer ? "  (nur dieser Rechner, ohne Anmeldung)" : ""}`);
    log(`  API docs  >  http://localhost:${apiPort}/docs`);
    log("Beenden mit Strg+C oder stop.bat / ./stop.sh");
  } catch (e) {
    log(`FEHLER: ${e.message}`);
    shutdown(1);
  }
}

function stop() {
  const pid = running();
  if (!pid) {
    fs.rmSync(PID_FILE, { force: true });
    log("TT läuft nicht.");
    return;
  }
  if (process.platform === "win32") {
    // Windows kennt kein SIGTERM an fremde Prozesse: Datenbank sauber anhalten, dann den Baum beenden.
    const { pgBinDir } = require("./stack");
    spawnSync(path.join(pgBinDir(), "pg_ctl.exe"), ["stop", "-D", path.join(STATE, "pgdata"), "-m", "fast", "-w"], { stdio: "ignore" });
    spawnSync("taskkill", ["/pid", String(pid), "/T", "/F"], { stdio: "ignore" });
    fs.rmSync(PID_FILE, { force: true });
  } else {
    process.kill(pid, "SIGTERM");
  }
  log("TT - Teaching Tools beendet.");
}

const cmd = process.argv[2];
if (cmd === "start") start();
else if (cmd === "stop") stop();
else { console.log("Aufruf: node desktop/native.js start|stop"); process.exit(1); }
