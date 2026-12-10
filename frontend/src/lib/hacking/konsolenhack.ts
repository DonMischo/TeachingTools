/** Konsolen-Hack (Vorbild Hacknet): Ein Server als Dateibaum. Per ls, cd, cat Spuren sammeln, dann mit login hineinkommen.
 *  Alle Namen und Passwörter sind erfunden. */
import { ganz, mische, waehle, type Zufall } from "./zufall";

export type Datei = { text: string };
export type Knoten = { [name: string]: Knoten | Datei };
export type Server = { name: string; baum: Knoten; nutzer: string; passwort: string };

const NUTZER = ["admin", "sven", "ines", "root", "marta", "kai"];
const WOERTER = ["Kaktus", "Nordlicht", "Brombeere", "Segelboot", "Tintenfisch", "Mondschein", "Pfeffer", "Waschbaer"];
const SERVER = ["relay-nord", "archiv-7", "kasse-gw", "labor-3", "druck-1"];

const istDatei = (k: Knoten | Datei): k is Datei => typeof (k as Datei).text === "string";

/** Stufe 1: Passwort steht in einer Datei. Stufe 2: erst Hinweis, dann Datei. Stufe 3: dazu Köder (falsche Passwörter) und tiefere Ordner. */
export function erzeuge(r: Zufall, stufe: number): Server {
  const nutzer = waehle(r, NUTZER);
  const passwort = waehle(r, WOERTER) + (10 + ganz(r, 90));
  const name = waehle(r, SERVER);
  const koeder = () => waehle(r, WOERTER) + (10 + ganz(r, 90));
  const baum: Knoten = {
    "readme.txt": { text: `Server ${name}. Wartung: siehe Ordner logs und notizen.` },
    logs: { "system.log": { text: "03:11 Neustart\n03:12 Dienst gestartet\n03:40 Backup fertig" } },
    notizen: {},
  };
  const logs = baum.logs as Knoten, notizen = baum.notizen as Knoten;
  if (stufe === 0) {
    notizen["zugang.txt"] = { text: `Nutzer: ${nutzer}\nPasswort: ${passwort}` };
  } else if (stufe === 1) {
    notizen["zugang.txt"] = { text: `Nutzer: ${nutzer}\nPasswort steht in logs/alt/vergessen.log` };
    logs.alt = { "vergessen.log": { text: `neues Passwort für ${nutzer} gesetzt: ${passwort}` } };
  } else {
    notizen["zugang.txt"] = { text: `Nutzer: ${nutzer}\nAchtung: das Passwort steht nur im Archiv.` };
    notizen["alt.txt"] = { text: `Altes Passwort (ungültig): ${koeder()}` };
    logs.alt = { "vergessen.log": { text: `Probelauf, Passwort ${koeder()} (nur Test)` } };
    baum.archiv = { "2024": { "wartung.log": { text: `Wartung abgeschlossen. Aktuelles Passwort für ${nutzer}: ${passwort}` } }, "leer.txt": { text: "" } };
  }
  return { name, baum, nutzer, passwort };
}

export type Sitzung = { pfad: string[]; versuche: number; befehle: number; offen: boolean };
export const neueSitzung = (): Sitzung => ({ pfad: [], versuche: 0, befehle: 0, offen: false });
export const MAX_VERSUCHE = 3;

function ordner(s: Server, pfad: string[]): Knoten {
  let k: Knoten = s.baum;
  for (const p of pfad) k = k[p] as Knoten;
  return k;
}

export const eingabeZeile = (s: Server, sz: Sitzung) => `${s.name}:/${sz.pfad.join("/")}$`;

/** Führt einen Befehl aus: liefert Ausgabezeilen und die neue Sitzung. */
export function ausfuehren(s: Server, sz: Sitzung, eingabe: string): { aus: string[]; sitzung: Sitzung } {
  const teile = eingabe.trim().split(/\s+/).filter(Boolean);
  if (!teile.length) return { aus: [], sitzung: sz };
  const [cmd, ...arg] = teile;
  const neu: Sitzung = { ...sz, befehle: sz.befehle + 1 };
  const hier = ordner(s, sz.pfad);
  switch (cmd.toLowerCase()) {
    case "help":
      return { aus: ["ls – Inhalt anzeigen", "cd <ordner> / cd .. – wechseln", "cat <datei> – lesen", `login <nutzer> <passwort> – anmelden (${MAX_VERSUCHE} Versuche)`, "Tab – ergänzt Befehle, Ordner und Dateinamen"], sitzung: neu };
    case "ls":
      return { aus: Object.keys(hier).sort().map(n => (istDatei(hier[n]) ? n : `${n}/`)).concat(Object.keys(hier).length ? [] : ["(leer)"]), sitzung: neu };
    case "cd": {
      const ziel = arg[0]?.replace(/\/$/, "");
      if (!ziel) return { aus: ["cd: Ordner fehlt"], sitzung: neu };
      if (ziel === "..") return { aus: [], sitzung: { ...neu, pfad: sz.pfad.slice(0, -1) } };
      const k = hier[ziel];
      if (!k || istDatei(k)) return { aus: [`cd: ${ziel}: kein Ordner`], sitzung: neu };
      return { aus: [], sitzung: { ...neu, pfad: [...sz.pfad, ziel] } };
    }
    case "cat": {
      const k = arg[0] ? hier[arg[0]] : undefined;
      if (!k) return { aus: [`cat: ${arg[0] ?? ""}: nicht gefunden`], sitzung: neu };
      if (!istDatei(k)) return { aus: [`cat: ${arg[0]} ist ein Ordner`], sitzung: neu };
      return { aus: k.text ? k.text.split("\n") : ["(leer)"], sitzung: neu };
    }
    case "login": {
      if (sz.versuche >= MAX_VERSUCHE) return { aus: ["Gesperrt."], sitzung: neu };
      const ok = arg[0] === s.nutzer && arg[1] === s.passwort;
      if (ok) return { aus: [`Willkommen, ${s.nutzer}. Zugriff gewährt.`], sitzung: { ...neu, offen: true } };
      const v = sz.versuche + 1;
      return { aus: [v >= MAX_VERSUCHE ? "Falsche Daten. Konto gesperrt." : `Falsche Daten (${v}/${MAX_VERSUCHE}).`], sitzung: { ...neu, versuche: v } };
    }
    default:
      return { aus: [`${cmd}: unbekannt – tippe help`], sitzung: neu };
  }
}

export const gesperrt = (sz: Sitzung) => sz.versuche >= MAX_VERSUCHE && !sz.offen;
export const punkteFuer = (stufe: number, sz: Sitzung) => Math.max(60, 200 + stufe * 40 - sz.befehle * 6 - sz.versuche * 30);

/** Dateien, in denen das Passwort vorkommt (für den Test). */
export function fundstellen(s: Server): string[] {
  const treffer: string[] = [];
  const geh = (k: Knoten, pfad: string) => {
    for (const [n, v] of Object.entries(k)) {
      if (istDatei(v)) { if (v.text.includes(s.passwort)) treffer.push(`${pfad}${n}`); }
      else geh(v, `${pfad}${n}/`);
    }
  };
  geh(s.baum, "");
  return treffer;
}
void mische;

const BEFEHLE = ["cat", "cd", "help", "login", "ls"];
const gemeinsam = (liste: string[]) => liste.reduce((a, b) => { let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++; return a.slice(0, i); });

/** Tab-Taste: ergänzt Befehl, Ordner (bei cd) oder Datei (bei cat). Gibt den neuen Text und – bei mehreren Möglichkeiten – die Liste zurück. */
export function vervollstaendige(s: Server, sz: Sitzung, eingabe: string): { text: string; moeglich: string[] } {
  const m = /^(\s*)(\S*)(\s+)?(\S*)$/.exec(eingabe);
  if (!m) return { text: eingabe, moeglich: [] };
  const [, vor, erstes, trenn, rest] = m;
  const fertig = (liste: string[], anfang: string, pre: string, ende: (x: string) => string) => {
    const treffer = liste.filter(x => x.toLowerCase().startsWith(anfang.toLowerCase()));
    if (!treffer.length) return { text: eingabe, moeglich: [] };
    if (treffer.length === 1) return { text: pre + ende(treffer[0]), moeglich: [] };
    const g = gemeinsam(treffer);
    return { text: pre + (g.length > anfang.length ? g : anfang), moeglich: treffer };
  };
  if (!trenn) return fertig(BEFEHLE, erstes, vor, x => x + " ");
  const hier = ordner(s, sz.pfad);
  const cmd = erstes.toLowerCase();
  const pre = `${vor}${erstes}${trenn}`;
  if (cmd === "cd") {
    const ordnerNamen = Object.keys(hier).filter(n => !istDatei(hier[n])).sort();
    return fertig(sz.pfad.length ? [...ordnerNamen, ".."] : ordnerNamen, rest, pre, x => (x === ".." ? x : x + "/"));
  }
  if (cmd === "cat") return fertig(Object.keys(hier).filter(n => istDatei(hier[n])).sort(), rest, pre, x => x);
  return { text: eingabe, moeglich: [] };
}
