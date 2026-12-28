/** Die Luftsäule als Modell ohne Zeichnung: Lichtteilchen, Moleküle, Zähler. Orte in Anteilen der Bühne (0 … 1). */
import { ausgang, schicksal, STOFFE, STRAHLEN, type StoffId, type StrahlId } from "@/lib/klima/strahlen";

export const BODEN = 0.84, SATELLIT = 0.08, WOLKE_Y = 0.52, DUNST_Y = 0.7, OZON_Y = 0.25;
export const TEMPO = 0.42;
export type Art = "durch" | "gestreut" | "aufgenommen";
export type Zaehl = Record<Art, number>;
export type Molekuel = { stoff: StoffId; art: "n2" | "o2" | "h2o" | "co2" | "ch4" | "o3"; x: number; y: number; nr: number; erregt: number; /** Wartezeiten bis zum Wiederabstrahlen, eine je aufgenommenem Teilchen */ abstrahlen: number[]; welle: StrahlId };
export type Photon = {
  strahl: StrahlId; x: number; y: number; x0: number; y0: number; vx: number; vy: number;
  warten: number; ziel: Art; wer: StoffId | null; bei: number; mx: number; mol: number;
  /** vom Molekül neu ausgesandt: zählt nicht und geht ungestört weiter */ neu: boolean;
  erledigt: boolean; weg: boolean;
};
export type Welt = {
  t: number; an: StoffId[]; molekuele: Molekuel[]; photonen: Photon[];
  zaehler: Partial<Record<StrahlId, Zaehl>>;
  /** Nachleuchten in Sekunden */ detektor: { boden: number; satellit: number; wolke: number; dunst: number };
  waerme: number;
};

const ANZAHL: Partial<Record<StoffId, number>> = { n2: 10, h2o: 6, co2: 6, ch4: 4, o3: 6 };
const bruch = (x: number) => x - Math.floor(x);

/** Feste, gleichmäßig verstreute Plätze: kein Zufall nötig */
export function molekuele(an: readonly StoffId[]): Molekuel[] {
  const aus: Molekuel[] = [];
  STOFFE.forEach((s, k) => {
    for (let i = 0; i < (an.includes(s.id) ? ANZAHL[s.id] ?? 0 : 0); i++) {
      const n = i + 1 + k * 17;
      const x = 0.08 + 0.8 * bruch(n * 0.618034);
      const y = s.id === "o3" ? OZON_Y - 0.045 + 0.09 * bruch(n * 0.381966) : 0.34 + 0.42 * bruch(n * 0.754877 + k * 0.13);
      const art = s.id === "n2" ? (i % 4 === 3 ? "o2" : "n2") : (s.id as Molekuel["art"]);
      aus.push({ stoff: s.id, art, x, y, nr: n, erregt: 0, abstrahlen: [], welle: "ir10" });
    }
  });
  return aus;
}

export const neueWelt = (an: readonly StoffId[]): Welt => ({
  t: 0, an: [...an], molekuele: molekuele(an), photonen: [], zaehler: {},
  detektor: { boden: 0, satellit: 0, wolke: 0, dunst: 0 }, waerme: 0.25,
});

/** Stoff nach Gewicht auslosen */
function lose(gewichte: [StoffId, number][], z: number): StoffId | null {
  let rest = z * gewichte.reduce((s, g) => s + g[1], 0);
  for (const [id, g] of gewichte) { rest -= g; if (rest < 0) return id; }
  return gewichte.at(-1)?.[0] ?? null;
}

/** Schickt `zahl` Teilchen los. Was jedem passiert, steht beim Absenden fest (nur aus Ereignishandlern rufen). */
export function sende(w: Welt, strahl: StrahlId, zahl: number, abstand = 0.14) {
  const vonOben = STRAHLEN.find(s => s.id === strahl)!.von === "sonne";
  const y0 = vonOben ? 0.02 : BODEN, vy = vonOben ? TEMPO : -TEMPO;
  const schon = w.photonen.filter(p => p.warten > 0).length;
  for (let i = 0; i < zahl; i++) {
    const x0 = zahl === 1 ? 0.3 + 0.4 * Math.random() : 0.1 + 0.8 * Math.random();
    const ziel = ausgang(strahl, w.an, Math.random());
    let wer: StoffId | null = null, mol = -1, mx = x0, bei = vonOben ? BODEN : SATELLIT;
    if (ziel !== "durch") {
      const gewichte: [StoffId, number][] = ziel === "aufgenommen"
        ? (Object.entries(schicksal(strahl, w.an).wer) as [StoffId, number][])
        : STOFFE.filter(s => w.an.includes(s.id) && s.streut[strahl]).map(s => [s.id, s.streut[strahl]!]);
      wer = lose(gewichte, Math.random());
      const z = Math.random();
      if (wer === "wolke") bei = WOLKE_Y;
      else if (wer === "staub") bei = DUNST_Y - 0.05 + 0.1 * z;
      else {
        const passend = w.molekuele.map((m, k) => (m.stoff === wer ? k : -1)).filter(k => k >= 0);
        mol = passend[Math.floor(z * passend.length)] ?? -1;
        if (mol >= 0) { mx = w.molekuele[mol].x; bei = w.molekuele[mol].y; }
      }
    }
    w.photonen.push({ strahl, x: x0, y: y0, x0, y0, vx: 0, vy, warten: (schon + i) * abstand, ziel, wer, bei, mx, mol, neu: false, erledigt: false, weg: false });
  }
}

function zaehle(w: Welt, p: Photon) {
  p.erledigt = true;
  const z = (w.zaehler[p.strahl] ??= { durch: 0, gestreut: 0, aufgenommen: 0 });
  z[p.ziel]++;
}

function ankunft(w: Welt, p: Photon) {
  p.weg = true;
  if (p.vy > 0) { w.detektor.boden = 0.6; w.waerme = Math.min(1, w.waerme + 0.05); }
  else w.detektor.satellit = 0.6;
}

function ereignis(w: Welt, p: Photon, neue: Photon[]) {
  zaehle(w, p);
  p.y = p.bei; p.x = p.mx;
  if (p.wer === "wolke") w.detektor.wolke = 0.6;
  if (p.wer === "staub") w.detektor.dunst = 0.6;
  const thermisch = STRAHLEN.find(s => s.id === p.strahl)!.von === "boden";
  if (p.ziel === "gestreut") {
    // Wolken werfen zurück, alles andere lenkt zur Seite ab; die Richtung folgt aus dem Startplatz.
    const seite = p.x0 < 0.5 ? -1 : 1, steil = bruch(p.x0 * 13.7);
    p.vx = seite * TEMPO * (p.wer === "wolke" ? 0.35 + 0.4 * steil : 0.7 + 0.3 * steil);
    p.vy = -Math.sign(p.vy) * TEMPO * (p.wer === "wolke" ? 0.8 : 0.15 + 0.6 * steil);
    return;
  }
  p.weg = true;
  const m = p.mol >= 0 ? w.molekuele[p.mol] : null;
  if (m) { m.erregt = 1.3; m.welle = p.strahl; if (thermisch) m.abstrahlen.push(0.9); }
  else if (thermisch) neue.push(neuesPhoton(p.strahl, p.x, p.y, p.x0));
}

/** Wärmestrahlung in zufällig wirkender Richtung, nach oben oder unten */
function neuesPhoton(strahl: StrahlId, x: number, y: number, z: number): Photon {
  const a = bruch(z * 7.31), runter = bruch(z * 3.77) < 0.5;
  return {
    strahl, x, y, x0: x, y0: y, vx: (a - 0.5) * TEMPO, vy: (runter ? 1 : -1) * TEMPO * 0.9,
    warten: 0, ziel: "durch", wer: null, bei: 0, mx: x, mol: -1, neu: true, erledigt: true, weg: false,
  };
}

function kurz(w: Welt, dt: number) {
  w.t += dt;
  const neue: Photon[] = [];
  for (const p of w.photonen) {
    if (p.warten > 0) { p.warten -= dt; continue; }
    p.y += p.vy * dt;
    if (p.neu || p.erledigt) {
      p.x += p.vx * dt;
      if (p.neu && p.y >= BODEN) { p.weg = true; w.waerme = Math.min(1, w.waerme + 0.12); w.detektor.boden = 0.6; }
      else if (p.y < -0.05 || p.y > BODEN + 0.02 || p.x < -0.05 || p.x > 1.05) p.weg = true;
      continue;
    }
    const anteil = Math.min(1, Math.max(0, (p.y - p.y0) / (p.bei - p.y0)));
    p.x = p.x0 + (p.mx - p.x0) * anteil;
    if ((p.vy > 0 && p.y >= p.bei) || (p.vy < 0 && p.y <= p.bei)) {
      if (p.ziel === "durch") { zaehle(w, p); ankunft(w, p); }
      else ereignis(w, p, neue);
    }
  }
  w.molekuele.forEach(m => {
    m.erregt = Math.max(0, m.erregt - dt);
    m.abstrahlen = m.abstrahlen.map(rest => rest - dt).filter(rest => {
      if (rest > 0) return true;
      neue.push(neuesPhoton(m.welle, m.x, m.y, bruch(w.t * 1.618 + m.nr * 0.37)));
      return false;
    });
  });
  w.photonen = [...w.photonen.filter(p => !p.weg), ...neue];
  for (const k of ["boden", "satellit", "wolke", "dunst"] as const) w.detektor[k] = Math.max(0, w.detektor[k] - dt);
  w.waerme += (0.25 - w.waerme) * Math.min(1, dt * 0.08);
}

/** Beliebig große Zeitschritte, innen in kleinen Stücken */
export function schritt(w: Welt, dt: number) {
  for (let rest = Math.min(dt, 1); rest > 1e-6; rest -= 1 / 30) kurz(w, Math.min(rest, 1 / 30));
}
