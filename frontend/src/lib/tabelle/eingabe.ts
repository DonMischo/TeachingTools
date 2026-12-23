/**
 * Zustand des Formel-Editors: Die Formel besteht nur aus gültigen Chips.
 * Getipptes sammelt sich im Puffer, bis es ein Bezug oder Funktionsname ist.
 */
import { leseBezug, rechteck, schreibeBezug, type Adresse, type Bezug } from "./adresse";
import { FUNKTIONEN, lese, schreibe, wechsleAnker, zerlege, type Teil, type TeilArt } from "./formel";

export type Eingabe = {
  teile: Teil[];
  marke: number;            // Einfügestelle: 0 … teile.length
  puffer: string;           // angefangenes Wort von der Tastatur, z. B. "SUM" oder "B1"
  offen: boolean;           // ":" gewählt: der nächste Bezug macht aus dem Bezug links der Marke einen Bereich
  meldung: string | null;   // warum der letzte Schritt nicht ging
};

const FEHLT_ZEICHEN = "Zwischen zwei Werten fehlt ein Rechenzeichen.";
const NUR_IN_FUNKTION = "Ein Bereich passt nur in eine Funktion wie SUMME.";

export function neueEingabe(formel?: string): Eingabe {
  const teile = (formel && zerlege(formel)) || [];
  return { teile, marke: teile.length, puffer: "", offen: false, meldung: null };
}

export function formelText(e: Eingabe): string {
  return e.teile.length ? schreibe(e.teile) : "";
}

const links = (e: Eingabe): Teil | undefined => e.teile[e.marke - 1];
const istFunktionsname = (wort: string) => (FUNKTIONEN as readonly string[]).includes(wort);
const funktionsChip = (name: string): Teil => ({ art: "funktion", text: name + "(" });

/** Die offenen Klammern links der Marke, die innerste zuletzt. */
function klammern(e: Eingabe): Teil[] {
  const offene: Teil[] = [];
  for (const t of e.teile.slice(0, e.marke)) {
    if (t.art === "auf" || t.art === "funktion") offene.push(t);
    else if (t.art === "zu") offene.pop();
  }
  return offene;
}

/** Steht auf der Ebene der Marke schon ein Vergleich? */
function hatVergleich(e: Eingabe): boolean {
  let tiefe = 0;
  for (let i = e.marke - 1; i >= 0; i--) {
    const { art } = e.teile[i];
    if (art === "zu") tiefe++;
    else if (art === "auf" || art === "funktion") {
      if (!tiefe) return false;
      tiefe--;
    } else if (!tiefe && art === "trenner") return false;
    else if (!tiefe && art === "vergleich") return true;
  }
  return false;
}

export function darf(e: Eingabe, teil: Teil): boolean {
  const l = links(e);
  const innen = klammern(e).pop();
  const wertErwartet = !l || (["rechen", "vergleich", "auf", "funktion", "trenner"] as TeilArt[]).includes(l.art);
  switch (teil.art) {
    case "funktion":
    case "bezug":
    case "zahl":
    case "auf":
      return wertErwartet;
    case "bereich":
      return innen?.art === "funktion" && innen.text !== "WENN(" && (l?.art === "funktion" || l?.art === "trenner");
    case "rechen":
      if (wertErwartet) return teil.text === "-" && l?.text !== "-";
      return l.art !== "bereich";
    case "vergleich":
      return !wertErwartet && l.art !== "bereich" && !hatVergleich(e);
    case "trenner":
      return !wertErwartet && innen?.art === "funktion";
    case "zu":
      return !wertErwartet && !!innen;
    case "kaputt":
      return false;
  }
}

const nein = (e: Eingabe, meldung: string): Eingabe => ({ ...e, meldung });

/** Ein gelungener Schritt: neue Teile und Marke, nichts mehr angefangen. */
const fertig = (e: Eingabe, teile: Teil[] = e.teile, marke: number = e.marke): Eingabe =>
  ({ ...e, teile, marke, puffer: "", offen: false, meldung: null });

const ohneLinks = (e: Eingabe): Eingabe => ({ ...e, teile: e.teile.filter((_, i) => i !== e.marke - 1), marke: e.marke - 1 });

const ersetzeLinks = (e: Eingabe, teil: Teil): Eingabe =>
  fertig(e, e.teile.map((t, i) => (i === e.marke - 1 ? teil : t)));

function warum(e: Eingabe, teil: Teil): string {
  if (teil.art === "bereich") return NUR_IN_FUNKTION;
  if (teil.art === "bezug" || teil.art === "zahl" || teil.art === "funktion" || teil.art === "auf") return FEHLT_ZEICHEN;
  if (teil.art === "zu" && !klammern(e).length) return "Hier ist keine Klammer offen.";
  if (teil.art === "vergleich" && hatVergleich(e)) return "Hier passt nur ein Vergleich.";
  return `»${teil.text}« passt hier nicht.`;
}

function fuegeEin(e: Eingabe, teil: Teil): Eingabe {
  if (!darf(e, teil)) return nein(e, warum(e, teil));
  return fertig(e, [...e.teile.slice(0, e.marke), teil, ...e.teile.slice(e.marke)], e.marke + 1);
}

/** Angefangenes zuerst übernehmen; geht das nicht, entfällt der Schritt. */
function danach(e: Eingabe, schritt: (e: Eingabe) => Eingabe): Eingabe {
  if (!e.puffer) return schritt(e);
  const u = uebernimm(e);
  return u.meldung ? u : schritt(u);
}

export function setzeTeil(e: Eingabe, teil: Teil): Eingabe {
  return danach(e, (s) => fuegeEin(s, teil));
}

/** Bereich von links oben nach rechts unten; jedes $ bleibt bei seiner Spalte bzw. Zeile. */
function bereich(a: Bezug, b: Bezug): Teil {
  const [s1, s2] = a.spalte <= b.spalte ? [a, b] : [b, a];
  const [z1, z2] = a.zeile <= b.zeile ? [a, b] : [b, a];
  const ecke = (s: Bezug, z: Bezug) =>
    schreibeBezug({ spalte: s.spalte, spalteFest: s.spalteFest, zeile: z.zeile, zeileFest: z.zeileFest });
  return { art: "bereich", text: `${ecke(s1, z1)}:${ecke(s2, z2)}` };
}

/** Aus dem Bezug links der Marke und `ende` wird ein Bereich, falls dort einer stehen darf. */
function schliesseBereich(e: Eingabe, anfang: Bezug, ende: Bezug): Eingabe {
  if (!darf(ohneLinks(e), { art: "bereich", text: "" })) return { ...e, puffer: "", offen: false, meldung: NUR_IN_FUNKTION };
  return ersetzeLinks(e, bereich(anfang, ende));
}

export function zeigeAuf(e: Eingabe, von: Adresse, bis: Adresse = von): Eingabe {
  return danach(e, (s) => {
    const l = links(s);
    if (s.offen && l?.art === "bezug" && bis === von) {
      const anfang = { ...leseBezug(l.text)!, spalteFest: false, zeileFest: false };
      return schliesseBereich(s, anfang, leseBezug(von)!);
    }
    const zellen = rechteck(von, bis);
    const teil: Teil = bis === von
      ? { art: "bezug", text: von }
      : { art: "bereich", text: `${zellen[0]}:${zellen[zellen.length - 1]}` };
    // Zwei Bezüge nebeneinander ergeben nie Sinn: den linken ersetzen.
    if (l?.art !== "bezug" && l?.art !== "bereich") return fuegeEin(s, teil);
    const neu = fuegeEin(ohneLinks(s), teil);
    return neu.meldung ? nein(s, neu.meldung) : neu;
  });
}

/** Offene Klammern am Ende selbst schließen, aber nur, wenn die Formel damit lesbar ist. */
export function schliesseKlammern(e: Eingabe): Eingabe {
  const offen = klammern({ ...e, marke: e.teile.length }).length;
  const teile = [...e.teile, ...Array.from({ length: offen }, (): Teil => ({ art: "zu", text: ")" }))];
  return offen && lese(teile).ok ? fertig(e, teile, teile.length) : e;
}

export function uebernimm(e: Eingabe): Eingabe {
  const wort = e.puffer;
  if (!wort) return e;
  const leer = { ...e, puffer: "" };
  const bezug = leseBezug(wort);
  if (bezug) {
    const l = links(e);
    if (e.offen && l?.art === "bezug") return schliesseBereich(leer, leseBezug(l.text)!, bezug);
    if (l?.art === "bezug" || l?.art === "bereich") return nein(leer, FEHLT_ZEICHEN);
    return fuegeEin(leer, { art: "bezug", text: schreibeBezug(bezug) });
  }
  if (istFunktionsname(wort)) return fuegeEin(leer, funktionsChip(wort));
  return nein(leer, `»${wort}« kenne ich nicht.`);
}

export function doppelpunkt(e: Eingabe): Eingabe {
  return danach(e, (s) =>
    links(s)?.art === "bezug" ? { ...s, offen: true, meldung: null } : nein(s, "Vor dem »:« muss eine Zelle stehen."),
  );
}

export function ziffer(e: Eingabe, z: string): Eingabe {
  return danach(e, (s) => {
    const l = links(s);
    if (l?.art !== "zahl") return fuegeEin(s, { art: "zahl", text: z === "," ? "0," : z });
    if (z === "," && l.text.includes(",")) return s;
    return ersetzeLinks(s, { art: "zahl", text: l.text + z });
  });
}

export function loesche(e: Eingabe): Eingabe {
  if (e.puffer) return { ...e, puffer: e.puffer.slice(0, -1), meldung: null };
  if (e.offen || !e.marke) return { ...e, offen: false, meldung: null };
  const l = links(e)!;
  if (l.art === "zahl" && l.text.length > 1) return ersetzeLinks(e, { art: "zahl", text: l.text.slice(0, -1) });
  const ohne = ohneLinks(e);
  return fertig(e, ohne.teile, ohne.marke);
}

export function setzeMarke(e: Eingabe, stelle: number): Eingabe {
  return danach(e, (s) => fertig(s, s.teile, Math.max(0, Math.min(s.teile.length, stelle))));
}

export function dollar(e: Eingabe): Eingabe {
  return danach(e, (s) => {
    const l = links(s);
    if (l?.art !== "bezug" && l?.art !== "bereich") return nein(s, "F4 wirkt auf eine Zelle links der Marke.");
    return ersetzeLinks(s, { art: l.art, text: wechsleAnker(l.text) });
  });
}

export function taste(e: Eingabe, key: string): Eingabe | null {
  if (/^[a-z$]$/i.test(key)) return { ...e, puffer: e.puffer + key.toUpperCase(), meldung: null };
  if (/^\d$/.test(key)) return e.puffer ? { ...e, puffer: e.puffer + key, meldung: null } : ziffer(e, key);
  switch (key) {
    case ",":
    case ".":
      return ziffer(e, ",");
    case "(":
      if (!e.puffer) return fuegeEin(e, { art: "auf", text: "(" });
      if (istFunktionsname(e.puffer)) return uebernimm(e);
      return { ...e, puffer: "", meldung: leseBezug(e.puffer) ? FEHLT_ZEICHEN : `»${e.puffer}« kenne ich nicht.` };
    case ":":
      return doppelpunkt(e);
    case ";":
      return setzeTeil(e, { art: "trenner", text: key });
    case ")":
      return setzeTeil(e, { art: "zu", text: key });
    case "+":
    case "-":
    case "*":
    case "/":
      return setzeTeil(e, { art: "rechen", text: key });
    case "<":
    case ">":
    case "=":
      // Wer eine Formel wie gewohnt mit »=« beginnt, soll keine Meldung bekommen.
      if (key === "=" && !e.teile.length && !e.puffer) return e;
      return danach(e, (s) => {
        const zusammen = (links(s)?.text ?? "") + key;
        return ["<=", "<>", ">="].includes(zusammen)
          ? ersetzeLinks(s, { art: "vergleich", text: zusammen })
          : fuegeEin(s, { art: "vergleich", text: key });
      });
    case "Backspace":
      return loesche(e);
    case "F4":
      return dollar(e);
    case "ArrowLeft":
    case "ArrowRight":
      return e.puffer ? uebernimm(e) : setzeMarke(e, e.marke + (key === "ArrowLeft" ? -1 : 1));
    case "Home":
    case "End":
      return danach(e, (s) => setzeMarke(s, key === "Home" ? 0 : s.teile.length));
    case " ":
      return uebernimm(e);
    default:
      return null;
  }
}
