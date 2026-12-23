/**
 * Formeln wie in einer deutschen Tabellenkalkulation (»=SUMME(A1:C1)*0,5«):
 * in Teile (Chips) zerlegen, zu einem Baum lesen, Bezüge finden und verschieben.
 */
import { adresse, leseBezug, MAX_SPALTEN, MAX_ZEILEN, schreibeBezug, type Adresse, type Bezug } from "./adresse";

export const FUNKTIONEN = ["SUMME", "MITTELWERT", "MIN", "MAX", "ANZAHL", "WENN"] as const;
export type Funktion = (typeof FUNKTIONEN)[number];
export type TeilArt = "funktion" | "bezug" | "bereich" | "zahl" | "rechen" | "vergleich" | "auf" | "zu" | "trenner" | "kaputt";
export type Teil = { art: TeilArt; text: string };

const ZELLE = String.raw`\$?[A-Z]\$?[1-9]\d?(?![0-9A-Z$])`;
const MUSTER: readonly [TeilArt, RegExp][] = (
  [
    ["funktion", String.raw`(?:${FUNKTIONEN.join("|")})\s*\(`],
    ["kaputt", "#BEZUG!"],
    ["bereich", String.raw`${ZELLE}\s*:\s*${ZELLE}`],
    ["bezug", ZELLE],
    ["zahl", String.raw`\d+(?:,\d*)?`],
    ["vergleich", "<=|>=|<>|<|>|="],
    ["rechen", "[-+*/]"],
    ["auf", String.raw`\(`],
    ["zu", String.raw`\)`],
    ["trenner", ";"],
  ] as const
).map(([art, muster]) => [art, new RegExp(muster, "iy")]);

export function istFormel(inhalt: string): boolean {
  return inhalt.startsWith("=");
}

export function zerlege(formel: string): Teil[] | null {
  const text = formel.trim().replace(/^=/, "");
  const teile: Teil[] = [];
  let i = 0;
  naechstes: while (i < text.length) {
    if (/\s/.test(text[i])) {
      i++;
      continue;
    }
    for (const [art, muster] of MUSTER) {
      muster.lastIndex = i;
      const m = muster.exec(text);
      if (!m) continue;
      teile.push({ art, text: m[0].replace(/\s/g, "").toUpperCase() });
      i = muster.lastIndex;
      continue naechstes;
    }
    return null;
  }
  return teile;
}

export function schreibe(teile: Teil[]): string {
  return "=" + teile.map((t) => t.text).join("");
}

export type Rechenzeichen = "+" | "-" | "*" | "/";
export type Vergleichszeichen = "<" | ">" | "<=" | ">=" | "=" | "<>";
export type Baum =
  | { art: "zahl"; wert: number }
  | { art: "bezug"; adresse: Adresse }
  | { art: "bereich"; von: Adresse; bis: Adresse }
  | { art: "vorzeichen"; wert: Baum }
  | { art: "rechnen"; zeichen: Rechenzeichen; links: Baum; rechts: Baum }
  | { art: "vergleichen"; zeichen: Vergleichszeichen; links: Baum; rechts: Baum }
  | { art: "funktion"; name: Funktion; argumente: Baum[] }
  | { art: "kaputt" };
export type Gelesen = { ok: true; baum: Baum } | { ok: false; grund: string; stelle: number };

const FEHLT_WERT = "Hier fehlt noch ein Wert.";
const KEINE_AUF = "Diese Klammer zu gehört zu keiner Klammer auf.";
const STRICHPUNKT = "Der Strichpunkt gehört nur in eine Funktion.";

class Lesefehler extends Error {
  constructor(grund: string, readonly stelle: number) {
    super(grund);
  }
}

const ohneDollar = (text: string) => text.replace(/\$/g, "");

export function lese(teile: Teil[]): Gelesen {
  let i = 0;
  let tiefe = 0;
  const stop = (grund: string, stelle = i): never => {
    throw new Lesefehler(grund, stelle);
  };

  /** Nach einem Wert steht etwas, das dort nicht weitergeht. */
  const passtNicht = (): never => {
    const art = teile[i].art;
    if (art === "zu") return stop(KEINE_AUF);
    if (art === "trenner") return stop(STRICHPUNKT);
    if (art === "vergleich") return stop("Hier passt nur ein Vergleich. Setz den zweiten in Klammern.");
    return stop("Zwischen zwei Werten fehlt ein Rechenzeichen.");
  };

  const schliesse = () => {
    if (!teile[i]) stop("Eine Klammer ist noch offen.");
    if (teile[i].art !== "zu") passtNicht();
    i++;
    tiefe--;
  };

  const vergleich = (): Baum => {
    const links = summe();
    if (teile[i]?.art !== "vergleich") return links;
    const zeichen = teile[i++].text as Vergleichszeichen;
    return { art: "vergleichen", zeichen, links, rechts: summe() };
  };

  const kette = (zeichen: string, glied: () => Baum): Baum => {
    let baum = glied();
    while (teile[i]?.art === "rechen" && zeichen.includes(teile[i].text)) {
      const z = teile[i++].text as Rechenzeichen;
      baum = { art: "rechnen", zeichen: z, links: baum, rechts: glied() };
    }
    return baum;
  };
  const summe = (): Baum => kette("+-", produkt);
  const produkt = (): Baum => kette("*/", vorzeichen);

  const vorzeichen = (): Baum => {
    if (teile[i]?.text !== "-") return wert();
    i++;
    return { art: "vorzeichen", wert: vorzeichen() };
  };

  const argument = (name: Funktion): Baum => {
    const naechstes = teile[i + 1]?.art;
    if (name !== "WENN" && teile[i]?.art === "bereich" && (!naechstes || naechstes === "trenner" || naechstes === "zu")) {
      const [von, bis] = ohneDollar(teile[i++].text).split(":");
      return { art: "bereich", von, bis };
    }
    return vergleich();
  };

  const wert = (): Baum => {
    const teil = teile[i];
    if (!teil) return stop(FEHLT_WERT);
    switch (teil.art) {
      case "zahl":
        if (teil.text.endsWith(",")) stop("Nach dem Komma fehlt eine Ziffer.");
        i++;
        return { art: "zahl", wert: Number(teil.text.replace(",", ".")) };
      case "bezug":
        i++;
        return { art: "bezug", adresse: ohneDollar(teil.text) };
      case "kaputt":
        i++;
        return { art: "kaputt" };
      case "bereich":
        return stop("Ein Bereich wie A1:A3 passt nur in eine Funktion wie SUMME.");
      case "auf": {
        i++;
        tiefe++;
        const innen = vergleich();
        schliesse();
        return innen;
      }
      case "funktion": {
        const start = i++;
        tiefe++;
        const name = teil.text.slice(0, -1) as Funktion;
        const argumente = [argument(name)];
        while (teile[i]?.art === "trenner") {
          i++;
          argumente.push(argument(name));
        }
        schliesse();
        if (name === "WENN" && argumente.length !== 3) stop("WENN braucht drei Angaben: Bedingung; dann; sonst.", start);
        return { art: "funktion", name, argumente };
      }
      case "zu":
        return stop(tiefe ? FEHLT_WERT : KEINE_AUF);
      case "trenner":
        return stop(tiefe ? FEHLT_WERT : STRICHPUNKT);
      default:
        return stop(FEHLT_WERT);
    }
  };

  try {
    if (!teile.length) stop("Die Formel ist noch leer.");
    const baum = vergleich();
    if (i < teile.length) passtNicht();
    return { ok: true, baum };
  } catch (e) {
    if (!(e instanceof Lesefehler)) throw e;
    return { ok: false, grund: e.message, stelle: e.stelle };
  }
}

/** Was eine Formel liest: für Pfeile und Rahmen. */
export type Verweis = { von: Adresse; bis: Adresse; anker: "keiner" | "teils" | "ganz" };

export function verweise(formel: string): Verweis[] {
  if (!istFormel(formel)) return [];
  const gefunden = new Map<string, Verweis>();
  for (const teil of zerlege(formel) ?? []) {
    if (teil.art !== "bezug" && teil.art !== "bereich") continue;
    const ecken = teil.text.split(":").map((t) => leseBezug(t)!);
    const a = ecken[0];
    const b = ecken[ecken.length - 1];
    const fest = ecken.flatMap((e) => [e.spalteFest, e.zeileFest]);
    const v: Verweis = {
      von: adresse(Math.min(a.spalte, b.spalte), Math.min(a.zeile, b.zeile)),
      bis: adresse(Math.max(a.spalte, b.spalte), Math.max(a.zeile, b.zeile)),
      anker: fest.every(Boolean) ? "ganz" : fest.some(Boolean) ? "teils" : "keiner",
    };
    gefunden.set(`${v.von}:${v.bis}:${v.anker}`, v);
  }
  return [...gefunden.values()];
}

export function verschiebe(formel: string, dSpalte: number, dZeile: number): string {
  const teile = istFormel(formel) ? zerlege(formel) : null;
  if (!teile) return formel;
  const wandere = (b: Bezug): Bezug => ({
    ...b,
    spalte: b.spalteFest ? b.spalte : b.spalte + dSpalte,
    zeile: b.zeileFest ? b.zeile : b.zeile + dZeile,
  });
  const imBlatt = (b: Bezug) => b.spalte >= 0 && b.spalte < MAX_SPALTEN && b.zeile >= 0 && b.zeile < MAX_ZEILEN;
  return schreibe(
    teile.map((teil): Teil => {
      if (teil.art !== "bezug" && teil.art !== "bereich") return teil;
      const ecken = teil.text.split(":").map((t) => wandere(leseBezug(t)!));
      if (!ecken.every(imBlatt)) return { art: "kaputt", text: "#BEZUG!" };
      return { art: teil.art, text: ecken.map(schreibeBezug).join(":") };
    }),
  );
}

export function wechsleAnker(text: string): string {
  const ecken = text.split(":").map(leseBezug);
  const erste = ecken[0];
  if (!erste) return text;
  // A1 → $A$1 → A$1 → $A1 → A1
  const spalteFest = !erste.spalteFest;
  const zeileFest = erste.spalteFest === erste.zeileFest;
  return ecken.map((e) => (e ? schreibeBezug({ ...e, spalteFest, zeileFest }) : "")).join(":");
}
