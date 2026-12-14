/**
 * 3D-Bauformen der Kulturdörfer (lib/bestiarium/kulturdaten.ts), im Browser aus einfachen Körpern gebaut wie japan3d.ts. Dieselben Formen wie in
 * scripts/bestiarium/bauten_kultur.py (Rundhaus, Stelzenhaus, Flachhaus, Moschee, Tempelturm, Jurte, Blockhaus, Tipi, Langhaus, Hofhaus)
 * und Zubehör (Totem, Pailou, Baobab, Stufenbrunnen). Die Karte gibt Form, Grundriss und Farben vor; je Kombination entsteht ein Modell
 * »kb_<form>_<b>x<t>_<stock><lang><markise>_<wand>« mit den Teilen wand, ding, dach, licht, tuch. Das Dach bekommt seine Farbe vom Spiel (dachFarbe).
 */
import type * as THREE from "three";
import { Bauer } from "./handwerk3d";

/** Farben wie die Grundtöne in bauten_kultur.py */
export const FARBE: Record<string, number> = {
  lehm: 0xc47a45, ocker: 0xd49a46, kalk: 0xece4cf, sand: 0xdcc088, rot: 0xb8442e, holz: 0x7a5234, bambus: 0xb8b84a, reet: 0xa9802f, palme: 0x4a9a48,
  stein: 0x8e909c, filz: 0xd8d2bc, tuch: 0xc83c3c, blau: 0x2f5ab0, gruen: 0x2f7a5a, gold: 0xd8aa30, rosa: 0xd8688a, weiss: 0xf4f0e4, schiefer: 0x3c4252,
  orange: 0xd87a2c, violett: 0x74468a, tuerkis: 0x3a9a8a, gelb: 0xd8aa30,
};
const f = (n: string | undefined, vorgabe: string) => FARBE[n ?? vorgabe] ?? FARBE[vorgabe];
const DUNKEL = 0x2a1a1a;

export const KULTUR_HAEUSER = ["rundhaus", "speicher", "stelzenhaus", "flachhaus", "moschee", "tempelturm", "jurte", "blockhaus", "tipi", "langhaus", "hofhaus"] as const;
export const KULTUR_KLEIN = ["totem", "pailou", "baobab", "stufenbrunnen"] as const;
export const kulturHaus = (typ: string | undefined): boolean => (KULTUR_HAEUSER as readonly string[]).includes(typ ?? "");

export interface KulturBau { typ?: string; b?: number; t?: number; wand?: string; dach?: string; stock?: number; lang?: boolean; markise?: string; kuppel?: string; spitze?: string; tuch?: string; muster?: string }

/** Name des Modells für dieses Gebäude (gleich für gleiche Form, Größe und Wandfarbe) */
export const kulturName = (o: KulturBau): string => `kb_${o.typ}_${o.b ?? 4}x${o.t ?? 3}_${o.stock ?? 0}${o.lang ? "L" : ""}${o.markise ? "M" : ""}_${o.wand ?? o.tuch ?? o.kuppel ?? "x"}${o.muster ? "_" + o.muster : ""}`;
/** Dachfarbe aus der Karte (wird beim Setzen gefärbt) */
export const kulturDach = (o: KulturBau): number => f(o.dach, o.typ === "hofhaus" ? "rot" : "reet");

/** Mitte des Grundrisses: Das Haus steht im hinteren Teil, davor bleibt Hof (Tür nach +z) */
export function baue(o: KulturBau): Bauer {
  const b = o.b ?? 4, t = o.t ?? 3;
  const w = Math.max(1.6, b - 0.4), d = Math.max(1.6, t - 1.0);
  const wand = f(o.wand, "lehm"), h = new Bauer();
  switch (o.typ) {
    case "rundhaus": {
      const r = Math.min(w, d + 0.6) / 2;
      h.zyl("wand", r, r, 1.05, 0, 0, 0, wand, 18).zyl("ding", r + 0.02, r + 0.02, 0.12, 0, 0.55, 0, FARBE.tuch, 18);
      h.box("ding", 0.45, 0.8, 0.06, 0, 0.4, r, DUNKEL).kegel(r + 0.4, 1.35, 0, 1.05, 0, 0xffffff, 18);
      break;
    }
    case "speicher": {
      const r = Math.min(w, 1.5) / 2;
      for (const x of [-r * 0.6, r * 0.6]) for (const z of [-r * 0.6, r * 0.6]) h.box("ding", 0.14, 0.5, 0.14, x, 0.25, z, FARBE.holz);
      h.kugel("wand", r, 0, 0.95, 0, wand, false, 0.85).box("ding", 0.3, 0.4, 0.06, 0, 0.9, r * 0.95, DUNKEL).kegel(r + 0.25, 0.85, 0, 1.5, 0, 0xffffff, 14);
      break;
    }
    case "stelzenhaus": {
      const pf = 0.55, wh = 0.95, l = o.lang ? 1.15 : 1;
      for (let x = -w / 2 + 0.2; x <= w / 2; x += 0.9) for (const z of [-d / 2 + 0.15, d / 2 - 0.15]) h.box("ding", 0.14, pf, 0.14, x, pf / 2, z, FARBE.holz);
      h.box("ding", w + 0.2, 0.1, d + 0.2, 0, pf, 0, FARBE.holz);
      h.box("wand", w, wh, d, 0, pf + 0.05 + wh / 2, 0, wand).box("ding", 0.45, 0.8, 0.06, 0, pf + 0.45, d / 2 + 0.02, DUNKEL);
      h.satteldach(w + 0.9, d + 0.3, 1.0 * l, 0, pf + 0.05 + wh, 0, 0xffffff);
      h.box("ding", 0.1, pf + 0.2, 0.3, w / 2 + 0.2, (pf + 0.2) / 2, d / 2 + 0.1, FARBE.holz, 0, 0.35);
      break;
    }
    case "flachhaus": {
      const st = o.stock ?? 2, hs = 0.95;
      h.box("wand", w, st * hs, d, 0, (st * hs) / 2, 0, wand);
      h.box("wand", w + 0.12, 0.14, d + 0.12, 0, st * hs + 0.07, 0, wand + 0x101010);
      for (let x = -w / 2 + 0.2; x < w / 2; x += 0.6) h.box("wand", 0.3, 0.12, d + 0.12, x, st * hs + 0.2, 0, wand);
      h.box("ding", 0.55, 0.85, 0.06, 0, 0.42, d / 2 + 0.02, DUNKEL);
      for (let s = 0; s < st; s++) for (const x of [-w / 3, w / 3]) h.box("ding", 0.26, 0.3, 0.05, x, s * hs + 0.6, d / 2 + 0.02, DUNKEL);
      if (o.markise) for (let x = -w / 2 + 0.2; x < w / 2; x += 0.4) h.box("tuch", 0.2, 0.05, 0.55, x, 0.95, d / 2 + 0.25, Math.round(x * 2.5) % 2 ? f(o.markise, "rot") : FARBE.weiss);
      break;
    }
    case "moschee": {
      const kup = f(o.kuppel, "blau");
      h.box("wand", w, 1.3, d, 0, 0.65, 0, wand).box("ding", 0.6, 0.95, 0.06, 0, 0.47, d / 2 + 0.02, DUNKEL);
      h.kugel("wand", Math.min(w, d) * 0.45, 0, 1.3, 0, kup, true, 1.0).zyl("ding", 0.03, 0.03, 0.4, 0, 1.3 + Math.min(w, d) * 0.45 - 0.05, 0, FARBE.gold, 6);
      h.zyl("wand", 0.17, 0.2, 3.2, w / 2 + 0.55, 0, -d / 4, wand, 10).zyl("ding", 0.3, 0.3, 0.08, w / 2 + 0.55, 2.2, -d / 4, wand, 10).kegel(0.22, 0.6, w / 2 + 0.55, 3.2, -d / 4, 0xffffff, 10);
      h.kegel(0.22, 0.6, w / 2 + 0.55, 3.2, -d / 4, 0xffffff, 10);
      break;
    }
    case "tempelturm": {
      h.box("wand", w, 1.0, d, 0, 0.5, 0, wand).box("ding", 0.6, 0.8, 0.06, 0, 0.4, d / 2 + 0.02, DUNKEL);
      let y = 1.0;
      for (let e = 0; e < 5; e++) {
        const s = 0.8 - e * 0.12;
        h.box("wand", w * s, 0.55, d * s, 0, y + 0.275, 0, wand).box("wand", w * s + 0.1, 0.07, d * s + 0.1, 0, y + 0.55, 0, wand + 0x101010);
        h.box("ding", 0.18, 0.22, 0.04, 0, y + 0.28, (d * s) / 2 + 0.02, DUNKEL);
        y += 0.58;
      }
      h.zyl("ding", 0.26, 0.3, 0.14, 0, y, 0, wand, 10).kegel(0.18, 0.7, 0, y + 0.14, 0, 0xffffff, 8);
      break;
    }
    case "jurte": {
      const r = Math.min(w, d + 0.8) / 2;
      h.zyl("wand", r, r, 0.9, 0, 0, 0, f(o.dach, "filz"), 18).zyl("ding", r + 0.02, r + 0.02, 0.09, 0, 0.45, 0, f(o.tuch, "tuch"), 18);
      h.kegel(r + 0.2, 0.9, 0, 0.9, 0, 0xffffff, 18).box("tuch", 0.5, 0.65, 0.05, 0, 0.33, r + 0.01, f(o.tuch, "tuch"));
      break;
    }
    case "blockhaus": {
      for (let y = 0.1; y < 1.2; y += 0.2) h.box("wand", w, 0.18, d, 0, y, 0, FARBE.holz + (Math.round(y * 5) % 2 ? 0x080808 : 0));
      h.box("ding", 0.45, 0.8, 0.06, 0, 0.4, d / 2 + 0.02, DUNKEL).box("ding", 0.3, 0.28, 0.05, -w / 3, 0.75, d / 2 + 0.02, 0xd8e8f0);
      h.satteldach(w + 0.4, d + 0.2, 1.15, 0, 1.2, 0, 0xffffff).box("ding", 0.3, 0.9, 0.3, w / 3, 1.7, -d / 4, FARBE.stein);
      break;
    }
    case "tipi": {
      const r = Math.min(w, d + 1.2) / 2 + 0.2;
      h.kegel(r, 2.5, 0, 0, 0, 0xffffff, 14);
      h.zyl("ding", r * 0.7, r * 0.72, 0.14, 0, 0.55, 0, f(o.muster, "tuch"), 14).box("ding", 0.5, 0.9, 0.05, 0, 0.45, r * 0.55, DUNKEL, 0, 0);
      for (const a of [-0.3, 0.3]) h.box("ding", 0.07, 0.9, 0.07, a, 2.8, 0, FARBE.holz, 0, a);
      break;
    }
    case "langhaus": {
      h.box("wand", w, 1.0, d, 0, 0.5, 0, FARBE.holz);
      h.rolle("dach", d / 2 + 0.2, w + 0.5, 0, 1.0, 0, 0xffffff);
      for (let x = -w / 2 + 0.6; x < w / 2 - 0.3; x += 1.2) h.box("ding", 0.4, 0.75, 0.06, x, 0.38, d / 2 + 0.02, DUNKEL);
      break;
    }
    case "hofhaus": {
      h.box("wand", w, 1.3, d, 0, 0.65, 0, FARBE.kalk);
      for (let x = -w / 2; x <= w / 2 + 0.01; x += w / Math.max(3, Math.round(w))) h.box("ding", 0.16, 1.3, 0.16, x, 0.65, d / 2 + 0.03, FARBE.rot);
      h.box("ding", 0.7, 0.9, 0.06, 0, 0.45, d / 2 + 0.03, DUNKEL);
      for (const x of [-w / 3, w / 3]) h.box("ding", 0.4, 0.45, 0.05, x, 0.8, d / 2 + 0.03, FARBE.holz);
      h.walmdach(w, d, 1.2, 0, 1.3, 0, 0xffffff, 0.65, 0.25);
      break;
    }
    case "totem": {
      const farben = [FARBE.rot, FARBE.blau, FARBE.gold, FARBE.gruen];
      h.box("ding", 0.34, 2.6, 0.34, 0, 1.3, 0, FARBE.holz);
      for (let i = 0; i < 4; i++) { h.box("ding", 0.36, 0.48, 0.36, 0, 0.35 + i * 0.6, 0, farben[i % 4]); h.box("licht", 0.08, 0.08, 0.02, -0.07, 0.42 + i * 0.6, 0.19, 0xffffff).box("licht", 0.08, 0.08, 0.02, 0.07, 0.42 + i * 0.6, 0.19, 0xffffff); }
      h.box("ding", 1.0, 0.1, 0.1, 0, 2.2, 0, FARBE.rot).kegel(0.16, 0.35, 0, 2.6, 0, 0xffffff, 4);
      break;
    }
    case "pailou": {
      for (const x of [-1.6, -0.55, 0.55, 1.6]) h.zyl("ding", 0.09, 0.1, 2.4, x, 0, 0, FARBE.rot, 8).box("ding", 0.3, 0.14, 0.3, x, 0.07, 0, FARBE.stein);
      h.box("ding", 3.6, 0.16, 0.2, 0, 2.0, 0, FARBE.rot).box("ding", 1.4, 0.4, 0.2, 0, 2.5, 0, FARBE.gold);
      h.satteldach(3.8, 0.7, 0.45, 0, 2.2, 0, 0xffffff).satteldach(1.6, 0.7, 0.4, 0, 2.7, 0, 0xffffff);
      break;
    }
    case "baobab": {
      h.zyl("wand", 0.55, 0.8, 2.4, 0, 0, 0, 0x8a6a50, 12);
      for (const [x, z, rx] of [[-0.5, 0, 0.5], [0.5, 0, -0.5], [0, 0.3, 0], [0, -0.3, 0.2]] as [number, number, number][]) h.box("ding", 0.2, 1.2, 0.2, x, 2.7, z, 0x8a6a50, 0, rx);
      for (const [x, y, z, r] of [[-0.9, 3.2, 0, 0.7], [0.9, 3.2, 0, 0.65], [0, 3.5, 0.2, 0.8], [-0.3, 3.4, -0.5, 0.6], [0.5, 3.4, 0.5, 0.6]] as [number, number, number, number][]) h.kugel("ding", r, x, y, z, FARBE.palme);
      break;
    }
    case "stufenbrunnen": {
      for (let i = 0; i < 4; i++) h.box("ding", 2.8 - i * 0.55, 0.12, 2.0 - i * 0.4, 0, 0.06 + i * 0.12 - 0.12 * 0, 0, FARBE.sand - i * 0x080808);
      h.box("ding", 1.0, 0.08, 0.7, 0, 0.5, 0, 0x3a78c8);
      break;
    }
  }
  return h;
}

/** Modelle für alle Gebäude und Zubehörteile einer Karte (je Form, Größe und Farbe eines) */
export function kulturTeile(objekte: KulturBau[] & { art?: string }[]): Map<string, THREE.BufferGeometry> {
  const m = new Map<string, THREE.BufferGeometry>();
  for (const o of objekte as (KulturBau & { art?: string })[]) {
    const typ = o.art === "bau" ? o.typ : o.art;
    if (!typ || !(kulturHaus(typ) || (KULTUR_KLEIN as readonly string[]).includes(typ))) continue;
    const bau = { ...o, typ };
    const name = kulturName(bau);
    if (m.has(`${name}_wand`) || m.has(`${name}_ding`) || m.has(`${name}_dach`)) continue;
    for (const [n, g] of baue(bau).teile(name)) m.set(n, g);
  }
  return m;
}
