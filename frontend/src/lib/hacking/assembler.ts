/** Assembler (Vorbild TIS-100): Ein winziger Rechenknoten mit ACC und BAK. Das Programm läuft für jede Eingabe von vorn,
 *  bis alle Zahlen verbraucht sind. Aufgabe: die richtige Ausgabe erzeugen – mit möglichst wenigen Zeilen. */

export type Befehl = "NOP" | "IN" | "OUT" | "ADD" | "SUB" | "NEG" | "SAV" | "SWP";
export type Zeile = { op: Befehl; arg?: string };
export const BEFEHLE: Befehl[] = ["NOP", "IN", "OUT", "ADD", "SUB", "NEG", "SAV", "SWP"];
export const MIT_ARG: Befehl[] = ["ADD", "SUB"];
export const ARGUMENTE = ["BAK", "1", "2", "3", "5", "10"];
export const MAX_ZEILEN = 8;

export type Ergebnis = { ausgabe: number[]; fehler?: string };

const wert = (a: string | undefined, bak: number) => (a === "BAK" ? bak : Number(a ?? 0));

/** Führt das Programm so lange von oben aus, bis `IN` keine Zahl mehr findet (Ende des Durchlaufs). */
export function fuehreAus(prog: Zeile[], eingabe: number[]): Ergebnis {
  let acc = 0, bak = 0, pos = 0, schritte = 0;
  const aus: number[] = [];
  const hatIn = prog.some(z => z.op === "IN");
  if (!hatIn) return { ausgabe: aus, fehler: "Das Programm liest nie eine Zahl (IN fehlt)." };
  while (schritte++ < 500) {
    for (const z of prog) {
      switch (z.op) {
        case "IN": if (pos >= eingabe.length) return { ausgabe: aus }; acc = eingabe[pos++]; break;
        case "OUT": aus.push(acc); break;
        case "ADD": acc += wert(z.arg, bak); break;
        case "SUB": acc -= wert(z.arg, bak); break;
        case "NEG": acc = -acc; break;
        case "SAV": bak = acc; break;
        case "SWP": [acc, bak] = [bak, acc]; break;
        default: break;
      }
    }
  }
  return { ausgabe: aus, fehler: "Zu viele Schritte (Endlosschleife?)." };
}

export type Aufgabe = { id: string; name: string; text: string; tipp: string; tests: { ein: number[]; aus: number[] }[]; referenz: Zeile[] };
const t = (ein: number[], f: (e: number[]) => number[]) => ({ ein, aus: f(ein) });

export const AUFGABEN: Aufgabe[] = [
  { id: "durch", name: "Durchleiten", text: "Gib jede Zahl unverändert aus.",
    tipp: "Du musst nichts rechnen: Erst die Zahl vom Eingabeband holen (IN), dann gleich wieder aufs Ausgabeband legen (OUT).",
    tests: [t([3, 7, 1], e => e), t([5, 0, 9, 2], e => e)], referenz: [{ op: "IN" }, { op: "OUT" }] },
  { id: "plus", name: "Plus drei", text: "Gib jede Zahl um 3 erhöht aus.",
    tipp: "Hol die Zahl (IN), rechne dann +3 darauf (ADD mit 3) und gib sie aus (OUT). Das Ergebnis steht immer in ACC.",
    tests: [t([1, 2, 3], e => e.map(x => x + 3)), t([10, 0, 5], e => e.map(x => x + 3))], referenz: [{ op: "IN" }, { op: "ADD", arg: "3" }, { op: "OUT" }] },
  { id: "umkehr", name: "Vorzeichen", text: "Gib jede Zahl mit umgedrehtem Vorzeichen aus.",
    tipp: "NEG dreht das Vorzeichen um: aus 4 wird -4. Also: IN, NEG, OUT.",
    tests: [t([4, 8, 1], e => e.map(x => -x)), t([6, 2], e => e.map(x => -x))], referenz: [{ op: "IN" }, { op: "NEG" }, { op: "OUT" }] },
  { id: "doppelt", name: "Verdoppeln", text: "Gib jede Zahl doppelt so groß aus. (Tipp: SAV merkt sich ACC in BAK.)",
    tipp: "Doppelt = die Zahl plus sich selbst. Merk dir die Zahl erst auf dem Merkzettel (SAV legt ACC in BAK ab) und rechne dann ADD BAK.",
    tests: [t([1, 4, 6], e => e.map(x => x * 2)), t([9, 3, 0, 5], e => e.map(x => x * 2))], referenz: [{ op: "IN" }, { op: "SAV" }, { op: "ADD", arg: "BAK" }, { op: "OUT" }] },
  { id: "diff", name: "Differenz", text: "Die Zahlen kommen paarweise (a, dann b). Gib je Paar b − a aus.",
    tipp: "Die erste Zahl (a) musst du dir merken (SAV), während du die zweite (b) holst. Dann rechnest du b minus a: SUB BAK.",
    tests: [t([2, 9, 4, 1], e => [e[1] - e[0], e[3] - e[2]]), t([5, 5, 0, 8], e => [e[1] - e[0], e[3] - e[2]])],
    referenz: [{ op: "IN" }, { op: "SAV" }, { op: "IN" }, { op: "SUB", arg: "BAK" }, { op: "OUT" }] },
  { id: "dreifach", name: "Verdreifachen", text: "Gib jede Zahl dreimal so groß aus.",
    tipp: "Dreifach = Zahl + Zahl + Zahl. Merk sie dir mit SAV und addiere BAK zweimal.",
    tests: [t([1, 2, 5], e => e.map(x => x * 3)), t([7, 0, 4], e => e.map(x => x * 3))],
    referenz: [{ op: "IN" }, { op: "SAV" }, { op: "ADD", arg: "BAK" }, { op: "ADD", arg: "BAK" }, { op: "OUT" }] },
];

export function pruefe(a: Aufgabe, prog: Zeile[]): { ok: boolean; fehlend?: string; ergebnisse: { ein: number[]; soll: number[]; ist: number[]; ok: boolean }[] } {
  const ergebnisse = a.tests.map(te => {
    const r = fuehreAus(prog, te.ein);
    return { ein: te.ein, soll: te.aus, ist: r.ausgabe, ok: !r.fehler && r.ausgabe.length === te.aus.length && r.ausgabe.every((v, i) => v === te.aus[i]) };
  });
  return { ok: ergebnisse.every(e => e.ok), ergebnisse };
}

export const zeilenZahl = (prog: Zeile[]) => prog.filter(z => z.op !== "NOP").length;
export const punkteFuer = (a: Aufgabe, prog: Zeile[]) => Math.max(60, 200 - Math.max(0, zeilenZahl(prog) - a.referenz.length) * 25);

/** Was eine Zeile tut, in einfachen Worten (für Einsteiger). */
export function erklaere(z: Zeile): string {
  const x = z.arg === "BAK" ? "dem Merkzettel BAK" : `der Zahl ${z.arg}`;
  switch (z.op) {
    case "NOP": return "tut nichts (leere Zeile)";
    case "IN": return "holt die nächste Zahl vom Eingabeband nach ACC";
    case "OUT": return "legt die Zahl aus ACC aufs Ausgabeband";
    case "ADD": return `rechnet ACC + ${z.arg === "BAK" ? "BAK" : z.arg}: zählt ${x} zu ACC dazu`;
    case "SUB": return `rechnet ACC − ${z.arg === "BAK" ? "BAK" : z.arg}: zieht ${x} von ACC ab`;
    case "NEG": return "dreht das Vorzeichen von ACC um (aus 4 wird −4)";
    case "SAV": return "schreibt die Zahl aus ACC auf den Merkzettel BAK (ACC bleibt)";
    case "SWP": return "tauscht ACC und BAK miteinander";
  }
}

export type Schritt = { zeile: number; acc: number; bak: number; pos: number; ausgabe: number[]; text: string; ende?: boolean };

/** Das Programm Schritt für Schritt, damit man zusehen kann, was ACC, BAK und die Bänder tun. */
export function verfolge(prog: Zeile[], eingabe: number[], max = 200): Schritt[] {
  const aus: Schritt[] = [];
  if (!prog.some(z => z.op === "IN")) return [{ zeile: 0, acc: 0, bak: 0, pos: 0, ausgabe: [], text: "Das Programm hat keinen IN-Befehl – es liest nie eine Zahl.", ende: true }];
  let acc = 0, bak = 0, pos = 0;
  const ausgabe: number[] = [];
  while (aus.length < max) {
    for (let i = 0; i < prog.length; i++) {
      const z = prog[i];
      const vorher = acc;
      let text = `Zeile ${i + 1}: ${z.op}${z.arg ? " " + z.arg : ""} – ${erklaere(z)}.`;
      switch (z.op) {
        case "IN":
          if (pos >= eingabe.length) { aus.push({ zeile: i, acc, bak, pos, ausgabe: [...ausgabe], text: "Zeile " + (i + 1) + ": IN – das Eingabeband ist leer. Das Programm ist fertig.", ende: true }); return aus; }
          acc = eingabe[pos++]; text += ` ACC ist jetzt ${acc}.`; break;
        case "OUT": ausgabe.push(acc); text += ` Ausgegeben: ${acc}.`; break;
        case "ADD": acc += wert(z.arg, bak); text += ` ACC: ${vorher} → ${acc}.`; break;
        case "SUB": acc -= wert(z.arg, bak); text += ` ACC: ${vorher} → ${acc}.`; break;
        case "NEG": acc = -acc; text += ` ACC: ${vorher} → ${acc}.`; break;
        case "SAV": bak = acc; text += ` BAK ist jetzt ${bak}.`; break;
        case "SWP": [acc, bak] = [bak, acc]; text += ` ACC ${acc}, BAK ${bak}.`; break;
        default: break;
      }
      aus.push({ zeile: i, acc, bak, pos, ausgabe: [...ausgabe], text });
      if (aus.length >= max) return aus;
    }
  }
  return aus;
}
