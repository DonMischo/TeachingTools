/** Was die Oberfläche aus dem Zustand liest: Texte, Stufen, Flüsse, Rechenwege, Hinweise. Ohne React, damit es sich testen lässt. */
import { GERAETE } from "./geraete";
import { rechnerAn } from "./automatik";
import { ALGEN_TEMP, anteil, BECKEN_CO2, beckenGuete, celsius, CHEMISCH, CO2_JE_MENSCH, KUEHL_FAKTOR, ENTSALZT, FARADAY, H2_ENERGIE, h2Max, MEER, messwert, NAHRUNG_ENERGIE, OFEN_GUETE, SABATIER_WAERME, THERMO_QUELLE, THERMO_RAUM, THERMO_WATT, turbineJetzt, UA_TAUSCHER, raumDerPerson, stundeVon, summe, TAG, TUER, TUER_LUEFTER, WAESCHER_GUETE, WAESCHER_STROM, WAESCHER_WAERME, ZELLE, ZELLE_BRENN, ZELLE_CHEMISCH } from "./schritt";
import { molmasse, STOFFE, type Reaktion, type Stoff } from "./stoffe";
import type { Geraet, Messung, Raum, Zustand } from "./typen";

export const zahl = (x: number, stellen = 1) => x.toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen });
export const prozent = (x: number, stellen = 1) => `${zahl(x * 100, stellen)} %`;

export function uhr(t: number) {
  const h = stundeVon(t), min = Math.round((h % 1) * 60);
  return { tag: Math.floor(t / TAG) + 1, zeit: `${String(Math.floor(h)).padStart(2, "0")}:${String(min).padStart(2, "0")}` };
}
/** »in 2 Tagen«, »in 5 Stunden«: für die Vorausschau */
export function dauerText(s: number) {
  const h = Math.max(1, Math.round(s / 3600));
  return h < 36 ? `in ${h} ${h === 1 ? "Stunde" : "Stunden"}` : `in ${Math.round(h / 24)} Tagen`;
}
export const zeitText = (t: number) => { const u = uhr(t); return `Tag ${u.tag}, ${u.zeit} Uhr`; };

export type Ampel = "gut" | "achtung" | "gefahr";
export const AMPEL_TEXT: Record<Ampel, string> = { gut: "gut", achtung: "Achtung", gefahr: "Gefahr" };
export const co2Ampel = (x: number): Ampel => (x > 0.025 ? "gefahr" : x > 0.01 ? "achtung" : "gut");
export const o2Ampel = (x: number): Ampel => (x < 0.16 ? "gefahr" : x < 0.18 ? "achtung" : "gut");
export const tempAmpel = (c: number): Ampel => (c > 32 || c < 12 ? "gefahr" : c > 28 || c < 16 ? "achtung" : "gut");

export interface Befinden { stufe: 0 | 1 | 2 | 3; gesicht: string; text: string }
/** Wie es jemandem in diesem Raum geht. Das sieht man auch ohne Sensor, nur nicht, woran es liegt. */
export function befinden(r: Raum): Befinden {
  const c = anteil(r, "CO2"), o = anteil(r, "O2"), t = celsius(r.temperatur);
  if (c > 0.03 || o < 0.16) return { stufe: 3, gesicht: "😵", text: "schwindlig" };
  if (c > 0.02) return { stufe: 2, gesicht: "🤕", text: "Kopfschmerzen" };
  if (c > 0.01) return { stufe: 1, gesicht: "🥱", text: "müde" };
  if (t > 28) return { stufe: 1, gesicht: "🥵", text: "schwitzt" };
  if (t < 16) return { stufe: 1, gesicht: "🥶", text: "friert" };
  return { stufe: 0, gesicht: "🙂", text: "fit" };
}

export const leuteIn = (z: Zustand, raum: string) => z.crew.filter((_, i) => raumDerPerson(z, i) === raum);
export const sensorIn = (z: Zustand, raum: string) => z.geraete.find(g => g.art === "sensor" && g.raum === raum && g.an);

/** Was der Sensor seit seinem Einbau gemessen hat, samt dem Wert von jetzt. */
export function messreihe(z: Zustand, raum: string): Messung[] | null {
  const s = sensorIn(z, raum);
  if (!s) return null;
  return [...z.verlauf[raum].filter(m => m.t >= s.gebaut && m.t < z.t), messwert(z, z.raeume.find(r => r.id === raum)!)];
}

/** `menge` in kg/Tag oder W: Hinein und Heraus müssen gleich sein, das prüft ein Test. */
export interface Fluss { name: string; menge: number; wert: string; art: "stoff" | "energie" }
const seite = (m: Reaktion["hinein"], umsatz: number): Fluss[] =>
  (Object.entries(m) as [Stoff, number][]).map(([s, n]) => {
    const menge = n * umsatz * molmasse(s) * TAG;
    return { name: `${STOFFE[s].name} (${STOFFE[s].formel})`, menge, wert: `${zahl(menge, 2)} kg/Tag`, art: "stoff" };
  });
const watt = (name: string, w: number): Fluss => ({ name, menge: w, wert: `${zahl(w, 0)} W`, art: "energie" });

/** Was hineingeht und was herauskommt, im letzten Takt. */
export function fluesse(z: Zustand, g: Geraet): { hinein: Fluss[]; heraus: Fluss[] } {
  const p = g.leistung, r = GERAETE[g.art].reaktion, r2 = z.raeume.find(x => x.id === g.raum)!;
  if (g.art === "waescher" && r) return {
    hinein: [...seite(r.hinein, g.umsatz), watt("Strom", p), watt("Energie aus der Reaktion", g.umsatz * WAESCHER_WAERME)],
    heraus: [...seite(r.heraus, g.umsatz), watt("Wärme", p + g.umsatz * WAESCHER_WAERME)],
  };
  const drin = { elektrolyseur: "Energie im Wasserstoff", kalkofen: "Energie im Löschkalk", becken: "Energie in den Algen" }[g.art as string];
  if (r && drin) {
    const chemisch = g.umsatz * CHEMISCH[g.art]!;
    return { hinein: [...seite(r.hinein, g.umsatz), watt("Strom", p)], heraus: [...seite(r.heraus, g.umsatz), watt(drin, chemisch), watt("Wärme", p - chemisch)] };
  }
  if (g.art === "tauscher") {
    const w = UA_TAUSCHER * (r2.temperatur - MEER);
    return { hinein: [watt("Strom", p), watt("Wärme aus dem Raum", w)], heraus: [watt("Wärme ins Meer", w), watt("Wärme der Pumpe in den Raum", p)] };
  }
  if (g.art === "kuehlgeraet") return { hinein: [watt("Strom", p), watt("Wärme aus der Luft vorn", p * KUEHL_FAKTOR)], heraus: [watt("Wärme hinten, im selben Raum", p * (1 + KUEHL_FAKTOR))] };
  if (g.art === "turbine") return { hinein: [watt("Bewegung der Strömung", turbineJetzt(z))], heraus: [watt("Strom", turbineJetzt(z))] };
  if (g.art === "thermo") return {
    hinein: [watt("Wärme der heißen Quelle", THERMO_QUELLE)],
    heraus: [watt("Strom", THERMO_WATT), watt("Wärme in den Raum", THERMO_RAUM), watt("Wärme ins Meer", THERMO_QUELLE - THERMO_WATT - THERMO_RAUM)],
  };
  if (g.art === "sabatier" && r) return {
    hinein: [...seite(r.hinein, g.umsatz), watt("Strom", p), watt("Energie aus der Reaktion", g.umsatz * SABATIER_WAERME)],
    heraus: [...seite(r.heraus, g.umsatz), watt("Wärme", p + g.umsatz * SABATIER_WAERME)],
  };
  if (g.art === "brennstoffzelle" && r) return {
    hinein: [...seite(r.hinein, g.umsatz), watt("Energie im Wasserstoff", g.umsatz * 2 * H2_ENERGIE)],
    heraus: [...seite(r.heraus, g.umsatz), watt("Strom", g.umsatz * 4 * FARADAY * ZELLE_BRENN), watt("Wärme", g.umsatz * 4 * FARADAY * (ZELLE_CHEMISCH - ZELLE_BRENN))],
  };
  if (g.art === "entsalzer") {
    // Aus 5 Teilen Meerwasser werden 2 Teile Trinkwasser.
    const kg = g.umsatz * molmasse("H2O") * TAG, f = (name: string, menge: number): Fluss => ({ name, menge, wert: `${zahl(menge, 1)} kg/Tag`, art: "stoff" });
    return { hinein: [f("Meerwasser", 2.5 * kg), watt("Strom", p)], heraus: [f("Trinkwasser", kg), f("salziges Restwasser", 1.5 * kg), watt("Wärme", p)] };
  }
  return { hinein: [watt("Strom", p)], heraus: [watt("Wärme", p)] };
}

/** Warum ein eingeschaltetes Gerät gerade steht. */
export function stillstand(z: Zustand, g: Geraet): string | null {
  if (g.defekt) return "defekt";
  if (g.art === "akkubank") return `zu ${zahl(z.strom.akku / z.strom.akkuMax * 100, 0)} % geladen`;
  if (g.art === "h2tank") return `zu ${zahl(z.wasserstoff / h2Max(z) * 100, 0)} % voll`;
  if (!g.an) return z.bau?.regeln.some(r => r.geraet === g.id) && rechnerAn(z) ? "aus: So will es die Regel" : "ausgeschaltet";
  if (g.laeuft) return null;
  if (g.gebaut === z.t) return "startet gleich";
  if (g.art === "werkbank" && !g.regler) return z.bau?.baenke[g.id] ? "gerade arbeitet niemand daran" : "nichts zu tun";
  if ((g.art === "sabatier" || g.art === "brennstoffzelle") && z.wasserstoff <= 0) return h2Max(z) ? "kein Wasserstoff mehr" : "braucht einen Wasserstofftank";
  if (g.art === "brennstoffzelle") return !g.regler ? "wartet: Akku voll genug" : anteil(z.raeume.find(r => r.id === g.raum)!, "O2") <= 0.165 ? "zu wenig Sauerstoff im Raum" : "wird gerade nicht gebraucht";
  if (g.art === "entsalzer" && !g.regler) return "wartet: genug Wasser";
  if (g.art === "waescher" && z.lager.CaOH2 <= 0) return "kein Löschkalk mehr";
  if (g.art === "kalkofen" && !g.regler) return "wartet auf Kalkstein";
  if (g.art === "elektrolyseur" && z.lager.H2O <= 0) return "kein Wasser mehr";
  if (g.art === "tauscher" && !g.regler) return "wartet: kühl genug";
  if (g.art === "becken" && celsius(z.raeume.find(r => r.id === g.raum)!.temperatur) >= ALGEN_TEMP) return "zu heiß für die Algen";
  if (g.art === "elektrolyseur" && !g.regler) return `wartet: genug Sauerstoff`;
  return "zu wenig Strom";
}

export function rechenwegRaum(z: Zustand, r: Raum): string[] {
  const n = leuteIn(z, r.id).length;
  const kg = CO2_JE_MENSCH * molmasse("CO2") * TAG;
  return [
    `Anteil CO₂ = ${zahl(r.luft.CO2, 0)} mol : ${zahl(summe(r), 0)} mol = ${prozent(anteil(r, "CO2"), 2)}`,
    `Anteil O₂ = ${zahl(r.luft.O2, 0)} mol : ${zahl(summe(r), 0)} mol = ${prozent(anteil(r, "O2"), 2)}`,
    `Ausgeatmet: ${n} Personen · ${zahl(kg)} kg/Tag = ${zahl(n * kg)} kg CO₂/Tag`,
  ];
}

export function rechenwegGeraet(z: Zustand, g: Geraet): string[] {
  if (g.art === "waescher" && g.laeuft) {
    const r = z.raeume.find(x => x.id === g.raum)!;
    return [
      `Luftstrom ${zahl(WAESCHER_STROM * 1000, 0)} L/s, davon bleiben ${zahl(WAESCHER_GUETE * 100, 0)} % des CO₂ hängen`,
      `${zahl(WAESCHER_GUETE, 1)} · ${zahl(WAESCHER_STROM, 2)} m³/s · ${zahl(r.luft.CO2 / r.volumen, 2)} mol/m³ = ${zahl(g.umsatz * 1000, 2)} mmol/s`,
    ];
  }
  if (g.art === "elektrolyseur" && g.laeuft) return [
    `Je mol O₂ fließen 4 mol Elektronen: 4 · 96 485 C · ${zahl(ZELLE)} V = ${zahl(4 * 96_485 * ZELLE / 1000, 0)} kJ`,
    `${zahl(g.leistung, 0)} W : ${zahl(4 * 96_485 * ZELLE / 1000, 0)} kJ/mol = ${zahl(g.umsatz * 1000, 2)} mmol O₂/s`,
  ];
  const r = z.raeume.find(x => x.id === g.raum)!;
  if (g.art === "kalkofen" && g.laeuft) return [
    `Vom Strom stecken ${zahl(OFEN_GUETE * 100, 0)} % am Ende im Kalk, der Rest heizt den Raum`,
    `${zahl(g.leistung, 0)} W · ${zahl(OFEN_GUETE, 1)} : ${zahl(WAESCHER_WAERME / 1000, 0)} kJ/mol = ${zahl(g.leistung * OFEN_GUETE / WAESCHER_WAERME * 1000, 2)} mmol/s`,
  ];
  if (g.art === "tauscher" && g.laeuft) return [
    `Wärmestrom = Leitwert · Temperaturunterschied`,
    `${zahl(UA_TAUSCHER, 0)} W/°C · (${zahl(celsius(r.temperatur))} °C − 4 °C) = ${zahl(UA_TAUSCHER * (r.temperatur - MEER), 0)} W`,
  ];
  if (g.art === "kuehlgeraet" && g.laeuft) return [`Bilanz für den Raum: −${zahl(g.leistung * KUEHL_FAKTOR, 0)} W vorn + ${zahl(g.leistung * (1 + KUEHL_FAKTOR), 0)} W hinten = +${zahl(g.leistung, 0)} W`];
  if (g.art === "becken" && g.laeuft) {
    const x = anteil(r, "CO2"), licht = g.leistung * beckenGuete(z) / NAHRUNG_ENERGIE * 1000;
    return [
      `Das Licht reicht für ${zahl(licht, 2)} mmol CO₂/s`,
      `Das CO₂ (${prozent(x, 2)} von nötigen ${prozent(BECKEN_CO2, 1)}) erlaubt ${zahl(Math.min(1, x / BECKEN_CO2) * 100, 0)} % davon`,
      x < BECKEN_CO2 ? "Es bremst: das Kohlenstoffdioxid" : "Es bremst: das Licht",
    ];
  }
  if (g.art === "brennstoffzelle" && g.laeuft) return [
    `Von ${zahl(ZELLE_CHEMISCH, 2)} V im Wasserstoff bleiben ${zahl(ZELLE_BRENN, 2)} V als Strom: ${zahl(ZELLE_BRENN / ZELLE_CHEMISCH * 100, 0)} %`,
    `Hin und zurück: ${zahl(ZELLE_BRENN, 2)} V : ${zahl(ZELLE, 2)} V = ${zahl(ZELLE_BRENN / ZELLE * 100, 0)} % des Stroms`,
  ];
  if (g.art === "sabatier" && g.laeuft) return [`Je kg CO₂ verbraucht er ${zahl(4 * molmasse("H2") / molmasse("CO2") * 1000, 0)} g Wasserstoff und gibt ${zahl(2 * molmasse("H2O") / molmasse("CO2") * 1000, 0)} g Wasser zurück`];
  if (g.art === "thermo") return [`Wirkungsgrad: ${zahl(THERMO_WATT, 0)} W : ${zahl(THERMO_QUELLE, 0)} W = ${zahl(THERMO_WATT / THERMO_QUELLE * 100, 0)} %`];
  if (g.art === "entsalzer" && g.laeuft) return [`${zahl(g.leistung, 0)} W · 24 h : ${zahl(ENTSALZT * molmasse("H2O") * TAG, 0)} kg = ${zahl(g.leistung * 24 / 1000 / (ENTSALZT * molmasse("H2O") * TAG), 2)} kWh je kg`];
  if (g.art === "luefter") return [`Luft je Tür: ${zahl(TUER_LUEFTER * 1000, 0)} L/s statt ${zahl(TUER * 1000, 0)} L/s`];
  return [];
}
