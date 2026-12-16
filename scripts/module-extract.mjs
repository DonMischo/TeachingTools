/**
 * Einmalskript (Modularisierung, Tag 1): liest die bisherigen Register und
 * schreibt je Werkzeug aus SESSION_TOOLS eine frontend/src/module/<slug>/modul.json.
 *
 * Die Python-Register kommen als JSON-Abzug herein (im API-Container erzeugt):
 *   node scripts/module-extract.mjs <abzug.json>
 *
 * Nach dem Umstieg gibt es die gelesenen Register nicht mehr; das Skript wird
 * dann gelöscht und bleibt nur in der Geschichte.
 */
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const wurzel = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(wurzel, "frontend", "src");
const ts = createRequire(join(wurzel, "frontend", "package.json"))("typescript");

const py = JSON.parse(readFileSync(process.argv[2], "utf8"));
const meldungen = [];
const melde = (slug, text) => meldungen.push(`${slug}: ${text}`);

// ── TypeScript lesen ─────────────────────────────────────────────────────────
const parse = datei => ts.createSourceFile(datei, readFileSync(datei, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);

function lauf(knoten, f) {
  f(knoten);
  ts.forEachChild(knoten, k => lauf(k, f));
}

function variable(sf, name) {
  let treffer;
  lauf(sf, k => {
    if (ts.isVariableDeclaration(k) && k.name.getText(sf) === name) treffer = k.initializer;
  });
  if (!treffer) throw new Error(`${name} nicht gefunden in ${sf.fileName}`);
  return treffer;
}

const schluessel = p => (ts.isStringLiteral(p.name) || ts.isIdentifier(p.name) ? p.name.text : p.name.getText());

/** Literale als Werte; alles andere bleibt der Knoten. */
function wert(k) {
  if (ts.isStringLiteral(k) || ts.isNoSubstitutionTemplateLiteral(k)) return k.text;
  if (ts.isNumericLiteral(k)) return Number(k.text);
  if (k.kind === ts.SyntaxKind.TrueKeyword) return true;
  if (k.kind === ts.SyntaxKind.FalseKeyword) return false;
  if (k.kind === ts.SyntaxKind.NullKeyword) return null;
  if (ts.isArrayLiteralExpression(k)) return k.elements.map(wert);
  if (ts.isObjectLiteralExpression(k)) return Object.fromEntries(k.properties.map(p => [schluessel(p), wert(p.initializer)]));
  return k;
}

/** Name → { pfad, standard } aller Importe einer Datei. */
function importe(sf) {
  const aus = {};
  for (const s of sf.statements) {
    if (!ts.isImportDeclaration(s) || !s.importClause) continue;
    const pfad = s.moduleSpecifier.text;
    if (s.importClause.name) aus[s.importClause.name.text] = { pfad, standard: true };
    const n = s.importClause.namedBindings;
    if (n && ts.isNamedImports(n)) for (const e of n.elements) aus[e.name.text] = { pfad, standard: false };
  }
  return aus;
}

// ── Karten ───────────────────────────────────────────────────────────────────
const karten = {};
for (const seite of ["aktivitaeten", "simulationen", "tools"]) {
  const sf = parse(join(src, "app", seite, "page.tsx"));
  wert(variable(sf, "ALL_CARDS")).forEach((k, i) => {
    // Doppelt geführte Karte (Karten): die erste Übersicht gewinnt
    karten[k.slug] ??= { ...k, seite, reihenfolge: (i + 1) * 10 };
  });
}

const FAECHER = wert(variable(parse(join(src, "lib", "faecher.ts")), "STANDARD_FAECHER"));
const OBJEKTE = wert(variable(parse(join(src, "lib", "gebaeude", "exitgame.ts")), "OBJEKT_FUER_SIM"));

// ── TaskCrawler-Stationen ────────────────────────────────────────────────────
const stationen = {};
{
  const sf = parse(join(src, "components", "exitgame", "SimStation.tsx"));
  for (const p of variable(sf, "SIM_STATIONEN").properties) {
    const felder = wert(p.initializer);
    let pfad, huelle = false;
    lauf(felder.Komponente, k => {
      if (ts.isCallExpression(k) && k.expression.kind === ts.SyntaxKind.ImportKeyword) pfad ??= k.arguments[0].text;
      if (ts.isPropertyAccessExpression(k) && k.name.text === "then") huelle = true;
    });
    stationen[schluessel(p)] = { name: felder.name, icon: felder.icon, pfad, huelle };
  }
}

// ── Spielansicht ─────────────────────────────────────────────────────────────
const spiel = {};
{
  const sf = parse(join(src, "app", "play", "simulation", "[code]", "page.tsx"));
  const imp = importe(sf);
  for (const p of variable(sf, "TOOLS").properties) {
    const felder = wert(p.initializer);
    let pfad = null, props = false;
    const n = felder.node;
    if (n && typeof n === "object" && ts.isJsxSelfClosingElement(n)) {
      const i = imp[n.tagName.getText(sf)];
      if (i?.standard) pfad = i.pfad;
      props = n.attributes.properties.length > 0;
    }
    spiel[schluessel(p)] = { titel: felder.title, icon: felder.icon, pfad, props };
  }
}

// ── Seiten mit Werkzeugleiste ────────────────────────────────────────────────
function seitenDateien(ordner) {
  const aus = [];
  for (const e of readdirSync(ordner, { withFileTypes: true })) {
    const voll = join(ordner, e.name);
    if (e.isDirectory()) aus.push(...seitenDateien(voll));
    else if (e.name === "page.tsx") aus.push(voll);
  }
  return aus;
}

const seiten = {};
for (const bereich of ["simulationen", "aktivitaeten", "tools"]) {
  for (const datei of seitenDateien(join(src, "app", bereich))) {
    const sf = parse(datei);
    const imp = importe(sf);
    const konstanten = {};
    lauf(sf, k => {
      if (ts.isVariableDeclaration(k) && k.initializer && ts.isCallExpression(k.initializer)) {
        konstanten[k.name.getText(sf)] = k.initializer;
      }
    });
    let slug, ansicht, komponente;
    lauf(sf, k => {
      if (!ts.isJsxSelfClosingElement(k) && !ts.isJsxOpeningElement(k)) return;
      const tag = k.tagName.getText(sf);
      const attr = Object.fromEntries(k.attributes.properties.filter(ts.isJsxAttribute).map(a => [a.name.getText(sf), a.initializer]));
      if (tag === "ToolSessionBar" && attr.tool && ts.isStringLiteral(attr.tool)) {
        slug = attr.tool.text;
        let ausdruck = attr.ansicht && ts.isJsxExpression(attr.ansicht) ? attr.ansicht.expression : null;
        if (ausdruck && ts.isIdentifier(ausdruck)) ausdruck = konstanten[ausdruck.text] ?? null;
        if (ausdruck && ts.isCallExpression(ausdruck) && ausdruck.arguments.length === 0) {
          const name = ausdruck.expression.getText(sf);
          if (imp[name]) ansicht = `${imp[name].pfad}#${name}`;
        }
      }
      if (attr.action && imp[tag]?.standard) komponente = imp[tag].pfad;
    });
    if (slug && !seiten[slug]) {
      const pfad = "/" + datei.slice(join(src, "app").length + 1).replace(/\\/g, "/").replace(/\/page\.tsx$/, "");
      seiten[slug] = { pfad, ansicht, komponente };
    }
  }
}

// ── Zusammensetzen ───────────────────────────────────────────────────────────
const katalog = Object.fromEntries(py.catalog.map(t => [t.slug, t]));

for (const slug of py.session_tools) {
  const k = katalog[slug], karte = karten[slug], seite = seiten[slug], sp = spiel[slug], st = stationen[slug];
  const wz = py.werkzeuge[slug];
  if (!k) { melde(slug, "fehlt im tool_catalog"); continue; }
  const labelTitel = k.label.startsWith(k.icon + " ") ? k.label.slice(k.icon.length + 1) : k.label;
  const titel = karte?.title ?? labelTitel;
  const icon = karte?.icon ?? k.icon;
  if (titel !== labelTitel) melde(slug, `Katalogtitel »${labelTitel}« weicht von der Karte »${titel}« ab (Karte gewinnt)`);
  if (icon !== k.icon) melde(slug, `Katalog-Icon ${k.icon} weicht von der Karte ${icon} ab`);
  if (!karte) melde(slug, "keine Karte auf einer Übersicht");
  if (!FAECHER[slug]) melde(slug, "keine Fächer");

  const komponente = (sp && !sp.props ? sp.pfad : null) ?? seite?.komponente ?? sp?.pfad ?? st?.pfad ?? null;
  if (!komponente) melde(slug, "keine Komponente gefunden");

  const modul = {
    $schema: "../modul.schema.json",
    slug,
    titel,
    icon,
    bereich: k.surface,
    pfad: karte?.href ?? seite?.pfad ?? `/${k.surface}/${slug}`,
  };
  if (!karte?.href && !seite) melde(slug, `kein Pfad aus Karte oder Seite, angenommen ${modul.pfad}`);
  if (karte) Object.assign(modul, { beschreibung: karte.description, farbe: karte.color, reihenfolge: karte.reihenfolge });
  if (FAECHER[slug]) modul.faecher = FAECHER[slug];
  if (komponente) modul.komponente = komponente;
  if (seite?.ansicht) modul.ansicht = seite.ansicht;
  modul.rechte = k.capabilities;
  if (wz) {
    const station = { config: wz.config };
    if (wz.hinweis) station.hinweis = wz.hinweis;
    if (OBJEKTE[slug]) station.objekt = OBJEKTE[slug];
    else melde(slug, "Station ohne Objekt im Gebäude");
    if (!st) melde(slug, "in WERKZEUGE, aber nicht in SIM_STATIONEN");
    else {
      if (st.name !== titel) station.name = st.name;
      if (st.icon !== icon) melde(slug, `Stations-Icon ${st.icon} weicht ab (${icon})`);
      if (st.pfad !== komponente) station.komponente = st.pfad;
    }
    if (wz.name !== titel) station.vorlagenName = wz.name;
    modul.station = station;
  } else {
    if (st) melde(slug, "in SIM_STATIONEN, aber nicht in WERKZEUGE");
    if (OBJEKTE[slug]) melde(slug, `Objekt ${OBJEKTE[slug]} ohne Station (nirgends benutzt, entfällt)`);
  }

  const ziel = join(src, "module", slug);
  mkdirSync(ziel, { recursive: true });
  writeFileSync(join(ziel, "modul.json"), JSON.stringify(modul, null, 2) + "\n", "utf8");
  if (komponente && !existsSync(join(src, komponente.replace("@/", "") + ".tsx"))) melde(slug, `Datei zu ${komponente} fehlt`);
}

console.log(meldungen.join("\n"));
console.log(`\n${py.session_tools.length} Manifeste geschrieben.`);
