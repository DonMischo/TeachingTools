/**
 * Scratch-Skripte als kleine Datenstruktur: Aus derselben Beschreibung
 * zeichnet die Seite die Blöcke (components/spielalgo/ScratchSkript.tsx) und
 * entsteht ein echtes Scratch-3-Projekt (.sb3 = ZIP mit project.json und den
 * Kostümen als PNG). So kann das Gezeigte nicht vom Download abweichen.
 */
import { strToU8, zipSync } from "fflate";
import { md5 } from "@/lib/bausteine/md5";
import { pngAus } from "./png";
import type { Bild } from "./pixelbild";

export type Taste = "space" | "up arrow" | "down arrow" | "left arrow" | "right arrow";

export const TASTE_TEXT: Record<Taste, string> = {
  space: "Leertaste", "up arrow": "Pfeil nach oben", "down arrow": "Pfeil nach unten", "left arrow": "Pfeil nach links", "right arrow": "Pfeil nach rechts",
};

/** Wert in einem runden Feld: Zahl, Text oder ein Reporter */
export type Zahl = number | string | Rep;
export type Rep =
  | { var: string }
  | { op: "+" | "-" | "*" | "/" | "mod"; a: Zahl; b: Zahl }
  | { pos: "x" | "y" }
  | { gerundet: Zahl };

/** sechseckige Bedingung */
export type Bed =
  | { taste: Taste }
  | { vgl: "<" | ">" | "="; a: Zahl; b: Zahl }
  | { und: [Bed, Bed] }
  | { nicht: Bed }
  | { beruehrt: string };

export type Block = (
  | { setze: string; auf: Zahl }
  | { aendere: string; um: Zahl }
  | { gehe: [Zahl, Zahl] }
  | { setzeX: Zahl }
  | { aendereX: Zahl }
  | { setzeY: Zahl }
  | { aendereY: Zahl }
  | { richtung: Zahl }
  | { fortlaufend: Block[] }
  | { falls: Bed; dann: Block[]; sonst?: Block[] }
  | { bis: Bed; tue: Block[] }
  | { warte: Zahl }
  | { klon: true }
  | { naechstesKostuem: true }
  /** eigenen Block (»Meine Blöcke«) aufrufen */
  | { rufe: string }
) & { notiz?: string };

/** ohneBildschirm = »Ohne Bildschirmaktualisierung laufen lassen«: Schleifen darin laufen in einem Bild durch */
export type Hut = "flagge" | "klon" | { taste: Taste } | { definiere: string; ohneBildschirm?: boolean };
export interface Skript { hut: Hut; bloecke: Block[]; notiz?: string }

// ───────────────────────── Übersetzen in project.json ─────────────────────────

type Json = Record<string, unknown>;
type VarId = (name: string) => string;

export const varId = (name: string) => `var-${name}`;

const OP: Record<string, string> = { "+": "operator_add", "-": "operator_subtract", "*": "operator_multiply", "/": "operator_divide", mod: "operator_mod" };
const VGL: Record<string, string> = { "<": "operator_lt", ">": "operator_gt", "=": "operator_equals" };

/** Blöcke und Kommentare einer Figur (oder der Bühne) */
export function kompiliere(skripte: Skript[], praefix: string, id: VarId = varId): { blocks: Json; comments: Json } {
  const blocks: Json = {}, comments: Json = {};
  let n = 0, zeileY = 0, spalteX = 0;
  const ohneBild = (name: string) => skripte.some(s => typeof s.hut === "object" && "definiere" in s.hut && s.hut.definiere === name && !!s.hut.ohneBildschirm);
  const neu = () => `${praefix}${++n}`;
  const lege = (bid: string, opcode: string, parent: string | null, inputs: Json = {}, fields: Json = {}) => {
    blocks[bid] = { opcode, next: null, parent, inputs, fields, shadow: false, topLevel: false };
    return blocks[bid] as Json;
  };
  const menue = (parent: string, opcode: string, feld: string, wert: string) => {
    const m = neu();
    blocks[m] = { opcode, next: null, parent, inputs: {}, fields: { [feld]: [wert, null] }, shadow: true, topLevel: false };
    return m;
  };

  const zahl = (z: Zahl, parent: string, art = 4): unknown[] => {
    if (typeof z === "number") return [1, [art, String(z)]];
    if (typeof z === "string") return [1, [10, z]];
    if ("var" in z) return [3, [12, z.var, id(z.var)], [art, art === 10 ? "" : "0"]];
    return [3, reporter(z, parent), [art, art === 10 ? "" : "0"]];
  };
  const reporter = (z: Rep, parent: string): string => {
    const bid = neu();
    if ("op" in z) lege(bid, OP[z.op], parent, { NUM1: zahl(z.a, bid), NUM2: zahl(z.b, bid) });
    else if ("pos" in z) lege(bid, z.pos === "x" ? "motion_xposition" : "motion_yposition", parent);
    else if ("gerundet" in z) lege(bid, "operator_round", parent, { NUM: zahl(z.gerundet, bid) });
    return bid;
  };
  const bed = (b: Bed, parent: string): string => {
    const bid = neu();
    if ("taste" in b) lege(bid, "sensing_keypressed", parent, { KEY_OPTION: [1, menue(bid, "sensing_keyoptions", "KEY_OPTION", b.taste)] });
    else if ("vgl" in b) lege(bid, VGL[b.vgl], parent, { OPERAND1: zahl(b.a, bid, 10), OPERAND2: zahl(b.b, bid, 10) });
    else if ("und" in b) lege(bid, "operator_and", parent, { OPERAND1: [2, bed(b.und[0], bid)], OPERAND2: [2, bed(b.und[1], bid)] });
    else if ("nicht" in b) lege(bid, "operator_not", parent, { OPERAND: [2, bed(b.nicht, bid)] });
    else lege(bid, "sensing_touchingobject", parent, { TOUCHINGOBJECTMENU: [1, menue(bid, "sensing_touchingobjectmenu", "TOUCHINGOBJECTMENU", b.beruehrt)] });
    return bid;
  };
  const stapel = (liste: Block[], parent: string, tiefe: number): string | null => {
    let erste: string | null = null, vorher: string | null = null;
    for (const b of liste) {
      const bid = block(b, vorher ?? parent, tiefe);
      if (vorher) (blocks[vorher] as Json).next = bid; else erste = bid;
      vorher = bid;
    }
    return erste;
  };
  const sub = (liste: Block[] | undefined, bid: string, tiefe: number) => {
    const s = liste?.length ? stapel(liste, bid, tiefe + 1) : null;
    return s ? [2, s] : undefined;
  };
  const block = (b: Block, parent: string, tiefe: number): string => {
    const bid = neu();
    zeileY += 1;
    let kommentar: string | null = null;
    if (b.notiz) {
      kommentar = neu();
      comments[kommentar] = { blockId: bid, x: spalteX + 560, y: 40 + zeileY * 44, width: 280, height: 72, minimized: false, text: b.notiz };
    }
    let x: Json;
    if ("setze" in b) x = lege(bid, "data_setvariableto", parent, { VALUE: zahl(b.auf, bid, 10) }, { VARIABLE: [b.setze, id(b.setze)] });
    else if ("aendere" in b) x = lege(bid, "data_changevariableby", parent, { VALUE: zahl(b.um, bid) }, { VARIABLE: [b.aendere, id(b.aendere)] });
    else if ("gehe" in b) x = lege(bid, "motion_gotoxy", parent, { X: zahl(b.gehe[0], bid), Y: zahl(b.gehe[1], bid) });
    else if ("setzeX" in b) x = lege(bid, "motion_setx", parent, { X: zahl(b.setzeX, bid) });
    else if ("aendereX" in b) x = lege(bid, "motion_changexby", parent, { DX: zahl(b.aendereX, bid) });
    else if ("setzeY" in b) x = lege(bid, "motion_sety", parent, { Y: zahl(b.setzeY, bid) });
    else if ("aendereY" in b) x = lege(bid, "motion_changeyby", parent, { DY: zahl(b.aendereY, bid) });
    else if ("richtung" in b) x = lege(bid, "motion_pointindirection", parent, { DIRECTION: zahl(b.richtung, bid, 8) });
    else if ("warte" in b) x = lege(bid, "control_wait", parent, { DURATION: zahl(b.warte, bid, 5) });
    else if ("klon" in b) x = lege(bid, "control_create_clone_of", parent, { CLONE_OPTION: [1, menue(bid, "control_create_clone_of_menu", "CLONE_OPTION", "_myself_")] });
    else if ("naechstesKostuem" in b) x = lege(bid, "looks_nextcostume", parent);
    else if ("rufe" in b) {
      x = lege(bid, "procedures_call", parent);
      x.mutation = { tagName: "mutation", children: [], proccode: b.rufe, argumentids: "[]", warp: String(ohneBild(b.rufe)) };
    }
    else if ("fortlaufend" in b) {
      x = lege(bid, "control_forever", parent);
      const s = sub(b.fortlaufend, bid, tiefe);
      if (s) (x.inputs as Json).SUBSTACK = s;
    } else if ("bis" in b) {
      x = lege(bid, "control_repeat_until", parent, { CONDITION: [2, bed(b.bis, bid)] });
      const s = sub(b.tue, bid, tiefe);
      if (s) (x.inputs as Json).SUBSTACK = s;
    } else {
      x = lege(bid, b.sonst ? "control_if_else" : "control_if", parent, { CONDITION: [2, bed(b.falls, bid)] });
      const s = sub(b.dann, bid, tiefe);
      if (s) (x.inputs as Json).SUBSTACK = s;
      if (b.sonst) { zeileY += 1; const s2 = sub(b.sonst, bid, tiefe); if (s2) (x.inputs as Json).SUBSTACK2 = s2; }
      zeileY += 1;
    }
    if (kommentar) x.comment = kommentar;
    if ("fortlaufend" in b || "bis" in b) zeileY += 1;
    return bid;
  };

  skripte.forEach((s, i) => {
    const hut = neu();
    spalteX = 40 + i * 900;
    zeileY = 0;
    const startY = 40;
    if (s.hut === "flagge") lege(hut, "event_whenflagclicked", null);
    else if (s.hut === "klon") lege(hut, "control_start_as_clone", null);
    else if ("taste" in s.hut) lege(hut, "event_whenkeypressed", null, {}, { KEY_OPTION: [s.hut.taste, null] });
    else {
      // »Definiere …«: der Kopf hält den Prototyp als Schatten-Block, dort steht auch warp
      const proto = neu();
      lege(hut, "procedures_definition", null, { custom_block: [1, proto] });
      blocks[proto] = {
        opcode: "procedures_prototype", next: null, parent: hut, inputs: {}, fields: {}, shadow: true, topLevel: false,
        mutation: { tagName: "mutation", children: [], proccode: s.hut.definiere, argumentids: "[]", argumentnames: "[]", argumentdefaults: "[]", warp: String(!!s.hut.ohneBildschirm) },
      };
    }
    Object.assign(blocks[hut] as Json, { topLevel: true, x: spalteX, y: startY });
    if (s.notiz) {
      const c = neu();
      comments[c] = { blockId: hut, x: spalteX + 560, y: startY, width: 280, height: 72, minimized: false, text: s.notiz };
      (blocks[hut] as Json).comment = c;
    }
    (blocks[hut] as Json).next = stapel(s.bloecke, hut, 0);
  });
  return { blocks, comments };
}

// ───────────────────────── Projekt (.sb3) ─────────────────────────

export interface Kostuem {
  name: string;
  /** Bild in doppelter Auflösung (bitmapResolution 2): 960 × 720 füllt die Bühne */
  bild: Bild;
  /** Drehpunkt in Bildpixeln */
  mitte: [number, number];
}

export interface FigurBau {
  name: string;
  kostueme: Kostuem[];
  skripte: Skript[];
  /** Variablen »nur für diese Figur« (Klone bekommen eigene) */
  lokal?: string[];
  x?: number;
  y?: number;
  drehstil?: "left-right" | "don't rotate" | "all around";
}

export interface ProjektBau {
  buehne: { kostuem: Kostuem; skripte?: Skript[] };
  /** Variablen für alle Figuren */
  global: string[];
  /** von hinten nach vorn */
  figuren: FigurBau[];
  /** sichtbare Variablenanzeigen oben links */
  anzeigen?: { name: string; figur?: string }[];
}

function kostuemJson(k: Kostuem, dateien: Record<string, Uint8Array>): Json {
  const png = pngAus(k.bild.b, k.bild.h, k.bild.px);
  const assetId = md5(png);
  dateien[`${assetId}.png`] = png;
  return { name: k.name, bitmapResolution: 2, dataFormat: "png", assetId, md5ext: `${assetId}.png`, rotationCenterX: k.mitte[0], rotationCenterY: k.mitte[1] };
}

const variablen = (namen: string[]) => Object.fromEntries(namen.map(n => [varId(n), [n, 0]]));

/** project.json und die Kostümdateien */
export function projekt(p: ProjektBau): { json: Json; dateien: Record<string, Uint8Array> } {
  const dateien: Record<string, Uint8Array> = {};
  const buehne = {
    isStage: true, name: "Stage", variables: variablen(p.global), lists: {}, broadcasts: {},
    ...kompiliere(p.buehne.skripte ?? [], "buehne-"),
    currentCostume: 0, costumes: [kostuemJson(p.buehne.kostuem, dateien)], sounds: [], volume: 100, layerOrder: 0,
    tempo: 60, videoTransparency: 50, videoState: "on", textToSpeechLanguage: null,
  };
  const figuren = p.figuren.map((f, i) => ({
    isStage: false, name: f.name, variables: variablen(f.lokal ?? []), lists: {}, broadcasts: {},
    ...kompiliere(f.skripte, `f${i}-`),
    currentCostume: 0, costumes: f.kostueme.map(k => kostuemJson(k, dateien)), sounds: [], volume: 100,
    layerOrder: i + 1, visible: true, x: f.x ?? 0, y: f.y ?? 0, size: 100, direction: 90, draggable: false,
    rotationStyle: f.drehstil ?? "don't rotate",
  }));
  const monitors = (p.anzeigen ?? []).map((a, i) => ({
    id: varId(a.name), mode: "default", opcode: "data_variable", params: { VARIABLE: a.name }, spriteName: a.figur ?? null,
    value: 0, width: 0, height: 0, x: 5, y: 5 + i * 27, visible: true, sliderMin: 0, sliderMax: 100, isDiscrete: true,
  }));
  return { json: { targets: [buehne, ...figuren], monitors, extensions: [], meta: { semver: "3.0.0", vm: "0.2.0", agent: "TeachingTools" } }, dateien };
}

export function sb3(p: ProjektBau): Uint8Array {
  const { json, dateien } = projekt(p);
  return zipSync({ "project.json": strToU8(JSON.stringify(json)), ...dateien }, { level: 6 });
}
