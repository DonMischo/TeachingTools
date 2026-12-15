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

/** Löst einen Pfad wie in einer echten Shell auf: mehrere Stufen (logs/alt/), .., ., absolut (/archiv) und ~ (Wurzel).
 *  Liefert den Pfad als Liste und den Knoten dort, oder einen Fehler, wenn unterwegs etwas fehlt. */
export function loese(s: Server, pfad: string[], angabe: string): { pfad: string[]; knoten: Knoten | Datei } | { fehler: string } {
  let jetzt = angabe.startsWith("/") || angabe === "~" || angabe.startsWith("~/") ? [] : [...pfad];
  const teile = angabe.replace(/^~/, "").split("/").filter(Boolean);
  let k: Knoten | Datei = ordner(s, jetzt);
  for (const [i, t] of teile.entries()) {
    if (t === ".") continue;
    if (t === "..") { jetzt = jetzt.slice(0, -1); k = ordner(s, jetzt); continue; }
    if (istDatei(k)) return { fehler: `${teile.slice(0, i).join("/")}: kein Ordner` };
    const weiter: Knoten | Datei | undefined = Object.prototype.hasOwnProperty.call(k, t) ? k[t] : undefined;
    if (!weiter) return { fehler: `${angabe}: Datei oder Ordner nicht gefunden` };
    jetzt = [...jetzt, t]; k = weiter;
  }
  // Ein abschließender Schrägstrich verlangt einen Ordner
  if (angabe.endsWith("/") && istDatei(k)) return { fehler: `${angabe}: kein Ordner` };
  return { pfad: jetzt, knoten: k };
}

const auflisten = (k: Knoten) => Object.keys(k).sort().map(n => (istDatei(k[n]) ? n : `${n}/`)).concat(Object.keys(k).length ? [] : ["(leer)"]);

export const eingabeZeile = (s: Server, sz: Sitzung) => `${s.name}:/${sz.pfad.join("/")}$`;

/** Führt einen Befehl aus: liefert Ausgabezeilen und die neue Sitzung. */
export function ausfuehren(s: Server, sz: Sitzung, eingabe: string): { aus: string[]; sitzung: Sitzung; leeren?: boolean } {
  const teile = eingabe.trim().split(/\s+/).filter(Boolean);
  if (!teile.length) return { aus: [], sitzung: sz };
  const [cmd, ...arg] = teile;
  const neu: Sitzung = { ...sz, befehle: sz.befehle + 1 };
  const hier = ordner(s, sz.pfad);
  switch (cmd.toLowerCase()) {
    case "help":
      return { aus: [
        "ls [pfad]       – Inhalt anzeigen (z. B. ls notizen/)",
        "cd <pfad>       – wechseln: cd logs/alt, cd .., cd ../notizen, cd / (cd allein = Wurzel)",
        "cat <pfad>      – Datei lesen, auch aus anderen Ordnern: cat logs/alt/vergessen.log",
        "pwd             – zeigt, wo du bist",
        "clear           – Bildschirm leeren",
        `login <nutzer> <passwort> – anmelden (${MAX_VERSUCHE} Versuche)`,
        "Tab ergänzt Befehle und Pfade, ↑ / ↓ holen frühere Befehle zurück",
      ], sitzung: neu };
    case "pwd":
      return { aus: [`/${sz.pfad.join("/")}`], sitzung: neu };
    case "clear":
      return { aus: [], sitzung: neu, leeren: true };
    case "ls": {
      if (!arg.length) return { aus: auflisten(hier), sitzung: neu };
      const aus: string[] = [];
      for (const a of arg) {
        const l = loese(s, sz.pfad, a);
        if ("fehler" in l) { aus.push(`ls: ${l.fehler}`); continue; }
        if (istDatei(l.knoten)) { aus.push(a); continue; }
        if (arg.length > 1) aus.push(`${a.replace(/\/$/, "")}/:`);
        aus.push(...auflisten(l.knoten));
      }
      return { aus, sitzung: neu };
    }
    case "cd": {
      if (!arg[0]) return { aus: [], sitzung: { ...neu, pfad: [] } };
      const l = loese(s, sz.pfad, arg[0]);
      if ("fehler" in l) return { aus: [`cd: ${l.fehler}`], sitzung: neu };
      if (istDatei(l.knoten)) return { aus: [`cd: ${arg[0]}: kein Ordner`], sitzung: neu };
      return { aus: [], sitzung: { ...neu, pfad: l.pfad } };
    }
    case "cat": {
      if (!arg.length) return { aus: ["cat: Datei fehlt"], sitzung: neu };
      const aus: string[] = [];
      for (const a of arg) {
        const l = loese(s, sz.pfad, a);
        if ("fehler" in l) aus.push(`cat: ${l.fehler}`);
        else if (!istDatei(l.knoten)) aus.push(`cat: ${a}: ist ein Ordner`);
        else aus.push(...(l.knoten.text ? l.knoten.text.split("\n") : ["(leer)"]));
      }
      return { aus, sitzung: neu };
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

const BEFEHLE = ["cat", "cd", "clear", "help", "login", "ls", "pwd"];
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
  const cmd = erstes.toLowerCase();
  if (!["cd", "cat", "ls"].includes(cmd)) return { text: eingabe, moeglich: [] };
  // Nur das letzte Pfadstück ergänzen, im Ordner davor
  const schnitt = rest.lastIndexOf("/") + 1;
  const kopf = rest.slice(0, schnitt), anfang = rest.slice(schnitt);
  const dort = kopf ? loese(s, sz.pfad, kopf) : { pfad: sz.pfad, knoten: ordner(s, sz.pfad) as Knoten | Datei };
  if ("fehler" in dort || istDatei(dort.knoten)) return { text: eingabe, moeglich: [] };
  const k = dort.knoten;
  const namen = Object.keys(k).filter(n => cmd !== "cd" || !istDatei(k[n])).sort();
  // Außerhalb der Wurzel bietet cd auch den Weg nach oben an
  if (cmd === "cd" && dort.pfad.length) namen.push("..");
  const pre = `${vor}${erstes}${trenn}${kopf}`;
  return fertig(namen, anfang, pre, x => (x === ".." ? x : istDatei(k[x]) ? x : x + "/"));
}
