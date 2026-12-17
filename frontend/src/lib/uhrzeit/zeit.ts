/**
 * Uhrzeit: die Rechnung hinter der Sim. Eine Zeit ist immer »Minuten seit Mitternacht« (0–1439),
 * damit AM/PM, 24 Stunden, Zeigerwinkel und Tagesteil aus einer Zahl folgen.
 */
export const TAG = 1440;

export const norm = (m: number) => ((Math.round(m) % TAG) + TAG) % TAG;
export const stundeVon = (m: number) => Math.floor(norm(m) / 60);
export const minuteVon = (m: number) => norm(m) % 60;
export const zeitAus = (stunde: number, minute: number) => norm(stunde * 60 + minute);
/** Stunde auf dem Zifferblatt: 1–12 (0 Uhr und 12 Uhr zeigen beide die 12). */
export const stunde12 = (m: number) => stundeVon(m) % 12 || 12;
export const istVormittag = (m: number) => norm(m) < 720;

/** Zeigerwinkel in Grad, 0 = oben, im Uhrzeigersinn. Der Stundenzeiger wandert mit den Minuten. */
export function zeigerWinkel(m: number) {
  const n = norm(m);
  return { stunde: (n % 720) / 2, minute: (n % 60) * 6 };
}

const zwei = (n: number) => String(n).padStart(2, "0");

/** 24-Stunden-Anzeige: 07:05, 15:30 */
export const ziffern = (m: number) => `${zwei(stundeVon(m))}:${zwei(minuteVon(m))}`;

/** 12-Stunden-Anzeige: 7:05 AM, 3:30 PM, 12:00 AM = Mitternacht, 12:00 PM = Mittag */
export const ziffern12 = (m: number) => `${stunde12(m)}:${zwei(minuteVon(m))}`;
export const ampm = (m: number): "AM" | "PM" => (istVormittag(m) ? "AM" : "PM");
export const text12 = (m: number) => `${ziffern12(m)} ${ampm(m)}`;

export type Anzeige = "24" | "12";
export const zeigeZeit = (m: number, anzeige: Anzeige) => (anzeige === "12" ? text12(m) : ziffern(m));

// ─── gesprochene Zeit ───────────────────────────────────────────────────────

const EINER = ["null", "eins", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn", "elf",
  "zwölf", "dreizehn", "vierzehn", "fünfzehn", "sechzehn", "siebzehn", "achtzehn", "neunzehn"];
const ZEHNER = ["", "", "zwanzig", "dreißig", "vierzig", "fünfzig"];

/** Zahlwort für 0–59: »sieben«, »dreiundzwanzig«. */
export function zahlWort(n: number): string {
  if (n < 20) return EINER[n];
  const z = Math.floor(n / 10), e = n % 10;
  return e === 0 ? ZEHNER[z] : `${e === 1 ? "ein" : EINER[e]}und${ZEHNER[z]}`;
}

/**
 * »nach«: Viertel nach drei · »viertel«: viertel vier (so sagt man es in Thüringen und Sachsen) ·
 * »digital«: fünfzehn Uhr dreißig.
 */
export type Sprechweise = "nach" | "viertel" | "digital";
export const SPRECHWEISEN: { id: Sprechweise; label: string; beispiel: string }[] = [
  { id: "nach", label: "Viertel nach drei", beispiel: "15:15 → Viertel nach drei" },
  { id: "viertel", label: "viertel vier", beispiel: "15:15 → viertel vier" },
  { id: "digital", label: "fünfzehn Uhr fünfzehn", beispiel: "15:15 → fünfzehn Uhr fünfzehn" },
];

const wort12 = (h: number) => EINER[((h % 12) + 12) % 12 || 12];

/** Die Zeit so, wie man sie sagt. Minuten, die kein Vielfaches von 5 sind, sagt man genau (»drei Uhr dreiundzwanzig«). */
export function sprechen(m: number, weise: Sprechweise = "nach"): string {
  const h = stundeVon(m), mi = minuteVon(m);
  if (weise === "digital") return mi === 0 ? `${zahlWort(h)} Uhr` : `${zahlWort(h)} Uhr ${zahlWort(mi)}`;
  const ganz = h % 12 || 12;
  const ein = ganz === 1 ? "ein" : wort12(ganz);
  const naechste = wort12(h + 1);
  if (mi === 0) return `${ein} Uhr`;
  if (mi % 5 !== 0) return `${ein} Uhr ${zahlWort(mi)}`;
  switch (mi) {
    case 5: return `fünf nach ${wort12(h)}`;
    case 10: return `zehn nach ${wort12(h)}`;
    case 15: return weise === "viertel" ? `viertel ${naechste}` : `Viertel nach ${wort12(h)}`;
    case 20: return `zwanzig nach ${wort12(h)}`;
    case 25: return `fünf vor halb ${naechste}`;
    case 30: return `halb ${naechste}`;
    case 35: return `fünf nach halb ${naechste}`;
    case 40: return `zwanzig vor ${naechste}`;
    case 45: return weise === "viertel" ? `dreiviertel ${naechste}` : `Viertel vor ${naechste}`;
    case 50: return `zehn vor ${naechste}`;
    default: return `fünf vor ${naechste}`;
  }
}

// ─── Tagesteile und Himmel ──────────────────────────────────────────────────

export type TeilId = "nacht" | "morgen" | "vormittag" | "mittag" | "nachmittag" | "abend";
export type Tagesteil = {
  id: TeilId; name: string; icon: string; von: number; bis: number;
  /** Himmelsfarben oben und unten (hell) */
  oben: string; unten: string; sterne: boolean;
};

/** Reihenfolge wie im Tag; »Nacht« reicht über Mitternacht (21–5 Uhr). */
export const TAGESTEILE: Tagesteil[] = [
  { id: "morgen", name: "Morgen", icon: "🌅", von: 300, bis: 540, oben: "#fbbf77", unten: "#fde7b0", sterne: false },
  { id: "vormittag", name: "Vormittag", icon: "🌤️", von: 540, bis: 720, oben: "#7dd3fc", unten: "#e0f2fe", sterne: false },
  { id: "mittag", name: "Mittag", icon: "☀️", von: 720, bis: 840, oben: "#38bdf8", unten: "#fef9c3", sterne: false },
  { id: "nachmittag", name: "Nachmittag", icon: "🌞", von: 840, bis: 1080, oben: "#60a5fa", unten: "#e0f2fe", sterne: false },
  { id: "abend", name: "Abend", icon: "🌇", von: 1080, bis: 1260, oben: "#f472b6", unten: "#fed7aa", sterne: false },
  { id: "nacht", name: "Nacht", icon: "🌙", von: 1260, bis: 300, oben: "#1e1b4b", unten: "#3730a3", sterne: true },
];

export const teilVon = (m: number): Tagesteil => {
  const n = norm(m);
  return TAGESTEILE.find(t => (t.von < t.bis ? n >= t.von && n < t.bis : n >= t.von || n < t.bis))!;
};
export const teil = (id: TeilId) => TAGESTEILE.find(t => t.id === id)!;

/** Abstand zur nächsten Grenze eines Tagesteils (Minuten): für Aufgaben, die nicht auf der Kante liegen sollen. */
export function abstandZurGrenze(m: number): number {
  const n = norm(m);
  return Math.min(...TAGESTEILE.map(t => Math.min(Math.abs(n - t.von), TAG - Math.abs(n - t.von))));
}

/** Sonne oder Mond am Himmel: Tag von 6 bis 20 Uhr. */
export const himmelskoerper = (m: number) => (norm(m) >= 360 && norm(m) < 1200 ? "☀️" : "🌙");

// ─── Zeiger ziehen ──────────────────────────────────────────────────────────

/**
 * Der Minutenzeiger wurde auf `grad` gezogen. Läuft er an der 12 vorbei, ändert sich die Stunde mit
 * (von :55 auf :05 → eine Stunde weiter), sonst bliebe die Uhr sonst auf derselben Stunde stehen.
 */
export function minuteGezogen(alt: number, grad: number, raster = 1): number {
  const n = norm(alt);
  const neu = (Math.round(((grad % 360) + 360) % 360 / 6 / raster) * raster) % 60;
  let h = Math.floor(n / 60);
  const altMin = n % 60;
  if (altMin >= 45 && neu <= 15) h += 1;
  else if (altMin <= 15 && neu >= 45) h -= 1;
  return norm(h * 60 + neu);
}

/** Der Stundenzeiger wurde auf `grad` gezogen: die Stunde folgt, die Minuten und Vormittag/Nachmittag bleiben. */
export function stundeGezogen(alt: number, grad: number): number {
  const n = norm(alt);
  const mi = n % 60;
  const h = Math.round((((grad % 360) + 360) % 360) / 30 - mi / 60) % 12;
  return norm((n >= 720 ? 720 : 0) + ((h + 12) % 12) * 60 + mi);
}

/** Zeit in Minuten, die von `von` bis `bis` vergeht (über Mitternacht gerechnet). */
export const dauerZwischen = (von: number, bis: number) => norm(bis - von);

/** So steht eine Dauer in Worten: »45 Minuten«, »1 Stunde 30 Minuten«. */
export function dauerText(min: number): string {
  const h = Math.floor(min / 60), m = min % 60;
  const stunden = h === 1 ? "1 Stunde" : `${h} Stunden`;
  if (h === 0) return `${m} Minuten`;
  return m === 0 ? stunden : `${stunden} ${m} Minuten`;
}
