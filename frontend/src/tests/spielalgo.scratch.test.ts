import { describe, expect, it } from "vitest";
import { strFromU8, unzipSync, unzlibSync } from "fflate";
import { kompiliere, projekt, sb3, varId, type Skript } from "@/lib/spielalgo/scratch";
import { parallaxProjekt, sprungProjekt, SPRUNG_MODERN, PARALLAX_BUEHNE, parallaxEbene } from "@/lib/spielalgo/scratchBeispiele";
import { crc32, pngAus } from "@/lib/spielalgo/png";

type B = { opcode: string; next: string | null; parent: string | null; inputs: Record<string, unknown[]>; fields: Record<string, [string, string | null]>; shadow: boolean; topLevel: boolean; comment?: string };

/** Verweise prüfen: next/parent passen zusammen, alle Eingaben zeigen auf vorhandene Blöcke */
function pruefe(blocks: Record<string, B>, comments: Record<string, { blockId: string }>, vars: Set<string>) {
  for (const [id, b] of Object.entries(blocks)) {
    if (b.next) expect(blocks[b.next]?.parent, `${id}.next`).toBe(id);
    if (b.parent) expect(blocks[b.parent], `${id}.parent`).toBeTruthy();
    if (b.topLevel) expect(b.parent).toBeNull();
    else expect(b.parent).not.toBeNull();
    for (const [name, inp] of Object.entries(b.inputs)) {
      for (const teil of inp.slice(1)) {
        if (typeof teil === "string") expect(blocks[teil]?.parent, `${id}.${name}`).toBe(id);
        if (Array.isArray(teil) && teil[0] === 12) expect(vars.has(teil[2] as string), `Variable ${teil[1]}`).toBe(true);
      }
    }
    if (b.fields.VARIABLE) expect(vars.has(b.fields.VARIABLE[1]!)).toBe(true);
    if (b.comment) expect(comments[b.comment].blockId).toBe(id);
  }
}

describe("Scratch: Skripte übersetzen", () => {
  it("ein kleines Skript wird zu verketteten Blöcken", () => {
    const s: Skript[] = [{ hut: "flagge", bloecke: [{ setze: "a", auf: 1 }, { fortlaufend: [{ aendereX: { var: "a" } }, { falls: { taste: "space" }, dann: [{ aendereY: 3 }], sonst: [{ aendereY: -3 }] }] }] }];
    const { blocks, comments } = kompiliere(s, "t");
    const b = blocks as Record<string, B>;
    pruefe(b, comments as Record<string, { blockId: string }>, new Set([varId("a")]));
    const hut = Object.values(b).find(x => x.topLevel)!;
    expect(hut.opcode).toBe("event_whenflagclicked");
    const setze = b[hut.next!];
    expect(setze.opcode).toBe("data_setvariableto");
    const immer = b[setze.next!];
    expect(immer.opcode).toBe("control_forever");
    const erste = b[(immer.inputs.SUBSTACK as [number, string])[1]];
    expect(erste.opcode).toBe("motion_changexby");
    expect(erste.inputs.DX).toEqual([3, [12, "a", varId("a")], [4, "0"]]);
    expect(b[erste.next!].opcode).toBe("control_if_else");
  });

  it("eigener Block: Definition mit Prototyp, Aufruf mit gleichem Namen, ohne Bildschirmaktualisierung", () => {
    const s: Skript[] = [
      { hut: "flagge", bloecke: [{ rufe: "raus" }] },
      { hut: { definiere: "raus", ohneBildschirm: true }, notiz: "Häkchen setzen", bloecke: [{ setzeY: { gerundet: { pos: "y" } } }, { bis: { nicht: { beruehrt: "Boden" } }, tue: [{ aendereY: 1 }] }] },
    ];
    const { blocks, comments } = kompiliere(s, "e");
    const b = blocks as Record<string, B & { mutation?: Record<string, unknown> }>;
    pruefe(b, comments as Record<string, { blockId: string }>, new Set());
    const def = Object.values(b).find(x => x.opcode === "procedures_definition")!;
    expect(def.topLevel).toBe(true);
    const proto = b[(def.inputs.custom_block as [number, string])[1]];
    expect(proto).toMatchObject({ opcode: "procedures_prototype", shadow: true });
    expect(proto.mutation).toMatchObject({ proccode: "raus", argumentids: "[]", warp: "true" });
    const ruf = Object.values(b).find(x => x.opcode === "procedures_call")!;
    expect(ruf.mutation).toMatchObject({ proccode: "raus", warp: "true" });
    expect(b[def.next!].opcode).toBe("motion_sety");
    expect(b[(b[def.next!].inputs.Y as [number, string])[1]].opcode).toBe("operator_round");
    expect(Object.values(comments as Record<string, { blockId: string; text: string }>).find(c => c.text === "Häkchen setzen")?.blockId).toBe(Object.entries(b).find(([, x]) => x === def)![0]);
  });

  it("Notizen werden Kommentare am Block", () => {
    const { blocks, comments } = kompiliere([{ hut: "klon", bloecke: [{ klon: true, notiz: "Hallo" }] }], "k");
    const c = Object.values(comments as Record<string, { blockId: string; text: string }>);
    expect(c).toHaveLength(1);
    expect((blocks as Record<string, B>)[c[0].blockId].opcode).toBe("control_create_clone_of");
    expect(c[0].text).toBe("Hallo");
  });
});

describe("Scratch: Beispielprojekte", () => {
  const faelle: [string, ReturnType<typeof parallaxProjekt>][] = [["Parallax", parallaxProjekt()], ["Sprung einfach", sprungProjekt(false)], ["Sprung modern", sprungProjekt(true)]];

  it.each(faelle)("%s: gültige Verweise, Variablen und Kostüme", (_n, p) => {
    const { json, dateien } = projekt(p);
    const targets = json.targets as { isStage: boolean; name: string; variables: Record<string, unknown>; blocks: Record<string, B>; comments: Record<string, { blockId: string }>; costumes: { md5ext: string; rotationCenterX: number; rotationCenterY: number }[]; layerOrder: number }[];
    const global = Object.keys(targets[0].variables);
    expect(targets[0].isStage).toBe(true);
    for (const t of targets) {
      pruefe(t.blocks, t.comments, new Set([...global, ...Object.keys(t.variables)]));
      for (const k of t.costumes) expect(dateien[k.md5ext]).toBeTruthy();
      // Berührt-Abfragen nennen nur vorhandene Figuren
      for (const b of Object.values(t.blocks)) if (b.opcode === "sensing_touchingobjectmenu") expect(targets.map(x => x.name)).toContain(b.fields.TOUCHINGOBJECTMENU[0]);
    }
    expect(targets.map(t => t.layerOrder)).toEqual(targets.map((_, i) => i));
  });

  it("Parallax: je Ebene zwei Skripte (Original und Klon) mit eigenem Faktor", () => {
    const p = parallaxProjekt();
    const ebenen = p.figuren.filter(f => f.lokal?.includes("faktor"));
    expect(ebenen).toHaveLength(5);
    expect(ebenen.map(e => (e.skripte[0].bloecke[0] as { auf: number }).auf)).toEqual([0.1, 0.2, 0.4, 1, 1.5]);
    // 255 Spielpixel = 240 Wiederholung + 15 Überlapp, 4-fach gespeichert
    expect(ebenen[0].kostueme[0].bild.b).toBe(255 * 4);
    expect(p.figuren.findIndex(f => f.name === "Held")).toBe(4); // vor dem Dorf, hinter dem Vordergrund
    expect(PARALLAX_BUEHNE[0].bloecke).toHaveLength(2);
    expect(parallaxEbene(0.5)[1].hut).toBe("klon");
  });

  it("Sprung modern: Taste setzt den Puffer, Anzeigen für vy, luft und puffer", () => {
    expect(SPRUNG_MODERN[1].hut).toEqual({ taste: "up arrow" });
    const { json } = projekt(sprungProjekt(true));
    expect((json.monitors as { params: { VARIABLE: string } }[]).map(m => m.params.VARIABLE)).toEqual(["vy", "luft", "puffer"]);
  });

  it(".sb3 ist ein ZIP mit project.json und PNG-Kostümen", () => {
    const zip = unzipSync(sb3(sprungProjekt(false)));
    const json = JSON.parse(strFromU8(zip["project.json"]));
    const pngs = Object.keys(zip).filter(n => n.endsWith(".png"));
    expect(pngs.length).toBe(json.targets.reduce((s: number, t: { costumes: unknown[] }) => s + t.costumes.length, 0));
    expect([...zip[pngs[0]].subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
  });
});

describe("PNG", () => {
  it("Kopf, Prüfsumme und Pixel stimmen", () => {
    const px = new Uint8Array([255, 0, 0, 255, 0, 255, 0, 128]);
    const png = pngAus(2, 1, px);
    const v = new DataView(png.buffer);
    expect(v.getUint32(16)).toBe(2);
    expect(v.getUint32(20)).toBe(1);
    expect(v.getUint32(29)).toBe(crc32(png.subarray(12, 29)));
    const idatLaenge = v.getUint32(33);
    const roh = unzlibSync(png.subarray(41, 41 + idatLaenge));
    expect([...roh]).toEqual([0, ...px]);
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
  });
});
