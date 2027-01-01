/**
 * Ein Spiellauf = Auftrag + Befehle + Zeit. Weil nichts gewürfelt wird, ergibt
 * dieselbe Folge immer dieselbe Station. Speichern und Zurückspulen heißt
 * deshalb: noch einmal von vorn rechnen und früher anhalten.
 */
import { auftragNach, neuerRaum, neuesGeraet, RAEUME, SPALTEN, ZEILEN, zielZeit } from "./auftraege";
import { GERAETE } from "./geraete";
import { rechnerAn, regelSetzen } from "./automatik";
import { darfAnbauen, etappenPruefen, forschungOffen, geraeteIn, regelbarIn } from "./etappen";
import { forschen, verstanden } from "./forschung";
import { AKKUBANK, einsaetze, h2Max, raumGeliefert, schritt, SPEICHER_STATION, TAKT } from "./schritt";
import { antworten, bestellen, SEEGANG, seeTakt } from "./see";
import type { Befehl, GeraetArt, Projekt, Raum, Seegang, Zustand } from "./typen";
import { arbeite, eintraege, TEILE, vorziehen, zurueckInsLager } from "./werkstatt";

export interface Lauf { auftrag: string; befehle: Befehl[]; t: number; /** Nur in der Offenen See: Nummer der Seekarte und Seegang */ saat?: number; stufe?: Seegang }

export const REPARATUR = 2;

/** Freie Plätze neben einem bestehenden Raum. */
export function bauplaetze(z: Zustand): { spalte: number; zeile: number }[] {
  const frei = [];
  for (let zeile = 0; zeile < ZEILEN; zeile++) for (let spalte = 0; spalte < SPALTEN; spalte++)
    if (!z.raeume.some(r => r.spalte === spalte && r.zeile === zeile) && !z.bau?.projekte.some(p => p.art === "raum" && p.spalte === spalte && p.zeile === zeile) && nachbarn(z, spalte, zeile).length) frei.push({ spalte, zeile });
  return frei;
}
const nachbarn = (z: Zustand, spalte: number, zeile: number): Raum[] =>
  z.raeume.filter(r => Math.abs(r.spalte - spalte) + Math.abs(r.zeile - zeile) === 1);

function anbauen(z: Zustand, b: Extract<Befehl, { art: "anbauen" }>): string | null {
  if (!z.bau || !darfAnbauen(z) || !RAEUME[b.raumart] || !bauplaetze(z).some(p => p.spalte === b.spalte && p.zeile === b.zeile)) return "Hier kann kein Raum stehen.";
  z.bau.projekte.push({ id: `p${z.naechsteNr++}`, art: "raum", raumart: b.raumart, spalte: b.spalte, zeile: b.zeile, teile: {}, getan: 0 });
  return null;
}

function raumAufstellen(z: Zustand, p: Extract<Projekt, { art: "raum" }>) {
  const neben = nachbarn(z, p.spalte, p.zeile), zahl = z.raeume.filter(r => r.art === p.raumart).length;
  const r = neuerRaum(p.raumart, `${p.raumart}${zahl + 1}`, p.spalte, p.zeile);
  r.speicher = SPEICHER_STATION;
  if (zahl) r.name += ` ${zahl + 1}`;
  z.raeume.push(r);
  z.verlauf[r.id] = [];
  raumGeliefert(z, r);
  for (const n of neben) z.tueren.push([n.id, r.id]);
  z.ereignisse.push({ t: z.t, art: "bau", schluessel: `raum-${r.id}`, schwere: 1, text: `${r.name} ist fertig.` });
}

export function geraetAufstellen(z: Zustand, geraet: GeraetArt, raumId: string) {
  const neu = neuesGeraet(z.naechsteNr++, geraet, raumId, z.t), raum = z.raeume.find(r => r.id === raumId)!;
  // In der Station kommt der Elektrolyseur mit einer einfachen Regel: Beide Schwellen sind gleich.
  if (z.bau && geraet === "elektrolyseur") neu.ein = neu.aus = 0.207;
  z.geraete.push(neu);
  if (geraet === "akkubank") z.strom.akkuMax += AKKUBANK;
  z.ereignisse.push({ t: z.t, art: "bau", schluessel: `bau-${neu.id}`, schwere: 0, text: `${GERAETE[geraet].name} ${z.bau ? "ist fertig" : "gebaut"} (${raum.name}).` });
}

/** Die Arbeitsliste ändern: nur in der Station. */
function werkstatt(z: Zustand, b: Befehl): string | null {
  const w = z.bau;
  if (!w) return "Das geht hier nicht.";
  if (b.art === "vorziehen") return vorziehen(w, b.id);
  if (b.art === "schicht") { w.vormittags = !!b.vormittags; return null; }
  if (b.art === "vorrat") {
    if (!TEILE[b.teil]) return "Dieses Bauteil gibt es nicht.";
    w.projekte.push({ id: `p${z.naechsteNr++}`, art: "vorrat", teil: b.teil, teile: {}, getan: 0 });
    return null;
  }
  if (b.art === "absagen") {
    const p = w.projekte.find(x => x.id === b.id);
    if (!p) return "Dieses Vorhaben gibt es nicht mehr.";
    zurueckInsLager(w, p.teile);
    w.projekte = w.projekte.filter(x => x !== p);
    return null;
  }
  return "Das geht hier nicht.";
}

/** Führt einen Befehl aus. Gibt den Grund zurück, wenn es nicht geht. */
export function befehle(z: Zustand, b: Befehl): string | null {
  if (z.ende) return "Der Auftrag ist schon zu Ende.";
  if (b.art === "anbauen") return anbauen(z, b);
  if (b.art === "bestellen") return bestellen(z, b.kisten, b.einladen);
  if (b.art === "antworten") return antworten(z, b.wahl);
  if (b.art === "forschen" || b.art === "verstanden") return !forschungOffen(z) ? "Forschen könnt ihr erst, wenn alle Etappen geschafft sind." : b.art === "forschen" ? forschen(z, b.thema) : verstanden(z, b.thema);
  if (b.art === "regel") return regelSetzen(z, b.regel);
  if (b.art === "regelweg") { if (z.bau) z.bau.regeln = z.bau.regeln.filter(r => r.geraet !== b.geraet); return null; }
  if (b.art === "bauen") {
    const typ = GERAETE[b.geraet];
    const raum = z.raeume.find(r => r.id === b.raum);
    if (!typ || !raum || !geraeteIn(z).includes(b.geraet)) return "Das geht hier nicht.";
    const geplant = z.bau?.projekte.filter(p => p.art === "geraet" && p.geraet === b.geraet && p.raum === b.raum).length ?? 0;
    if (z.geraete.filter(g => g.raum === b.raum && g.art === b.geraet).length + geplant >= typ.jeRaum)
      return typ.jeRaum > 1 ? `Mehr passen hier nicht hinein: ${typ.name}.` : `Hier steht schon ein Gerät dieser Art: ${typ.name}.`;
    if (z.bau) {
      z.bau.projekte.push({ id: `p${z.naechsteNr++}`, art: "geraet", geraet: b.geraet, raum: b.raum, teile: {}, getan: 0 });
      return null;
    }
    if (z.material < typ.material) return `Es fehlen Bauteile: ${typ.name} braucht ${typ.material}, du hast ${z.material}.`;
    z.material -= typ.material;
    geraetAufstellen(z, b.geraet, b.raum);
    return null;
  }
  if (b.art === "vorrat" || b.art === "vorziehen" || b.art === "absagen" || b.art === "schicht") return werkstatt(z, b);
  const g = z.geraete.find(x => x.id === b.id);
  if (!g) return "Dieses Gerät gibt es nicht mehr.";
  const typ = GERAETE[g.art];
  if (b.art === "schalten") {
    if (rechnerAn(z) && z.bau?.regeln.some(r => r.geraet === g.id)) return "Dieses Gerät schaltet der Steuerrechner. Lösche erst seine Regel.";
    g.an = b.an;
    if (!b.an) { g.laeuft = false; g.leistung = 0; g.umsatz = 0; }
    return null;
  }
  if (b.art === "regeln") {
    const r = typ.regler;
    if (!r || !regelbarIn(z)) return "Dieses Gerät hat keinen Regler zum Einstellen.";
    if (![b.ein, b.aus].every(x => Number.isFinite(x) && x >= r.min && x <= r.max)) return "Diese Schwelle geht nicht.";
    if (r.richtung === "unter" ? b.ein > b.aus : b.ein < b.aus) return r.richtung === "unter"
      ? "»An« muss unter »aus« liegen, sonst weiß der Regler nicht, was er tun soll." : "»An« muss über »aus« liegen, sonst weiß der Regler nicht, was er tun soll.";
    g.ein = b.ein;
    g.aus = b.aus;
    return null;
  }
  if (b.art === "reparieren") {
    if (!g.defekt && !g.klappert) return "Das Gerät ist nicht defekt.";
    if (z.bau) {
      if (!z.bau.teile.platine) return "Für die Reparatur fehlt eine Platine im Lager. Du kannst eine auf Vorrat herstellen lassen.";
      // Die alte Platine kommt ins Lager für Rohstoffe.
      z.bau.teile.platine--;
      for (const [r, kg] of eintraege(TEILE.platine.roh)) z.bau.roh[r] += kg;
    } else if (z.material < REPARATUR) return `Es fehlen Bauteile: Die Reparatur braucht ${REPARATUR}, du hast ${z.material}.`;
    else z.material -= REPARATUR;
    const text = g.defekt ? "repariert" : "gewartet";
    g.defekt = false;
    g.starts = 0;
    delete g.haelt;
    delete g.klappert;
    z.ereignisse.push({ t: z.t, art: "bau", schluessel: `rep-${g.id}-${z.t}`, schwere: 0, text: `${typ.name} ${text}.` });
    return null;
  }
  // Ein defektes Gerät abzubauen darf keine kostenlose Reparatur sein.
  if (z.bau) {
    if (g.art === "werkbank" && z.geraete.filter(x => x.art === "werkbank").length < 2) return "Das ist deine einzige Werkbank. Ohne sie lässt sich nichts mehr bauen.";
    const bank = z.bau.baenke[g.id];
    if (bank) for (const [r, kg] of eintraege(TEILE[bank.teil].roh)) z.bau.roh[r] += kg;
    delete z.bau.baenke[g.id];
    const teile = { ...typ.teile };
    if (g.defekt && teile.platine) { teile.platine--; for (const [r, kg] of eintraege(TEILE.platine.roh)) z.bau.roh[r] += kg; }
    zurueckInsLager(z.bau, teile);
  } else z.material += typ.material - (g.defekt ? REPARATUR : 0);
  z.geraete = z.geraete.filter(x => x !== g);
  if (z.bau) z.bau.regeln = z.bau.regeln.filter(r => r.geraet !== g.id);
  if (g.art === "akkubank") {
    // Was nicht mehr hineinpasst, geht zurück ins Netz.
    z.strom.akkuMax -= AKKUBANK;
    const zuviel = Math.max(0, z.strom.akku - z.strom.akkuMax);
    z.strom.akku -= zuviel;
    z.energie.geliefert -= zuviel;
  }
  if (g.art === "h2tank") { const zuviel = Math.max(0, z.wasserstoff - h2Max(z)); z.wasserstoff -= zuviel; z.draussen.H2 += zuviel; }
  z.ereignisse.push({ t: z.t, art: "bau", schluessel: `ab-${g.id}`, schwere: 0, text: `${typ.name} abgebaut.` });
  return null;
}

/** Ein Takt mit Zielprüfung. Die Vorausschau lässt die Etappe stehen, damit sich ihr Plan nicht von selbst ändert. */
export function weiter(z: Zustand, mitEtappen = true) {
  if (z.bau && !z.ende) {
    const fertig = arbeite(z, TAKT, einsaetze(z));
    for (const p of fertig) {
      if (p.art === "geraet") geraetAufstellen(z, p.geraet, p.raum);
      else if (p.art === "raum") raumAufstellen(z, p);
    }
    if (fertig.length && !z.bau.projekte.length) z.ereignisse.push({ t: z.t, art: "bau", schluessel: `leer-${z.t}`, schwere: 1, text: "Die Arbeitsliste ist leer. Was baut die Crew als Nächstes?" });
  }
  schritt(z);
  if (z.bau && !z.ende && mitEtappen) etappenPruefen(z);
  if (z.see && !z.ende) seeTakt(z, !mitEtappen);
  const a = auftragNach(z.auftrag);
  if (!z.ende && z.t >= zielZeit(a)) {
    z.ende = "geschafft";
    z.ereignisse.push({ t: z.t, art: "ende", schluessel: "geschafft", schwere: 0, text: a.schluss });
  }
}

/** Rechnet einen Lauf bis zu seiner Zeit nach, auf Wunsch in Häppchen von `takte`: Hundert Tage dauern sonst ein paar Sekunden am Stück. */
export function nachrechner(l: Lauf): { z: Zustand; rechne: (takte: number) => boolean } {
  const z = auftragNach(l.auftrag).start(l);
  const liste = [...l.befehle].sort((a, b) => a.t - b.t);
  let i = 0;
  return { z, rechne: takte => {
    for (let n = 0; ; n++) {
      while (i < liste.length && liste[i].t <= z.t) befehle(z, liste[i++]);
      if (z.t >= l.t || z.ende) return true;
      if (n >= takte) return false;
      weiter(z);
    }
  } };
}
export function rechne(l: Lauf): Zustand { const r = nachrechner(l); r.rechne(Infinity); return r.z; }

/** Zurück zu einem Zeitpunkt; spätere Befehle fallen weg. */
export function zurueck(l: Lauf, t: number): Lauf {
  const ziel = Math.max(0, Math.floor(t / TAKT) * TAKT);
  return { ...l, t: ziel, befehle: l.befehle.filter(b => b.t < ziel) };
}

/** Prüft einen gespeicherten Lauf (er kommt aus dem Browser und kann alt oder kaputt sein). */
export function istLauf(x: unknown): x is Lauf {
  const l = x as Lauf | null;
  return !!l && typeof l === "object" && auftragNach(l.auftrag).id === l.auftrag
    && Number.isFinite(l.t) && l.t >= 0 && l.t <= zielZeit(auftragNach(l.auftrag))
    && Array.isArray(l.befehle) && l.befehle.length <= 5000 && (l.stufe === undefined || l.stufe in SEEGANG) && (l.saat === undefined || Number.isInteger(l.saat))
    && l.befehle.every(b => b && Number.isFinite(b.t) && ["bauen", "abbauen", "schalten", "regeln", "reparieren", "anbauen", "vorrat", "vorziehen", "absagen", "schicht", "forschen", "verstanden", "regel", "regelweg", "bestellen", "antworten"].includes(b.art));
}
