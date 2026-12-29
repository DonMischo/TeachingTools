/**
 * Sternmodell für »Sternenleben«: Aus der Masse folgen Leuchtkraft, Radius, Temperatur, Lebensdauer und Ende.
 *
 *   Anfang der Hauptreihe   Leuchtkraft und Radius nach Tout, Pols, Eggleton & Han 1996, Gl. 1 und 2 (Z = 0,02)
 *   Dauer der Hauptreihe    Hurley, Pols & Tout 2000, Gl. 4 bis 7, an der Sonne geeicht (10,0 Milliarden Jahre)
 *   Zukunft der Sonne       Schröder & Smith 2008, Tabelle 1
 *   Heliumbrennen ab 3 M☉   Dauer nach Ekström u. a. 2012, Tabelle 2 (ohne Rotation)
 *   Riesen anderer Massen   gerundete Stützstellen dazwischen (KNOTEN), an gemessenen Sternen geprüft (sterne.modell.test.ts)
 *
 * Einheiten: Masse, Radius, Leuchtkraft in Sonnen, Zeit in Millionen Jahren. Die Temperatur folgt immer aus L und R,
 * deshalb passen Farbe, Größe und Helligkeit stets zusammen. Einzelsterne ohne Begleiter, Massenverlust nur grob.
 */
export const T_SONNE = 5772, R_SONNE_KM = 695700, ERDBAHN = 215.03;
export const temperatur = (L: number, R: number) => T_SONNE * (L / (R * R)) ** .25;
export const leuchtkraft = (R: number, T: number) => R * R * (T / T_SONNE) ** 4;

export const L0 = (m: number) => (.3970417 * m ** 5.5 + 8.527626 * m ** 11) / (.00025546 + m ** 3 + 5.432889 * m ** 5 + 5.563579 * m ** 7 + .7886606 * m ** 8 + .00586685 * m ** 9.5);
export const R0 = (m: number) => (1.715359 * m ** 2.5 + 6.597788 * m ** 6.5 + 10.08855 * m ** 11 + 1.012495 * m ** 19 + .07490166 * m ** 19.5) / (.01077422 + 3.082234 * m ** 2 + 17.84778 * m ** 8.5 + m ** 18.5 + .00022582 * m ** 19.5);
const hpt = (m: number) => { const t = (1593.89 + 2706.708 * m ** 4 + 146.6143 * m ** 5.5 + m ** 7) / (.0414196 * m ** 2 + .3426349 * m ** 7), mu = Math.max(.5, 1 - .01 * Math.max(19.49814 / m ** 4.90383, .05212154 + 1.312179 / m ** .8073972)); return Math.max(mu, .95) * t; };
/** Dauer des Wasserstoffbrennens im Kern */
export const hauptreihe = (m: number) => hpt(m) * 10000 / hpt(1);

type Reihe = readonly (readonly [number, number])[];
/** Zwischen Stützstellen gerade verbinden, beide Achsen logarithmisch */
export function zwischen(r: Reihe, m: number): number {
  if (m <= r[0][0]) return r[0][1]; for (let i = 1; i < r.length; i++) if (m <= r[i][0]) { const [a, x] = r[i - 1], [b, y] = r[i], t = Math.log(m / a) / Math.log(b / a); return x * (y / x) ** t; } return r[r.length - 1][1];
}
const KNOTEN = {
  /** Wie viel heller und größer am Ende der Hauptreihe */
  endeL: [[.5, 2.6], [1, 2.636], [2, 2], [5, 1.9], [15, 2.2], [25, 2.1], [60, 1.6]], endeR: [[.5, 1.4], [1, 1.543], [2, 2], [5, 2.2], [15, 2.5], [25, 2.7], [60, 4]],
  riesenDauer: [[.25, 5e4], [.8, 3500], [1, 2170], [1.5, 300], [2, 60], [3, 10], [5, 1.5], [8, .4]], riesenL: [[.25, 60], [.5, 900], [.8, 2400], [1, 2730], [1.8, 2300], [2.4, 300], [3, 300], [5, 1100], [8, 5000]], riesenR: [[.25, 14], [.5, 110], [.8, 215], [1, 256], [1.8, 145], [2.4, 32], [3, 35], [5, 75], [8, 170]],
  heliumDauer: [[.5, 120], [2, 125], [3, 117.109], [5, 19.38], [7, 6.919], [9, 3.492], [12, 2.124], [15, 1.315], [20, .874], [25, .692], [32, .543], [40, .478], [60, .397]], heliumL: [[.5, 45], [1, 53.7], [2, 55], [3, 110], [5, 900], [8, 5000]], heliumR: [[.5, 10], [1, 11.2], [2, 9.5], [3, 13], [5, 45], [8, 80]],
  agbDauer: [[.5, 20], [1, 20], [3, 8], [5, 1], [8, .3]], agbL: [[.5, 1500], [1, 4170], [2, 8000], [3, 14000], [5, 25000], [8, 60000]], agbR: [[.5, 100], [1, 179], [2, 330], [3, 450], [5, 620], [8, 900]],
  ueberL: [[8, 45000], [10, 55000], [15, 1e5], [20, 2e5], [25, 3e5], [32, 4.5e5]], ueberR: [[8, 560], [10, 620], [15, 830], [20, 1080], [25, 1300], [32, 1500]],
} as const satisfies Record<string, Reihe>;

export type EndeId = "weiss" | "neutron" | "unsicher" | "loch";
/** Was übrig bleibt. Die Grenzen sind in der Forschung nicht scharf. */
export const ende = (m: number): EndeId => m < 8 ? "weiss" : m < 20 ? "neutron" : m < 25 ? "unsicher" : "loch";
export function rest(m: number): { masse: number; /** in Kilometern */ radius: number } {
  const e = ende(m); if (e === "weiss") { const w = m < .5 ? m * .9 : Math.min(1.3, .46 + .085 * m), k = 1.44 / w; return { masse: w, radius: .0114 * Math.sqrt(k ** (2 / 3) - k ** (-2 / 3)) * R_SONNE_KM }; }
  if (e === "loch") { const s = zwischen([[25, 8], [40, 12], [60, 14]], m); return { masse: s, radius: 2.953 * s }; } return { masse: 1.4, radius: 12 };
}

export type PhaseId = "wolke" | "haupt" | "riese" | "helium" | "agb" | "nebel" | "weiss" | "ueber" | "wolf" | "kollaps" | "supernova" | "neutron" | "loch";
export interface Phase { id: PhaseId; /** Dauer in Millionen Jahren */ dauer: number; /** Beginn seit der Geburt */ von: number; L: [number, number]; R: [number, number] }
/** Ablauf eines ganzen Lebens. Zündung ist Zeitpunkt 0, die Wolke davor hat eine negative Zeit. */
export function leben(m: number): Phase[] {
  const l: Phase[] = []; let t = 0; const k = KNOTEN, z = (r: Reihe) => zwischen(r, m), dazu = (id: PhaseId, dauer: number, L: [number, number], R: [number, number]) => { l.push({ id, dauer, von: t, L, R }); t += dauer; };
  const wolke = Math.min(600, 45 * m ** -2.3), l0 = L0(m), r0 = R0(m), l1 = l0 * z(k.endeL), r1 = r0 * z(k.endeR); t = -wolke; dazu("wolke", wolke, [l0 * 3, l0], [r0 * 5, r0]); t = 0; dazu("haupt", hauptreihe(m), [l0, l1], [r0, r1]);
  const w = rest(m), wr = w.radius / R_SONNE_KM, klein = (id: PhaseId, T: number): void => { dazu(id, Infinity, [leuchtkraft(wr, T), leuchtkraft(wr, T * .15)], [wr, wr]); };
  if (m < .25) { dazu("weiss", Infinity, [leuchtkraft(wr, 9000), 1e-6], [wr, wr]); return l; }
  if (m < 8) {
    dazu("riese", z(k.riesenDauer), [l1, z(k.riesenL)], [r1, z(k.riesenR)]); if (m < .5) { klein("weiss", 25000); return l; }
    dazu("helium", z(k.heliumDauer), [z(k.heliumL), z(k.heliumL) * 1.5], [z(k.heliumR), z(k.heliumR) * 1.4]); dazu("agb", z(k.agbDauer), [z(k.heliumL) * 1.5, z(k.agbL)], [z(k.heliumR) * 1.4, z(k.agbR)]);
    dazu("nebel", .02, [z(k.agbL), leuchtkraft(wr, 1e5)], [z(k.agbR) * .2, wr]); klein("weiss", 60000); return l;
  }
  if (m <= 32) { dazu("ueber", z(k.heliumDauer), [l1 * 1.15, z(k.ueberL)], [z(k.ueberR) * .75, z(k.ueberR)]); } else { const x = z(k.heliumDauer); dazu("ueber", x * .25, [l1, l1 * 1.1], [r1 * 2, 110]); dazu("wolf", x * .75, [l1 * .95, l1 * .75], [9, 4]); }
  const e = ende(m), v = l[l.length - 1]; if (e === "loch") dazu("kollaps", 1e-6, [v.L[1], v.L[1] * 1e-4], [v.R[1], wr]); else dazu("supernova", 1e-3, [v.L[1], 3e9], [v.R[1], 20000]);
  if (e === "loch") dazu("loch", Infinity, [0, 0], [wr, wr]); else dazu("neutron", Infinity, [leuchtkraft(wr, 1e6), leuchtkraft(wr, 1e5)], [wr, wr]); return l;
}

export interface Zustand { phase: Phase; /** 0..1 innerhalb der Phase */ anteil: number; L: number; R: number; T: number }
/** Verlauf in der Phase: Sterne wachsen am Schluss schneller. Hauptreihe so gebogen, dass die Sonne mit 4,58 Milliarden Jahren L = R = 1 hat. */
const biegung = (p: PhaseId): [number, number] => p === "haupt" ? [1.277, 1.677] : p === "riese" ? [5, 5] : p === "agb" ? [2.5, 2.5] : [1, 1];
export function inPhase(phase: Phase, anteil: number): Zustand {
  const [a, b] = biegung(phase.id), mix = (x: [number, number], p: number) => x[0] <= 0 ? 0 : x[0] * (x[1] / x[0]) ** (anteil ** p), L = mix(phase.L, a), R = mix(phase.R, b); return { phase, anteil, L, R, T: L ? temperatur(L, R) : 0 };
}
export function zustand(m: number, alter: number, l = leben(m)): Zustand {
  let p = l[0]; for (const x of l) if (alter >= x.von) p = x; const seit = alter - p.von;
  return inPhase(p, p.dauer === Infinity ? 1 - 1 / (1 + seit / 3000) : Math.max(0, Math.min(1, seit / p.dauer)));
}
/** Zeit bis zum Ende des Leuchtens als Stern */
export const lebensdauer = (m: number) => { const l = leben(m), i = l.findIndex(p => p.id === "nebel" || p.id === "weiss" || p.id === "supernova" || p.id === "kollaps"); return l[i].von; };

// ---------- Farbe ----------
const gauss = (x: number, m: number, a: number, b: number) => Math.exp(-.5 * ((x - m) / (x < m ? a : b)) ** 2);
/** Planck-Strahlung bei Wellenlänge nm, ohne Vorfaktor */
export const planck = (nm: number, T: number) => (500 / nm) ** 5 / (Math.exp(1.438777e7 / (nm * T)) - 1);
/** Farbeindruck eines glühenden Körpers als lineares sRGB, hellster Kanal 1 (CIE 1931 nach Wyman, Sloan & Shirley 2013) */
export function farbe(T: number): [number, number, number] {
  let X = 0, Y = 0, Z = 0; for (let w = 385; w <= 745; w += 10) { const s = planck(w, Math.max(900, T)); X += s * (1.056 * gauss(w, 599.8, 37.9, 31) + .362 * gauss(w, 442, 16, 26.7) - .065 * gauss(w, 501.1, 20.4, 26.2)); Y += s * (.821 * gauss(w, 568.8, 46.9, 40.5) + .286 * gauss(w, 530.9, 16.3, 31.1)); Z += s * (1.217 * gauss(w, 437, 11.8, 36) + .681 * gauss(w, 459, 26, 13.8)); }
  const c = [3.2406 * X - 1.5372 * Y - .4986 * Z, -.9689 * X + 1.8758 * Y + .0415 * Z, .0557 * X - .204 * Y + 1.057 * Z].map(v => Math.max(0, v)), h = Math.max(...c); return [c[0] / h, c[1] / h, c[2] / h];
}
export const css = (T: number) => `rgb(${farbe(T).map(v => Math.round(255 * (v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055))).join(" ")})`;
/** Wellenlänge der stärksten Strahlung in Nanometern (Wien) */
export const spitze = (T: number) => 2.897772e6 / T;
export const farbwort = (T: number) => T < 3700 ? "rötlich" : T < 5200 ? "orange" : T < 6000 ? "gelblich weiß" : T < 7500 ? "weiß" : T < 10000 ? "bläulich weiß" : "blau";

// ---------- Schreiben ----------
const de = (n: number, s = 2) => n.toLocaleString("de-DE", { maximumSignificantDigits: s });
export const zeitwort = (mio: number) => mio === Infinity ? "ohne Ende" : mio >= 1e6 ? `${de(mio / 1e6)} Billionen Jahre` : mio >= 1000 ? `${de(mio / 1000)} Milliarden Jahre` : mio >= 1 ? `${de(mio)} Millionen Jahre` : mio >= 1e-3 ? `${de(mio * 1e6)} Jahre` : "Sekunden bis Tage";
export const radiuswort = (R: number) => R * R_SONNE_KM < 1000 ? `${de(R * R_SONNE_KM)} km` : R < .05 ? `${de(R * R_SONNE_KM / 6371)} Erdradien` : `${de(R, 3)} Sonnenradien`;
export const zahl = de;
