/**
 * Teilchen für »In Wasser lösen«: erst der reine Stoff, dann der Ablauf beim Lösen (Gitter zerbröselt von
 * außen, Protonen springen sichtbar von Molekül zu Molekül).
 */
import { rng } from "@/lib/bausteine/rng";
import type { LoesId } from "@/lib/saeuren/protonen";
import { Teilchenwelt, type Art, type Teil } from "@/lib/saeuren/teilchenwelt";

export type Zustand = "gas" | "fluessig" | "gitter" | "kristall";
export const ZUSTAND: Record<LoesId, Zustand> = {
  hcl: "gas", nh3: "gas", h2so4: "fluessig", essig: "fluessig", naoh: "gitter", caoh2: "gitter", nacl: "gitter", zucker: "kristall",
};

const HOEHE = 0.8;
type Roh = Pick<Teil, "art" | "text" | "ladung" | "x" | "y">;

const roh = (art: Art, text: string, ladung: number, x: number, y: number): Roh => ({ art, text, ladung, x, y });
const raster = (n: number, spalten: number, x0: number, y0: number, dx: number, dy: number) =>
  Array.from({ length: n }, (_, i): [number, number] => [x0 + (i % spalten) * dx, y0 + Math.floor(i / spalten) * dy]);

export function reinerStoff(id: LoesId): Roh[] {
  if (id === "hcl" || id === "nh3") {
    const f = id === "hcl" ? "HCl" : "NH₃";
    return raster(id === "hcl" ? 10 : 12, 4, 0.14, 0.14, 0.24, 0.24).map(([x, y], i) => roh("molekuel", f, 0, x + (i % 3) * 0.03, y));
  }
  if (id === "h2so4" || id === "essig") {
    const f = id === "h2so4" ? "H₂SO₄" : "CH₃COOH", n = id === "h2so4" ? 6 : 12;
    return raster(n, 6, 0.28, HOEHE - 0.2, 0.088, 0.085).map(([x, y]) => roh("molekuel", f, 0, x, y));
  }
  if (id === "zucker") return raster(12, 4, 0.37, HOEHE - 0.22, 0.082, 0.078).map(([x, y]) => roh("molekuel", "Zucker", 0, x, y));
  const metall = id === "caoh2" ? "Ca²⁺" : "Na⁺", gegen = id === "nacl" ? "Cl⁻" : "OH⁻";
  return raster(id === "caoh2" ? 18 : 20, id === "caoh2" ? 6 : 5, id === "caoh2" ? 0.34 : 0.37, HOEHE - 0.27, 0.064, 0.064).map(([x, y], i) => {
    const spalte = i % (id === "caoh2" ? 6 : 5);
    const plus = id === "caoh2" ? spalte % 3 === 1 : (spalte + Math.floor(i / 5)) % 2 === 0;
    return plus ? roh("ion", metall, id === "caoh2" ? 2 : 1, x, y) : roh(id === "nacl" ? "ion" : "oh", gegen, -1, x, y);
  });
}

/** Ein Proton wandert von `von` zu `nach`, danach werden beide umbenannt. */
type Sprung = { start: number; von: Teil; nach: Teil; dann: [Partial<Teil>, Partial<Teil>]; proton?: Teil; fertig?: boolean };
const DAUER = 0.7;

export function loesen(id: LoesId): { welt: Teilchenwelt; vor: (dt: number) => void } {
  const welt = new Teilchenwelt(HOEHE, 7), zufall = rng(11);
  let nr = 1000;
  const lege = (r: Roh) => {
    const t: Teil = { ...r, id: nr++, stufe: 0, vx: 0, vy: 0, ziel: null, rest: Infinity };
    welt.teile.push(t);
    return t;
  };
  const stoff = reinerStoff(id).map(lege);
  const fest = new Map<Teil, { x: number; y: number; bis: number }>();
  const spruenge: Sprung[] = [];
  const wasser = (x: number, y: number) => lege(roh("wasser", "H₂O", 0, x, y));
  const plaetze = (n: number) => raster(n, 6, 0.1, 0.12, 0.16, 0.17).map(([x, y]) => wasser(x, y));

  if (ZUSTAND[id] === "gitter" || id === "zucker") {
    const mx = stoff.reduce((a, t) => a + t.x, 0) / stoff.length, my = stoff.reduce((a, t) => a + t.y, 0) / stoff.length;
    [...stoff].sort((a, b) => Math.hypot(b.x - mx, b.y - my) - Math.hypot(a.x - mx, a.y - my))
      .forEach((t, i) => fest.set(t, { x: t.x, y: t.y, bis: 0.5 + i * 0.22 }));
  } else if (id === "hcl") {
    const w = plaetze(stoff.length);
    stoff.forEach((m, i) => spruenge.push({ start: 0.5 + i * 0.4, von: m, nach: w[i], dann: [{ art: "ion", text: "Cl⁻", ladung: -1 }, { art: "h3o", text: "H₃O⁺", ladung: 1 }] }));
  } else if (id === "h2so4") {
    const w = plaetze(stoff.length * 2);
    stoff.forEach((m, i) => {
      const oxo: Partial<Teil> = { art: "h3o", text: "H₃O⁺", ladung: 1 };
      spruenge.push({ start: 0.5 + i * 0.4, von: m, nach: w[2 * i], dann: [{ art: "ion", text: "HSO₄⁻", ladung: -1 }, oxo] });
      spruenge.push({ start: 1.4 + i * 0.4, von: m, nach: w[2 * i + 1], dann: [{ art: "ion", text: "SO₄²⁻", ladung: -2 }, oxo] });
    });
  } else {
    // schwach: nur ein Molekül von vielen
    const w = plaetze(6), m = stoff[1];
    spruenge.push(id === "essig"
      ? { start: 1.2, von: m, nach: w[1], dann: [{ art: "ion", text: "CH₃COO⁻", ladung: -1 }, { art: "h3o", text: "H₃O⁺", ladung: 1 }] }
      : { start: 1.2, von: w[1], nach: m, dann: [{ art: "oh", text: "OH⁻", ladung: -1 }, { art: "ion", text: "NH₄⁺", ladung: 1 }] });
  }

  let zeit = 0;
  const vor = (dt: number) => {
    zeit += dt;
    for (const [t, p] of fest) {
      if (zeit < p.bis) { t.x = p.x; t.y = p.y; t.vx = 0; t.vy = 0; }
      else { t.vx = (zufall() - 0.5) * 0.3; t.vy = -0.08 - zufall() * 0.2; fest.delete(t); }
    }
    for (const s of spruenge) {
      if (s.fertig || zeit < s.start) continue;
      const f = Math.min(1, (zeit - s.start) / DAUER);
      s.proton ??= lege(roh("h3o", "H⁺", 1, s.von.x, s.von.y));
      s.proton.x = s.von.x + (s.nach.x - s.von.x) * f;
      s.proton.y = s.von.y + (s.nach.y - s.von.y) * f - Math.sin(f * Math.PI) * 0.08;
      s.proton.vx = 0; s.proton.vy = 0;
      if (f < 1) continue;
      s.fertig = true;
      welt.teile = welt.teile.filter(t => t !== s.proton);
      Object.assign(s.von, s.dann[0]); Object.assign(s.nach, s.dann[1]);
      welt.blitze.push({ x: s.nach.x, y: s.nach.y, alter: 0 });
    }
  };
  return { welt, vor };
}
