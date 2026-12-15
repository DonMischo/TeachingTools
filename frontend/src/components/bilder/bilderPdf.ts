/**
 * PDFs der Digitalen Bilder zum Herunterladen: das Funk-Diplom (A4 quer) und das Merkblatt (A4 hoch).
 * Gestaltet wie die TT-Zusammenfassungen (presentations/mathe9/build.py): sandfarbene Seite, Kopf mit
 * Emoji-Kachel, Kicker und orangem Strich, weiße Karten mit farbiger Kante (Merke grün, Achtung rot),
 * Fußzeile. jsPDF mit Standardschrift: Emojis werden über ein Canvas als Bild gesetzt, Sterne gezeichnet.
 */
import type { jsPDF as JsPdf } from "jspdf";
import { fuerPdf } from "@/lib/pdfText";
import { pixi } from "@/lib/bilder/bildfunk";
import { skalieren } from "@/lib/bilder/raster";
import { canvasAus } from "./bildLaden";

export type Rgb = [number, number, number];
// Farben wie in der Mathe-Zusammenfassung
export const BG: Rgb = [244, 240, 234], TXT: Rgb = [26, 48, 96], MUT: Rgb = [90, 104, 128], ACC: Rgb = [224, 120, 32];
export const RAHMEN: Rgb = [204, 192, 160], KOPFZEILE: Rgb = [237, 232, 224], ZEILENLINIE: Rgb = [236, 230, 218];
const GRUEN: Rgb = [106, 146, 26], GRUEN_T: Rgb = [77, 108, 16], GRUEN_BG: Rgb = [246, 250, 238];
const ROT: Rgb = [200, 48, 48], ROT_BG: Rgb = [253, 243, 242], BLAU: Rgb = [37, 99, 235], GOLD: Rgb = [245, 158, 11];

export const pdf = (s: string) => fuerPdf(s.replace(/ⁿ/g, "^n"));
/** »🔲 Pixel und Bits« → ["🔲", "Pixel und Bits"]. */
const emojiTeilen = (s: string): [string, string] => { const m = s.match(/^(\S+)\s+(.*)$/u); return m && !/[A-Za-zÄÖÜäöü0-9]/.test(m[1]) ? [m[1], m[2]] : ["", s]; };

/** Emoji als Bild (die PDF-Schrift kennt keine). Ohne Canvas (Tests) bleibt die Stelle leer. */
export function emoji(doc: JsPdf, zeichen: string, x: number, y: number, mm: number) {
  if (!zeichen || typeof document === "undefined") return;
  try {
    const cv = document.createElement("canvas"); cv.width = cv.height = 96;
    const ctx = cv.getContext("2d"); if (!ctx) return;
    ctx.font = '78px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(zeichen, 48, 54);
    doc.addImage(cv.toDataURL("image/png"), "PNG", x, y, mm, mm, `emoji-${zeichen}`, "FAST");
  } catch { /* nur Schmuck */ }
}

export async function logo(): Promise<string | null> {
  try {
    const b = await (await fetch("/EGE_logo.png")).blob();
    return await new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result as string); r.onerror = () => res(null); r.readAsDataURL(b); });
  } catch { return null; }
}

/** Kopfzeile ganz oben: Logo und »TT – Teaching Tools · …«. */
async function oben(doc: JsPdf, x: number, y: number, text: string) {
  const l = await logo();
  if (l) { try { doc.addImage(l, "PNG", x, y - 6, 9, 9, "logo", "FAST"); } catch { /* ohne Logo */ } }
  doc.setFont("helvetica", "bold").setFontSize(8).setTextColor(...MUT).text(pdf(text), x + (l ? 11 : 0), y);
}

/** Seitenkopf wie `page()` in der Zusammenfassung; liefert die y-Lage unter dem orangen Strich. */
function kopf(doc: JsPdf, x: number, y: number, b: number, em: string, kicker: string, titel: string, sub: string): number {
  doc.setFillColor(255, 255, 255).setDrawColor(...RAHMEN).setLineWidth(0.25).roundedRect(x, y, 14, 14, 3.5, 3.5, "FD");
  emoji(doc, em, x + 2.2, y + 2.2, 9.6);
  doc.setFont("helvetica", "bold").setFontSize(7).setTextColor(...ACC).text(pdf(kicker.toUpperCase()), x + 18, y + 3.6, { charSpace: 0.35 });
  doc.setFontSize(17).setTextColor(...TXT).text(pdf(titel), x + 18, y + 10.2);
  doc.setFont("helvetica", "normal").setFontSize(8.6).setTextColor(...MUT).text(pdf(sub), x + 18, y + 14.6);
  doc.setFillColor(...ACC).rect(x, y + 17.5, b, 0.9, "F");
  return y + 22;
}

export function fuss(doc: JsPdf, b: number, h: number, links: string, rechts: string) {
  doc.setDrawColor(...RAHMEN).setLineWidth(0.25).line(11, h - 9, b - 11, h - 9);
  doc.setFont("helvetica", "normal").setFontSize(7).setTextColor(...MUT);
  doc.text(pdf(links), 11, h - 5.5).text(pdf(rechts), b - 11, h - 5.5, { align: "right" });
}

type Art = "normal" | "merk" | "achtung" | "so";
const ARTEN: Record<Art, { kante: Rgb; titel: Rgb; grund: Rgb; icon: string }> = {
  normal: { kante: ACC, titel: TXT, grund: [255, 255, 255], icon: "" },
  so: { kante: BLAU, titel: BLAU, grund: [255, 255, 255], icon: "🛠️" },
  merk: { kante: GRUEN, titel: GRUEN_T, grund: GRUEN_BG, icon: "💡" },
  achtung: { kante: ROT, titel: ROT, grund: ROT_BG, icon: "⚠️" },
};

const Z = 3.75; // Zeilenabstand bei 8,8 pt

/** Karte mit farbiger Kante (`.box`): Höhe messen oder zeichnen. */
function box(doc: JsPdf, x: number, y: number, b: number, art: Art, titel: string, punkte: string[], zeichnen = true): number {
  const a = ARTEN[art], [em, t] = emojiTeilen(titel), icon = em || a.icon;
  doc.setFont("helvetica", "normal").setFontSize(8.8);
  const zeilen = punkte.map(p => doc.splitTextToSize(pdf(p), b - 11) as string[]);
  const h = 10 + zeilen.reduce((s, z) => s + z.length * Z + 1.3, 0) + 1;
  if (!zeichnen) return h;
  doc.setFillColor(...a.grund).setDrawColor(...RAHMEN).setLineWidth(0.25).roundedRect(x, y, b, h, 3, 3, "FD");
  doc.setFillColor(...a.kante).roundedRect(x, y, 1.8, h, 0.9, 0.9, "F").rect(x + 0.9, y, 0.9, h, "F");
  emoji(doc, icon, x + 4, y + 2.6, 4.2);
  doc.setFont("helvetica", "bold").setFontSize(10).setTextColor(...a.titel).text(pdf(t), x + (icon ? 9.2 : 4.5), y + 5.9);
  let yy = y + 11;
  doc.setFont("helvetica", "normal").setFontSize(8.8).setTextColor(...TXT);
  for (const z of zeilen) {
    if (punkte.length > 1) doc.setFillColor(...a.kante).circle(x + 5.4, yy - 1.05, 0.65, "F");
    doc.text(z, x + (punkte.length > 1 ? 7.6 : 4.5), yy);
    yy += z.length * Z + 1.3;
  }
  return h;
}

/** Fünfzackiger Stern um (x, y), voll = gold, sonst heller Umriss. */
function stern(doc: JsPdf, x: number, y: number, r: number, voll: boolean) {
  const p: [number, number][] = [];
  for (let k = 0; k < 10; k++) {
    const w = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r * 0.45 : r;
    p.push([x + rr * Math.cos(w), y + rr * Math.sin(w)]);
  }
  doc.setLineWidth(0.25);
  if (voll) doc.setFillColor(...GOLD).setDrawColor(190, 120, 0);
  else doc.setFillColor(...KOPFZEILE).setDrawColor(...RAHMEN);
  doc.lines(p.slice(1).map((q, i) => [q[0] - p[i][0], q[1] - p[i][1]]), p[0][0], p[0][1], [1, 1], "FD", true);
}

const heute = () => new Date().toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric" });

// ── Funk-Diplom ──────────────────────────────────────────────────────────────

export type DiplomZeile = { titel: string; icon: string; sterne: number };

export async function diplomPdf(name: string, zeilen: DiplomZeile[]) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "landscape" });
  const B = 297, H = 210;

  // Titelseite: oben weiß, nach unten Sand (wie .title)
  doc.setFillColor(...BG).rect(0, 0, B, H, "F");
  for (let i = 0; i < 30; i++) {
    const t = i / 30, c = BG.map(v => Math.round(255 + (v - 255) * t)) as Rgb;
    doc.setFillColor(...c).rect(0, i * 3, B, 3.2, "F");
  }
  await oben(doc, 14, 15, "TT – Teaching Tools · Informatik · Digitale Bilder");

  // links: Pixi auf einer Karte
  doc.setFillColor(255, 255, 255).setDrawColor(...RAHMEN).setLineWidth(0.25).roundedRect(14, 30, 92, 122, 5, 5, "FD");
  if (typeof document !== "undefined") doc.addImage(canvasAus(skalieren(pixi(64), 256, 256)).toDataURL("image/png"), "PNG", 18, 36, 84, 84, "pixi", "FAST");
  doc.setFont("helvetica", "bold").setFontSize(10).setTextColor(...TXT).text("Sonde Pixi", 60, 134, { align: "center" });
  doc.setFont("helvetica", "normal").setFontSize(8.5).setTextColor(...MUT).text(pdf("funkt Bilder vom Mond Pixelon zur Erde"), 60, 140, { align: "center" });

  // rechts: Titel wie .hero
  const x = 118, b = B - 14 - x;
  doc.setFont("helvetica", "bold").setFontSize(7.5).setTextColor(...ACC).text(pdf("FUNK-DIPLOM · BILDFUNK VOM MOND PIXELON"), x, 38, { charSpace: 0.4 });
  doc.setFontSize(34).setTextColor(...TXT).text(pdf("Profi-Funker·in"), x, 53);
  doc.setTextColor(...ACC).text("von Pixelon", x, 67);
  doc.setFont("helvetica", "normal").setFontSize(10).setTextColor(...MUT).text("verliehen an", x, 81);
  const nm = pdf(name.trim());
  if (nm) doc.setFont("helvetica", "bold").setFontSize(22).setTextColor(...TXT).text(nm, x, 93);
  doc.setDrawColor(...ACC).setLineWidth(0.6).line(x, 96, x + 110, 96);

  const summe = zeilen.reduce((a, z) => a + z.sterne, 0);
  box(doc, x, 104, b, "merk", `Geschafft: ${summe} von ${zeilen.length * 3} Sternen`,
    ["Du weißt, wie Auflösung, Farbtiefe, Lauflänge und JPG zusammenspielen — und funkst jedes Bild so klein wie möglich, ohne dass die Bodenstation etwas übersieht."]);

  // Missionen als Karte in zwei Spalten
  const ky = 130, kh = 54;
  doc.setFillColor(255, 255, 255).setDrawColor(...RAHMEN).setLineWidth(0.25).roundedRect(x, ky, b, kh, 4, 4, "FD");
  emoji(doc, "🛰️", x + 4, ky + 2.8, 4.4);
  doc.setFont("helvetica", "bold").setFontSize(10).setTextColor(...TXT).text("Alle Missionen", x + 9.6, ky + 6.2);
  const halb = Math.ceil(zeilen.length / 2), sb = (b - 8) / 2;
  zeilen.forEach((z, i) => {
    const sx = x + 4 + (i >= halb ? sb : 0), sy = ky + 15 + (i % halb) * 9.5;
    if (i % halb) doc.setDrawColor(...ZEILENLINIE).setLineWidth(0.2).line(sx, sy - 5.6, sx + sb - 4, sy - 5.6);
    emoji(doc, z.icon, sx, sy - 3.6, 4.4);
    doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(...TXT).text(pdf(`${i + 1}. ${z.titel}`), sx + 6, sy);
    for (let k = 0; k < 3; k++) stern(doc, sx + sb - 20 + k * 5.6, sy - 1.2, 2.2, k < z.sterne);
  });

  // Unterschriften unter Pixi
  doc.setDrawColor(...RAHMEN).setLineWidth(0.3).line(14, 176, 56, 176).line(64, 176, 106, 176);
  doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(...TXT).text(pdf(heute()), 35, 174, { align: "center" });
  doc.setFont("helvetica", "bold").setTextColor(...ACC).text("Pixi", 85, 174, { align: "center" });
  doc.setFont("helvetica", "normal").setFontSize(7.5).setTextColor(...MUT).text("Datum", 35, 180, { align: "center" }).text("Bodenstation Erde", 85, 180, { align: "center" });

  fuss(doc, B, H, "TT – Teaching Tools · Digitale Bilder · Funk-Diplom", heute());
  doc.save(`Funk-Diplom${nm ? "_" + nm.replace(/[^\wÄÖÜäöüß-]+/g, "_") : ""}.pdf`);
}

// ── Merkblatt ────────────────────────────────────────────────────────────────

export type MerkAbschnitt = { titel: string; punkte: string[] };

export async function merkblattPdf(abschnitte: MerkAbschnitt[], begriffe: [string, string][]) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const B = 210, H = 297, R = 11, LUECKE = 5, SPALTE = (B - 2 * R - LUECKE) / 2;
  let seite = 1;
  const neueSeite = () => { doc.setFillColor(...BG).rect(0, 0, B, H, "F"); };
  neueSeite();
  await oben(doc, R, 12, "TT – Teaching Tools · Informatik");
  let y = kopf(doc, R, 17, B - 2 * R, "🖼️", "Digitale Bilder · Merkblatt", "Das Wichtigste auf einen Blick",
    "Pixel, Farben, Auflösung, Speicher, Codieren, Formate und Bearbeiten — dazu die Fachbegriffe.");

  // Formel wie .formula: weiß, oranger Rahmen, mittig
  doc.setFont("helvetica", "bold").setFontSize(14);
  const formel = pdf("Speicherbedarf = Breite × Höhe × Farbtiefe ÷ 8"), fb = doc.getTextWidth(formel) + 16;
  doc.setFillColor(255, 255, 255).setDrawColor(...ACC).setLineWidth(0.6).roundedRect((B - fb) / 2, y, fb, 15, 3.5, 3.5, "FD");
  doc.setTextColor(...TXT).text(formel, B / 2, y + 6.6, { align: "center" });
  doc.setFont("helvetica", "normal").setFontSize(7.8).setTextColor(...MUT)
    .text(pdf("Ergebnis in Byte · Beispiel: 512 × 512 × 24 ÷ 8 = 786 432 Byte = 768 KB"), B / 2, y + 11.8, { align: "center" });
  y += 20;

  // Abschnitte in zwei Spalten, jeweils in die kürzere
  const karten: { art: Art; titel: string; punkte: string[] }[] = [
    ...abschnitte.map(a => ({ art: "normal" as Art, titel: a.titel, punkte: a.punkte })),
    { art: "merk", titel: "Merke", punkte: ["Doppelte Breite und doppelte Höhe = 4-mal so viele Pixel = 4-mal so viel Speicher.", "Fotos → JPG, Zeichnungen, Schrift und Logos → PNG."] },
    { art: "achtung", titel: "Achtung", punkte: ["Immer »Speichern unter« mit neuem Namen, sonst ist das Original weg.", "Zu niedrige JPG-Qualität macht Klötzchen — die kommen nie wieder weg."] },
  ];
  const ys = [y, y];
  for (const k of karten) {
    const s = ys[0] <= ys[1] ? 0 : 1, x = R + s * (SPALTE + LUECKE);
    ys[s] += box(doc, x, ys[s], SPALTE, k.art, k.titel, k.punkte) + 4;
  }
  y = Math.max(...ys) + 1;

  // Fachbegriffe als Tabelle wie .symtab: zwei Paare je Zeile
  const zeilen = Math.ceil(begriffe.length / 2), ZH = 6.2, BEGRIFF = 26, tb = B - 2 * R, hb = tb / 2;
  if (y + 8 + zeilen * ZH > H - 14) {
    fuss(doc, B, H, "TT – Teaching Tools · Digitale Bilder · Merkblatt", `Seite ${seite}`);
    doc.addPage(); seite++; neueSeite(); y = 14;
  }
  doc.setFillColor(255, 255, 255).setDrawColor(...RAHMEN).setLineWidth(0.25).roundedRect(R, y, tb, 7 + zeilen * ZH, 3, 3, "FD");
  doc.setFillColor(...KOPFZEILE).roundedRect(R, y, tb, 7, 3, 3, "F").rect(R, y + 3.5, tb, 3.5, "F");
  doc.setFont("helvetica", "bold").setFontSize(6.8).setTextColor(...MUT);
  for (const dx of [0, hb]) doc.text("FACHBEGRIFF", R + dx + 3, y + 4.6, { charSpace: 0.3 }).text("BEDEUTUNG", R + dx + 3 + BEGRIFF, y + 4.6, { charSpace: 0.3 });
  begriffe.forEach(([b, e], i) => {
    const dx = i >= zeilen ? hb : 0, yy = y + 7 + (i % zeilen) * ZH;
    if (i % zeilen) doc.setDrawColor(...ZEILENLINIE).setLineWidth(0.2).line(R + dx + 2, yy, R + dx + hb - 2, yy);
    doc.setFont("helvetica", "bold").setFontSize(9).setTextColor(...ACC).text(pdf(b), R + dx + 3, yy + 4.2);
    doc.setFont("helvetica", "normal").setFontSize(8.6).setTextColor(...TXT).text(pdf(e), R + dx + 3 + BEGRIFF, yy + 4.2, { maxWidth: hb - BEGRIFF - 5 });
  });

  fuss(doc, B, H, "TT – Teaching Tools · Digitale Bilder · Merkblatt", `Seite ${seite}`);
  doc.save("Merkblatt_Digitale_Bilder.pdf");
}
