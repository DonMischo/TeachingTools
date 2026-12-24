import { describe, expect, it } from "vitest";
import { name, suche, teil, TEILE } from "@/lib/anatomie/teile";

const ids = (text: string) => suche(TEILE, text).map(t => t.id);

describe("Teile", () => {
  it("haben eindeutige Kennungen", () => {
    expect(TEILE.map(t => t.id).filter((id, i, alle) => alle.indexOf(id) !== i)).toEqual([]);
    expect(teil("clavicula").de).toBe("Schlüsselbein");
  });

  it("heißen im Alltag anders als in der Fachsprache", () => {
    expect(name(teil("os-zygomaticum"), "alltag")).toBe("Wangenknochen");
    expect(name(teil("os-zygomaticum"), "fach")).toBe("Os zygomaticum");
    expect(name(teil("clavicula"), "alltag")).toBe("Schlüsselbein");
  });
});

describe("suche", () => {
  it("findet deutsch, lateinisch und im Alltag, auch ohne Umlaute und Großschreibung", () => {
    expect(ids("jochbein")).toContain("os-zygomaticum");
    expect(ids("Wangen")).toContain("os-zygomaticum");
    expect(ids("zygoma")).toContain("os-zygomaticum");
    expect(ids("schluesselbein")).toContain("clavicula");
    expect(ids("schlüsselbein")).toContain("clavicula");
    expect(ids("SCHLUSSELBEIN")).toContain("clavicula");
  });

  it("zeigt Treffer am Wortanfang zuerst", () => {
    const liste = suche(TEILE, "bein");
    const vorn = liste.findIndex(t => [t.de, t.la, t.alltag ?? ""].some(n => /(^|[\s-])bein/i.test(n)));
    const mitten = liste.findIndex(t => ![t.de, t.la, t.alltag ?? ""].some(n => /(^|[\s-])bein/i.test(n)));
    if (vorn >= 0) expect(vorn).toBeLessThan(mitten);
    expect(ids("stirn")[0]).toBe("os-frontale");
  });

  it("ohne Text alles, ohne Treffer nichts", () => {
    expect(suche(TEILE, " ")).toHaveLength(TEILE.length);
    expect(suche(TEILE, "xyzq")).toEqual([]);
  });
});
