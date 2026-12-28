/**
 * Strahlung und Luft: Was geht durch, was wird gestreut, zurückgeworfen, aufgenommen?
 * Die Zahlen sind gerundete optische Dicken der ganzen Luftsäule (senkrecht nach oben): exp(−τ) kommt durch.
 */
export type StrahlId = "uvc" | "uvb" | "blau" | "rot" | "ir6" | "ir10" | "ir15";
export type Strahl = { id: StrahlId; name: string; kurz: string; welle: string; farbe: string; von: "sonne" | "boden"; satz: string };
export const STRAHLEN: Strahl[] = [
  { id: "uvc", name: "UV-C", kurz: "UV-C", welle: "0,25 µm", farbe: "#a855f7", von: "sonne", satz: "sehr energiereich, zerstört Zellen" },
  { id: "uvb", name: "UV-B", kurz: "UV-B", welle: "0,30 µm", farbe: "#8b5cf6", von: "sonne", satz: "macht Sonnenbrand" },
  { id: "blau", name: "Blaues Licht", kurz: "blau", welle: "0,45 µm", farbe: "#3b82f6", von: "sonne", satz: "sichtbar" },
  { id: "rot", name: "Rotes Licht", kurz: "rot", welle: "0,65 µm", farbe: "#ef4444", von: "sonne", satz: "sichtbar" },
  { id: "ir6", name: "Wärmestrahlung, 6 µm", kurz: "6 µm", welle: "6,3 µm", farbe: "#f59e0b", von: "boden", satz: "vom warmen Boden" },
  { id: "ir10", name: "Wärmestrahlung, 10 µm", kurz: "10 µm", welle: "10–11 µm", farbe: "#f97316", von: "boden", satz: "hier strahlt der Boden am stärksten" },
  { id: "ir15", name: "Wärmestrahlung, 15 µm", kurz: "15 µm", welle: "15 µm", farbe: "#c2410c", von: "boden", satz: "vom warmen Boden" },
];
export type StoffId = "n2" | "h2o" | "co2" | "ch4" | "o3" | "wolke" | "staub";
export type Stoff = {
  id: StoffId; name: string; formel: string; icon: string; menge: string;
  /** aufgenommen */ nimmt: Partial<Record<StrahlId, number>>;
  /** gestreut oder zurückgeworfen */ streut: Partial<Record<StrahlId, number>>;
  satz: string;
};
export const STOFFE: Stoff[] = [
  { id: "n2", name: "Stickstoff und Sauerstoff", formel: "N₂, O₂", icon: "🌬️", menge: "99 % der trockenen Luft", nimmt: { uvc: 0.4 }, streut: { uvc: 2.5, uvb: 1.2, blau: 0.22, rot: 0.05 },
    satz: "Fast die ganze Luft, und doch kein Treibhausgas: Moleküle aus zwei gleichen Atomen nehmen keine Wärmestrahlung auf. Sie streuen blaues Licht stärker als rotes, darum ist der Himmel blau." },
  { id: "h2o", name: "Wasserdampf", formel: "H₂O", icon: "💧", menge: "0 bis 4 %", nimmt: { ir6: 60, ir10: 0.35, ir15: 1.2 }, streut: {},
    satz: "Das stärkste natürliche Treibhausgas: etwa die Hälfte des Treibhauseffekts. Wie viel in der Luft ist, bestimmt die Temperatur." },
  { id: "co2", name: "Kohlenstoffdioxid", formel: "CO₂", icon: "🏭", menge: "0,043 %", nimmt: { ir15: 60 }, streut: {},
    satz: "Wenig, aber wirksam: Um 15 µm lässt es fast nichts durch. Es macht etwa ein Fünftel des natürlichen Treibhauseffekts aus." },
  { id: "ch4", name: "Methan", formel: "CH₄", icon: "🐄", menge: "0,0002 %", nimmt: { ir6: 0.8 }, streut: {},
    satz: "Aus Sümpfen, Reisfeldern, Rindermägen und Gaslecks. Je Molekül viel wirksamer als CO₂, aber nach rund zwölf Jahren wieder abgebaut." },
  { id: "o3", name: "Ozon", formel: "O₃", icon: "🛡️", menge: "0,000 03 %", nimmt: { uvc: 90, uvb: 3, ir10: 0.15 }, streut: {},
    satz: "In 15 bis 35 km Höhe fängt es fast das ganze gefährliche UV-Licht ab. Ein Schutzschild, der mit dem Treibhauseffekt kaum zu tun hat." },
  { id: "wolke", name: "Wolken", formel: "Tröpfchen", icon: "☁️", menge: "zwei Drittel des Himmels", nimmt: { ir6: 30, ir10: 30, ir15: 30, blau: 0.05, rot: 0.08 }, streut: { uvc: 1.4, uvb: 1.4, blau: 1.4, rot: 1.4 },
    satz: "Sie tun beides: Licht zurückwerfen und Wärmestrahlung aufnehmen. Am Tag kühlen sie, in der Nacht halten sie warm." },
  { id: "staub", name: "Staub und Dunst", formel: "Schwebstoffe", icon: "🌋", menge: "schwankt stark", nimmt: { blau: 0.06, rot: 0.04, ir10: 0.05 }, streut: { uvc: 0.4, uvb: 0.4, blau: 0.35, rot: 0.25 },
    satz: "Nach großen Vulkanausbrüchen streut feiner Dunst das Sonnenlicht. 1992, nach dem Ausbruch des Pinatubo, war es weltweit fast ein halbes Grad kühler." },
];
export type Schicksal = { durch: number; gestreut: number; aufgenommen: number; /** Anteil je Stoff an der Aufnahme */ wer: Partial<Record<StoffId, number>> };
/** Anteile (0…1), zusammen 1 */
export function schicksal(strahl: StrahlId, an: readonly StoffId[]): Schicksal {
  const da = STOFFE.filter(s => an.includes(s.id));
  const nimmt = da.reduce((s, x) => s + (x.nimmt[strahl] ?? 0), 0), streut = da.reduce((s, x) => s + (x.streut[strahl] ?? 0), 0);
  const tau = nimmt + streut, durch = Math.exp(-tau), rest = 1 - durch;
  const wer: Schicksal["wer"] = {};
  if (nimmt > 0) for (const x of da) if (x.nimmt[strahl]) wer[x.id] = (x.nimmt[strahl]! / nimmt);
  return { durch, gestreut: tau ? (rest * streut) / tau : 0, aufgenommen: tau ? (rest * nimmt) / tau : 0, wer };
}
/** Ein einzelnes Teilchen Licht: `z` aus [0, 1) entscheidet, was ihm passiert. */
export function ausgang(strahl: StrahlId, an: readonly StoffId[], z: number): "durch" | "gestreut" | "aufgenommen" {
  const s = schicksal(strahl, an);
  return z < s.durch ? "durch" : z < s.durch + s.gestreut ? "gestreut" : "aufgenommen";
}
