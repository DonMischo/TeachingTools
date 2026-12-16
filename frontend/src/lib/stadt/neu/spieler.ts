/**
 * Testspieler für den neuen Aufbau: damit werden Tempo und Sackgassen gemessen, ohne von Hand zu spielen.
 *   lehrling   baut, was die Anzeige verlangt (ein Gebäude je Entscheidung)
 *   nichtstuer setzt nur den Marktplatz
 *   chaot      setzt irgendetwas Freigeschaltetes irgendwo in die Nähe
 */
import { bau, BAUTEN, STAENDE, type BauArt, type Dienst, type Ware } from "./regeln";
import { baue, bedarf, besetzung, bewohner, hatDienst, neueWelt, pruefe, schritt, type Welt } from "./welt";
import type { Gelaende } from "@/lib/gelaende/gelaende";

export type Art = "lehrling" | "nichtstuer" | "chaot";

const zufall = (seed: number) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;

/** ringförmig um (ci, cj) suchen; erste gute Stelle ab Abstand `von` */
export function suche(w: Welt, art: BauArt, ci: number, cj: number, von = 0, bis = 220): [number, number] | null {
  const a = bau(art);
  let ersatz: [number, number] | null = null;
  for (let r = von; r <= bis; r += 3) {
    const schritte = Math.max(8, Math.round(r * 1.6));
    for (let s = 0; s < schritte; s++) {
      const w0 = (s / schritte) * Math.PI * 2;
      const i = Math.round(ci + Math.cos(w0) * r - a.w / 2), j = Math.round(cj + Math.sin(w0) * r - a.h / 2);
      const pr = pruefe(w, art, i, j);
      if (!pr.ok) continue;
      if (pr.guete >= 0.6) return [i, j];
      ersatz ??= [i, j];
    }
  }
  return ersatz;
}

const markt = (w: Welt) => w.bauten.find(b => b.art === "markt")!;
const erzeuger = (ware: Ware) => (Object.keys(BAUTEN) as BauArt[]).find(a => ware in (bau(a).aus ?? {}));
const leistung = (w: Welt, ware: Ware) => w.bauten.reduce((s, b) => s + (bau(b.art).aus?.[ware] ?? 0) * b.guete, 0);
const verbraucht = (w: Welt, ware: Ware) => w.bauten.reduce((s, b) => s + (bau(b.art).ein?.[ware] ?? 0), 0);

/** welcher Betrieb muss her, damit `ware` um `menge` je Schritt fließt? (erst die fehlende Vorstufe) */
function fehlenderBetrieb(w: Welt, ware: Ware, menge: number): BauArt | null {
  const genug = leistung(w, ware) >= menge;
  const art = erzeuger(ware);
  if (!art || !w.frei.has(art)) return null;
  for (const [ein, x] of Object.entries(bau(art).ein ?? {}) as [Ware, number][]) {
    // auch ein vorhandener Betrieb nützt nichts, wenn ihm der Rohstoff fehlt
    const vor = fehlenderBetrieb(w, ein, verbraucht(w, ein) + (genug ? 0 : x));
    if (vor) return vor;
  }
  return genug ? null : art;
}

function setze(w: Welt, art: BauArt, ci: number, cj: number, von: number): boolean {
  const pr0 = bau(art);
  if (w.taler < pr0.taler) return false;
  const p = suche(w, art, ci, cj, von);
  return !!p && !!baue(w, art, p[0], p[1]);
}

/** ein Entschluss des Lehrlings; false = gerade nichts zu tun oder er spart auf etwas */
export function lehrlingZug(w: Welt): boolean {
  const m = markt(w), mi = m.i + 2, mj = m.j + 2;
  const ew = bewohner(w), bes = besetzung(w, ew);
  const hoechster = ew.reduce((a, x, k) => (x > 0 ? k : a), 0);
  const naechster = Math.min(3, hoechster + 1);
  const dienste: [Dienst, BauArt][] = [["wasser", "brunnen"], ["markt", "markt"], ["glaube", "kapelle"], ["kirche", "kirche"], ["recht", "rathaus"], ["bad", "badehaus"]];
  const hat = (art: BauArt) => w.bauten.some(b => b.art === art);
  const fliesst = (ware: Ware, menge: number): boolean => {
    const art = fehlenderBetrieb(w, ware, menge);
    // nicht noch einen bauen, solange Leute fehlen: erst auf Zuzug warten
    if (!art || (bes.offen > 6 && hat(art))) return false;
    return setze(w, art, mi, mj, bau(art).draussen ? 56 : 20);
  };

  // kein Bauland mehr: ein weiterer Markt erschließt neues
  if ((w.keinBauland || w.obdachlos.length) && w.bauten.filter(b => b.art === "markt").length < 6 && w.tick % 60 < 5 && setze(w, "markt", mi, mj, 52)) return true;
  // 1. wer schon da ist: Dienste, die vielen fehlen
  for (const [d, art] of dienste) {
    if (!w.frei.has(art)) continue;
    const ohne: number[] = [];
    let alle = 0;
    for (const [id, h] of w.haeuser) {
      if (!STAENDE[h.stand].dienste.includes(d)) continue;
      alle++;
      if (!hatDienst(w, w.nachId.get(id)!, d)) ohne.push(id);
    }
    if (alle >= 4 && ohne.length / alle > 0.2) {
      const p = w.nachId.get(ohne[Math.floor(ohne.length / 2)])!;
      if (setze(w, art, Math.round(p.x), Math.round(p.y), 0)) return true;
    }
  }
  // 2. ihre Waren
  const will = bedarf(ew);
  for (let k = 0; k <= hoechster; k++) for (const ware of Object.keys(STAENDE[k].waren) as Ware[]) if (fliesst(ware, Math.max(will[ware] * 1.1, 0.4))) return true;
  // die Häuser, die aufsteigen könnten, liegen außerhalb des Einzugsbereichs: noch eines bauen
  for (const [d, art] of dienste) {
    if (art === "markt" || !w.frei.has(art) || !hat(art)) continue;
    const kandidaten = [...w.haeuser].filter(([, h]) => h.stand === naechster - 1 && STAENDE[naechster].dienste.includes(d));
    const ohne = kandidaten.filter(([id]) => !hatDienst(w, w.nachId.get(id)!, d));
    if (kandidaten.length >= 8 && ohne.length / kandidaten.length > 0.6) {
      const p = w.nachId.get(ohne[Math.floor(ohne.length / 2)][0])!;
      if (setze(w, art, Math.round(p.x), Math.round(p.y), 0)) return true;
    }
  }
  // Platz für neue Siedler: etwas mehr Fisch, als gerade gegessen wird
  if ((w.nahrungKnapp || ew[0] < 260) && fliesst("fisch", will.fisch * 1.3 + 0.3)) return true;
  // 3. was für den nächsten Stand fehlt: erst die Baustoffe, dann darauf sparen
  for (const [d, art] of dienste) {
    if (art === "markt" || !STAENDE[naechster].dienste.includes(d) || !w.frei.has(art) || hat(art)) continue;
    for (const [ware, x] of Object.entries(bau(art).stoffe) as [Ware, number][]) if (w.lager[ware] < x && fliesst(ware, verbraucht(w, ware) + 0.3)) return true;
    return setze(w, art, mi, mj, 8);
  }
  for (const ware of [...Object.keys(STAENDE[naechster].waren), ...Object.keys(STAENDE[naechster].ausbau)] as Ware[]) if (fliesst(ware, Math.max(will[ware] * 1.1, verbraucht(w, ware) + 0.3))) return true;
  // 4. Baustoffe auf Vorrat, dann der Dom
  for (const ware of ["holz", "bretter", "ziegel"] as Ware[]) if (fliesst(ware, verbraucht(w, ware) + 0.3)) return true;
  if (w.frei.has("dom") && !hat("dom")) return setze(w, "dom", mi, mj, 14);
  return false;
}

/** Startplatz: flach, am Fluss, Wald in Reichweite */
export function gruende(w: Welt): boolean {
  const g = w.g, f = g.flussLinie[Math.floor(g.flussLinie.length / 2)];
  const ci = f ? Math.round(f.x / g.zelle) : g.n / 2, cj = f ? Math.round(f.y / g.zelle) : g.n / 2;
  // ringsum Bauland, damit die Stadt nach allen Seiten wachsen kann
  const frei = (i: number, j: number) => {
    for (let y = j - 30; y <= j + 30; y += 5) for (let x = i - 30; x <= i + 30; x += 5) {
      if (x < 0 || y < 0 || x >= g.n || y >= g.n || g.aue[y * g.n + x] || g.wasser[y * g.n + x]) return false;
    }
    return true;
  };
  let p: [number, number] | null = null;
  for (let r = 30; r <= 90 && !p; r += 5) for (let s = 0; s < 32 && !p; s++) {
    const i = Math.round(ci + Math.cos((s / 32) * Math.PI * 2) * r), j = Math.round(cj + Math.sin((s / 32) * Math.PI * 2) * r);
    if (frei(i, j) && pruefe(w, "markt", i, j).ok) p = [i, j];
  }
  p ??= suche(w, "markt", ci, cj, 14);
  return !!p && !!baue(w, "markt", p[0], p[1]);
}

export interface Lauf {
  w: Welt;
  ereignisse: { t: number; was: string }[];
  gebaut: { t: number; art: BauArt }[];
  talerMin: number;
  /** längste Zeit ohne neue Freischaltung oder neuen Stand, solange noch etwas aussteht */
  durststrecke: number;
}

/** `takt` = Schritte zwischen zwei Entschlüssen (5 = flink, 30 = wie jemand, der auch liest und schaut) */
export function spiele(g: Gelaende, art: Art, seed: number, schritte = 3600, takt = 5): Lauf {
  const w = neueWelt(g, seed);
  gruende(w);
  return weiter(w, art, seed, schritte, takt);
}

/** eine laufende Stadt weiterspielen */
export function weiter(w: Welt, art: Art, seed: number, schritte: number, takt = 5): Lauf {
  const z = zufall(seed + 1), gebaut: Lauf["gebaut"] = [];
  let talerMin = w.taler;
  for (let t = 0; t < schritte; t++) {
    const vorher = w.bauten.length;
    if (art === "lehrling" && t % takt === 0 && w.bauten.length) lehrlingZug(w);
    if (art === "chaot" && t % 30 === 0 && w.bauten.length) {
      const frei = [...w.frei], a = frei[Math.floor(z() * frei.length)], m = markt(w);
      const p = suche(w, a, m.i + Math.round((z() - 0.5) * 60), m.j + Math.round((z() - 0.5) * 60), 0, 60);
      if (p) baue(w, a, p[0], p[1]);
    }
    if (w.bauten.length > vorher) gebaut.push({ t: w.tick, art: w.bauten[w.bauten.length - 1].art });
    schritt(w);
    talerMin = Math.min(talerMin, w.taler);
    if (w.bauten.some(b => b.art === "dom" && (b.fort ?? 0) >= 1)) break;
  }
  let durststrecke = 0, zuletzt = 0;
  for (const e of w.ereignisse) { durststrecke = Math.max(durststrecke, e.t - zuletzt); zuletzt = e.t; }
  if (!w.bauten.some(b => b.art === "dom" && (b.fort ?? 0) >= 1)) durststrecke = Math.max(durststrecke, w.tick - zuletzt);
  return { w, ereignisse: w.ereignisse, gebaut, talerMin, durststrecke };
}
