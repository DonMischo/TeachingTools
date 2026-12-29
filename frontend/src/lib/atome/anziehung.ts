/**
 * Kräfte zwischen zwei Molekülen, von nah gesehen: Van der Waals, Dipol-Dipol
 * und Wasserstoffbrücken.
 *
 * Jedes Molekül besteht aus Abschnitten (ein Atom oder eine CHₙ-Gruppe) mit
 * einer Elektronenwolke. Gerechnet wird zweierlei:
 *
 *  1. Wie die Moleküle zueinander finden: Lennard-Jones je Paar von
 *     Abschnitten. Die Tiefe wächst mit der Verformbarkeit beider Wolken
 *     (London: ~ α₁·α₂/r⁶), dazu kommen feste Teilladungen, wo es sie gibt.
 *  2. Was die Wolken gerade tun: Jede schwankt zufällig. Das elektrische Feld
 *     einer verschobenen Wolke verschiebt die Wolke gegenüber mit. So gehen die
 *     Schwankungen im Mittel im Gleichtakt, und daraus kommt die Anziehung.
 *
 * Längen in Pikometern. Die Siedepunkte sind Messwerte und kommen NICHT aus
 * dieser Rechnung; sie stehen nur daneben.
 */
import { BREITE, HOEHE, type Szene, type Zufall } from "./teilchen";
import type { Stoff } from "./stoffe";

export type Abschnitt = {
  /** Beschriftung: Element oder Gruppe */
  s: string;
  x: number; y: number;
  /** Van-der-Waals-Radius (pm) */
  r: number;
  /** Polarisierbarkeit (Å³): wie leicht sich die Wolke verschieben lässt */
  alpha: number;
  /** feste Teilladung (in e, gerundet) */
  q: number;
};
export type Kraft = "london" | "dipol" | "bruecke";
export type NahMolekuel = {
  id: string; name: string; formel: string; elektronen: number;
  /** gemessener Siedepunkt bei Normaldruck, °C */
  siede: number;
  kraft: Kraft;
  teile: Abschnitt[];
  bindungen: [number, number][];
};

/** Radius nach Bondi, Polarisierbarkeit gerundet (CRC Handbook). */
const WERTE: Record<string, [r: number, alpha: number]> = {
  He: [140, 0.2], Ne: [154, 0.4], Ar: [188, 1.64], Kr: [202, 2.48], Xe: [216, 4.04],
  F: [147, 0.6], Cl: [175, 2.3], Br: [185, 3.5], I: [198, 5.4],
  "CH₄": [200, 2.6], "CH₃": [200, 2.2], "CH₂": [195, 1.9], CH: [190, 1.6], C: [175, 1.2], O: [152, 0.8], H: [110, 0.3],
};
const teil = (s: string, x = 0, y = 0, q = 0): Abschnitt => ({ s, x, y, r: WERTE[s][0], alpha: WERTE[s][1], q });

function mittig(teile: Abschnitt[]): Abschnitt[] {
  const mx = teile.reduce((a, t) => a + t.x, 0) / teile.length, my = teile.reduce((a, t) => a + t.y, 0) / teile.length;
  return teile.map(t => ({ ...t, x: t.x - mx, y: t.y - my }));
}
const reihe = (n: number): [number, number][] => Array.from({ length: Math.max(0, n - 1) }, (_, i) => [i, i + 1]);

const edelgas = (id: string, name: string, elektronen: number, siede: number): NahMolekuel =>
  ({ id: id.toLowerCase(), name, formel: id, elektronen, siede, kraft: "london", teile: [teil(id)], bindungen: [] });
const halogen = (s: string, name: string, elektronen: number, siede: number, l: number): NahMolekuel =>
  ({ id: `${s.toLowerCase()}2`, name, formel: `${s}₂`, elektronen, siede, kraft: "london", teile: [teil(s, -l / 2), teil(s, l / 2)], bindungen: [[0, 1]] });
const SUB = "₀₁₂₃₄₅₆₇₈₉";
const tief = (n: number) => String(n).replace(/\d/g, z => SUB[Number(z)]);
/** Gestreckte Kette mit C–C 154 pm und C–C–C 112°. */
function alkan(id: string, name: string, n: number, siede: number): NahMolekuel {
  const dx = 154 * Math.sin((56 * Math.PI) / 180), dy = 154 * Math.cos((56 * Math.PI) / 180);
  return {
    id, name, formel: n === 1 ? "CH₄" : `C${tief(n)}H${tief(2 * n + 2)}`, elektronen: 8 * n + 2, siede, kraft: "london",
    teile: n === 1 ? [teil("CH₄")] : mittig(Array.from({ length: n }, (_, i) => teil(i === 0 || i === n - 1 ? "CH₃" : "CH₂", i * dx, (i % 2) * dy))),
    bindungen: reihe(n),
  };
}

export const MOLEKUELE_NAH: NahMolekuel[] = [
  edelgas("He", "Helium", 2, -268.9), edelgas("Ne", "Neon", 10, -246.0), edelgas("Ar", "Argon", 18, -185.8),
  edelgas("Kr", "Krypton", 36, -153.4), edelgas("Xe", "Xenon", 54, -108.1),
  halogen("F", "Fluor", 18, -188.1, 142), halogen("Cl", "Chlor", 34, -34.0, 199), halogen("Br", "Brom", 70, 58.8, 228), halogen("I", "Iod", 106, 184.3, 267),
  alkan("ch4", "Methan", 1, -161.5), alkan("ethan", "Ethan", 2, -88.6), alkan("propan", "Propan", 3, -42.1), alkan("butan", "Butan", 4, -0.5),
  alkan("pentan", "Pentan", 5, 36.1), alkan("hexan", "Hexan", 6, 68.7), alkan("octan", "Octan", 8, 125.6),
  { id: "isopentan", name: "Isopentan (2-Methylbutan)", formel: "C₅H₁₂", elektronen: 42, siede: 27.8, kraft: "london",
    teile: mittig([teil("CH₃", 0, 0), teil("CH", 128, 86), teil("CH₂", 255, 0), teil("CH₃", 383, 86), teil("CH₃", 128, 240)]), bindungen: [[0, 1], [1, 2], [2, 3], [1, 4]] },
  // Vier CH₃ um ein C: im Raum ein Tetraeder, hier von vorn gesehen.
  { id: "neopentan", name: "Neopentan (2,2-Dimethylpropan)", formel: "C₅H₁₂", elektronen: 42, siede: 9.5, kraft: "london",
    teile: [teil("C"), teil("CH₃", -126, 0), teil("CH₃", 126, 0), teil("CH₃", 0, -126), teil("CH₃", 0, 126)], bindungen: [[0, 1], [0, 2], [0, 3], [0, 4]] },
  { id: "ethanal", name: "Ethanal", formel: "CH₃CHO", elektronen: 24, siede: 20.2, kraft: "dipol",
    teile: mittig([teil("CH₃", 0, 0), teil("CH", 125, 84, 0.5), teil("O", 230, 24, -0.5)]), bindungen: [[0, 1], [1, 2]] },
  { id: "ethanol", name: "Ethanol", formel: "C₂H₅OH", elektronen: 26, siede: 78.4, kraft: "bruecke",
    teile: mittig([teil("CH₃", 0, 0), teil("CH₂", 126, 86, 0.25), teil("O", 243, 8, -0.7), teil("H", 330, 48, 0.45)]), bindungen: [[0, 1], [1, 2], [2, 3]] },
];
export const nah = (id: string): NahMolekuel => {
  const m = MOLEKUELE_NAH.find(x => x.id === id);
  if (!m) throw new Error(`Unbekanntes Molekül ${id}`);
  return m;
};

export type Reihe = { id: string; titel: string; ids: string[]; frage: string; antwort: string };
export const REIHEN: Reihe[] = [
  { id: "alkane", titel: "⛓️ Ketten", ids: ["ch4", "ethan", "propan", "butan", "pentan", "hexan", "octan"],
    frage: "Alle diese Stoffe bestehen nur aus C und H und sind unpolar. Trotzdem ist Methan ein Gas und Octan flüssig. Warum?",
    antwort: "Lange Ketten liegen auf ihrer ganzen Länge aneinander. Jeder Abschnitt zieht ein bisschen, zusammen hält das fest." },
  { id: "form", titel: "🎾 Gleiche Formel", ids: ["neopentan", "isopentan", "pentan"],
    frage: "Dreimal C₅H₁₂, gleich viele Elektronen, gleiche Masse. Nur die Form ist anders. Welche Form hält besser zusammen?",
    antwort: "Die gestreckte Kette hat die größte Berührungsfläche. Das kugelige Neopentan berührt seinen Nachbarn nur an wenigen Stellen." },
  { id: "halogene", titel: "🟣 Halogene", ids: ["f2", "cl2", "br2", "i2"],
    frage: "Vier Moleküle mit derselben Form: zwei Kugeln. Fluor und Chlor sind Gase, Brom ist flüssig, Iod fest. Was ändert sich?",
    antwort: "Je größer das Atom, desto weiter außen sitzen seine Elektronen und desto leichter lässt sich die Wolke verschieben." },
  { id: "edelgase", titel: "🎈 Edelgase", ids: ["he", "ne", "ar", "kr", "xe"],
    frage: "Einzelne Atome, volle Schale, keine Bindung. Und doch werden auch Edelgase flüssig, wenn es kalt genug ist. Was hält sie zusammen?",
    antwort: "Auch ihre Wolken schwanken. Beim Helium mit nur zwei Elektronen kaum, beim Xenon mit 54 viel stärker." },
];
/** Drei Moleküle mit fast gleich vielen Elektronen, aber je einer Kraft mehr. */
export const DREI_KRAEFTE = ["propan", "ethanal", "ethanol"] as const;

export type NahLage = { x: number; y: number; phi: number };
export type NahPaar = {
  art: NahMolekuel;
  lage: [NahLage, NahLage];
  /** Verschiebung der Wolken je Molekül und Abschnitt (Dipol, Einheit 1 = kräftig) */
  p: [number, number][][];
  /** Wird gerade gezogen (0 oder 1), sonst null */
  gehalten: 0 | 1 | null;
};

/** Eine Lage, aus der die Moleküle von selbst zusammenfinden. */
export function neuesPaar(id: string, weit = 1): NahPaar {
  const art = nah(id), h = Math.max(...art.teile.map(t => t.y + t.r)) - Math.min(...art.teile.map(t => t.y - t.r));
  const d = (h / 2 + 30) * weit;
  let lage: [NahLage, NahLage] = [{ x: 0, y: -d, phi: 0 }, { x: 0, y: d, phi: 0 }];
  if (id === "neopentan") lage = [{ x: -d, y: 0, phi: 0 }, { x: d, y: 0, phi: 0 }];
  // C=O liegt gegenläufig neben C=O
  if (id === "ethanal") lage = [{ x: -59, y: -d, phi: 0 }, { x: 59, y: d, phi: Math.PI }];
  if (id === "ethanol") {
    // Eine gestreckte Brücke: O–H zeigt auf die Seite des anderen O, an der die freien Paare sitzen.
    const h1 = art.teile[3], o1 = art.teile[2], l = Math.hypot(h1.x - o1.x, h1.y - o1.y), ux = (h1.x - o1.x) / l, uy = (h1.y - o1.y) / l, phi = -1.05;
    const ab = 200 + 500 * (weit - 1), a = { x: -240, y: -110, phi: 0 };
    lage = [a, { x: a.x + h1.x + ux * ab - (o1.x * Math.cos(phi) - o1.y * Math.sin(phi)), y: a.y + h1.y + uy * ab - (o1.x * Math.sin(phi) + o1.y * Math.cos(phi)), phi }];
  }
  return { art, lage, p: [0, 1].map(() => art.teile.map((): [number, number] => [0, 0])), gehalten: null };
}

export type Ort = { x: number; y: number };
export const orte = (m: NahMolekuel, l: NahLage): Ort[] => {
  const c = Math.cos(l.phi), s = Math.sin(l.phi);
  return m.teile.map(t => ({ x: l.x + t.x * c - t.y * s, y: l.y + t.x * s + t.y * c }));
};

/** Tiefe der Anziehung zweier Abschnitte im Kontakt; Methan gegen Methan ist 1. */
const tiefe = (a: Abschnitt, b: Abschnitt) => (a.alpha * b.alpha / (2.6 * 2.6)) * (400 / (a.r + b.r)) ** 6;
/** Stärke der festen Teilladungen im selben Maß, so gewählt, dass Propan < Ethanal < Ethanol gilt wie beim Sieden. */
const LADUNG = 24000;

/** Anziehungsenergie (negativ = zieht) und Kräfte; Einheit: Methan-Kontakt. */
function wechselwirkung(P: NahPaar) {
  const A = orte(P.art, P.lage[0]), B = orte(P.art, P.lage[1]), t = P.art.teile;
  let london = 0, polar = 0, kontakte = 0, fx = 0, fy = 0, ma = 0, mb = 0;
  for (let i = 0; i < A.length; i++) for (let j = 0; j < B.length; j++) {
    const dx = B[j].x - A[i].x, dy = B[j].y - A[i].y, r = Math.max(120, Math.hypot(dx, dy));
    const bruecke = (t[i].s === "H" && t[j].s === "O") || (t[i].s === "O" && t[j].s === "H");
    // Bei der Wasserstoffbrücke rückt das H bis auf rund 190 pm ans O heran.
    const rm = bruecke ? 190 : t[i].r + t[j].r, e = tiefe(t[i], t[j]) * (bruecke ? 0.02 : 1);
    const k = (rm / r) ** 6;
    london += e * (k * k - 2 * k);
    if (r < 1.25 * rm && !bruecke) kontakte++;
    let f = (12 * e * (k - k * k)) / r; // > 0 zieht zusammen
    const q = t[i].q * t[j].q;
    if (q) { polar += (LADUNG * q) / r; f -= (LADUNG * q) / (r * r); }
    const x = (dx / r) * f, y = (dy / r) * f;
    fx += x; fy += y;
    ma += (A[i].x - P.lage[0].x) * y - (A[i].y - P.lage[0].y) * x;
    mb -= (B[j].x - P.lage[1].x) * y - (B[j].y - P.lage[1].y) * x;
  }
  return { london, polar, kontakte, fx, fy, ma, mb };
}

/** Wie stark sich die zwei gerade anziehen (Methan-Paar im Kontakt = 1) und an wie vielen Stellen sie sich berühren. */
export function anziehung(P: NahPaar): { gesamt: number; london: number; polar: number; kontakte: number } {
  const w = wechselwirkung(P);
  return { gesamt: Math.max(0, -(w.london + w.polar)), london: Math.max(0, -w.london), polar: Math.max(0, -w.polar), kontakte: w.kontakte };
}

const gauss = (z: Zufall) => (z() + z() + z() - 1.5) * 2;

/**
 * Das Feld, das die Wolken des einen Moleküls am Ort eines Abschnitts des
 * anderen machen (Dipolfeld, im Kontakt auf rund 1 geeicht).
 */
function feld(x: number, y: number, von: Ort[], p: [number, number][], rm: number): [number, number] {
  let ex = 0, ey = 0;
  von.forEach((o, i) => {
    const dx = x - o.x, dy = y - o.y, r = Math.max(rm * 0.6, Math.hypot(dx, dy)), ux = dx / r, uy = dy / r;
    const s = (rm / r) ** 3 * 0.5, pr = p[i][0] * ux + p[i][1] * uy;
    ex += s * (3 * pr * ux - p[i][0]); ey += s * (3 * pr * uy - p[i][1]);
  });
  return [ex, ey];
}

/** Gleichtakt der Wolken: > 0 heißt, δ+ und δ− liegen einander gerade gegenüber. */
export function gleichtakt(P: NahPaar): number {
  const A = orte(P.art, P.lage[0]), B = orte(P.art, P.lage[1]), rm = 2 * P.art.teile[0].r;
  return B.reduce((s, o, j) => { const [ex, ey] = feld(o.x, o.y, A, P.p[0], rm); return s + ex * P.p[1][j][0] + ey * P.p[1][j][1]; }, 0);
}

/** Wie weit die Wolke eines Abschnitts schwankt: Xenon und Iod deutlich, Helium kaum. */
const weite = (a: Abschnitt) => Math.min(1, 0.22 + 0.36 * Math.sqrt(a.alpha));

/** Ein Zeitschritt (s). `bewegt` = false: nur die Wolken schwanken. */
export function schrittNah(P: NahPaar, dt: number, z: Zufall = Math.random, bewegt = true): void {
  if (bewegt) {
    const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n;
    const laenge = Math.max(200, ...P.art.teile.map(t => Math.hypot(t.x, t.y) + t.r));
    for (let k = 0; k < n; k++) {
      const w = wechselwirkung(P);
      // Zäh gebremst: die Geschwindigkeit folgt der Kraft, höchstens 500 pm/s.
      const v = Math.hypot(w.fx, w.fy) * 9000, m = v > 500 ? 500 / v : 1;
      P.lage.forEach((l, i) => {
        if (P.gehalten === i) return;
        const s = i === 0 ? 1 : -1;
        l.x += s * w.fx * 9000 * m * h; l.y += s * w.fy * 9000 * m * h;
        l.phi += Math.max(-1.5, Math.min(1.5, ((i === 0 ? w.ma : w.mb) * 9000) / (laenge * laenge) * 2)) * h;
      });
    }
  }
  // Die Wolken: Rückstellung, Zufall und das Feld von gegenüber.
  const A = orte(P.art, P.lage[0]), B = orte(P.art, P.lage[1]), rm = 2 * P.art.teile[0].r, rate = 2.2;
  const neu = ([[A, B, 1], [B, A, 0]] as const).map(([ich, du, d], m) => ich.map((o, i): [number, number] => {
    const t = P.art.teile[i], [ex, ey] = feld(o.x, o.y, du, P.p[d], rm), g = weite(t), stoss = 1.1 * g * Math.sqrt(2 * rate * dt);
    const q = P.p[m][i].map((x, a) => x + rate * (1.1 * g * (a ? ey : ex) - x) * dt + stoss * gauss(z));
    const l = Math.hypot(q[0], q[1]), k = l > 1.4 * g ? (1.4 * g) / l : 1;
    return [q[0] * k, q[1] * k];
  }));
  // Entlang einer Kette schwanken Nachbarn gemeinsam: so entsteht ein Dipol je Stück, nicht je Atom.
  P.p = neu.map(p => p.map((q, i) => {
    const an = P.art.bindungen.filter(b => b.includes(i)).map(b => p[b[0] === i ? b[1] : b[0]]);
    if (!an.length) return q;
    const k = Math.min(0.5, 1.5 * dt);
    return [0, 1].map(a => q[a] + k * (an.reduce((s, x) => s + x[a], 0) / an.length - q[a])) as [number, number];
  }));
}

/** Lässt zwei Moleküle zur Ruhe kommen und misst dort (für Anzeige und Tests). */
export function ruhelage(id: string): { gesamt: number; london: number; polar: number; kontakte: number } {
  const P = neuesPaar(id);
  for (let i = 0; i < 400; i++) schrittNah(P, 0.02, () => 0.5);
  return anziehung(P);
}

// ── Und im Gefäß ────────────────────────────────────────────────────────────

/** Was die Teilchen eines Stoffs zusammenhält. */
export type Zusammenhalt = Kraft | "metall" | "ionen" | "netz";
const BRUECKEN = new Set(["h2o", "nh3", "ethanol", "methanol", "glycerin", "butanol", "essigsaeure", "zucker"]);
const DIPOLE = new Set(["hcl", "aceton", "ether"]);
export function zusammenhalt(s: Stoff): Zusammenhalt {
  if (s.art === "metall") return "metall";
  if (s.art === "ionisch") return "ionen";
  if (s.id === "sio2" || s.id === "c") return "netz";
  return BRUECKEN.has(s.id) ? "bruecke" : DIPOLE.has(s.id) ? "dipol" : "london";
}

/** Paare desselben Stoffs, die sich gerade berühren (für die Linien im Gefäß). Gas hat fast keine. */
export function beruehrungen(sz: Szene): [number, number][] {
  const zelle = Math.max(...sz.stoffe.map(s => s.r)) * 2.4, nx = Math.ceil(BREITE / zelle) + 1, ny = Math.ceil(HOEHE / zelle) + 1;
  const raster = new Map<number, number[]>();
  const k = (x: number, y: number) => Math.max(0, Math.min(ny - 1, Math.floor(y / zelle))) * nx + Math.max(0, Math.min(nx - 1, Math.floor(x / zelle)));
  sz.t.forEach((p, i) => { const c = k(p.x, p.y); const l = raster.get(c); if (l) l.push(i); else raster.set(c, [i]); });
  const aus: [number, number][] = [];
  sz.t.forEach((p, i) => {
    if (p.bewegung === "gas") return;
    const c = k(p.x, p.y);
    for (const o of [0, 1, nx - 1, nx, nx + 1]) for (const j of raster.get(c + o) ?? []) {
      const q = sz.t[j];
      if ((o === 0 && j <= i) || q.s !== p.s || q.bewegung === "gas") continue;
      if (Math.hypot(q.x - p.x, q.y - p.y) < sz.stoffe[p.s].r * 2.3) aus.push([i, j]);
    }
  });
  return aus;
}
