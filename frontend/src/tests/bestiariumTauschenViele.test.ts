import { describe, expect, it } from "vitest";
import { KARTEN } from "@/lib/bestiarium/daten";
import { gewinnKarte, leererStand, nichtZuGeben, nichtZuNehmen, tauschenViele, TAUSCH_GEBOT_MAX, type Stand } from "@/lib/bestiarium/stand";

const zweimal = (s: Stand, id: string) => gewinnKarte(gewinnKarte(s, id, 1).stand, id, 2).stand;
const drei = KARTEN.find(k => k.sterne === 3)!.id;
const niedrig = KARTEN.filter(k => k.sterne < 3).map(k => k.id);

describe("Tauschfenster: mehrere Karten gegen mehrere", () => {
  it("jede Kopie im Gebot geht, jede erhaltene Karte kommt", () => {
    const [a, b, c, d] = niedrig;
    let s = zweimal(zweimal(leererStand(), a), b);
    expect(s.kopien).toEqual({ [a]: 1, [b]: 1 });
    s = tauschenViele(s, [a, b], [c, d]);
    expect(s.kopien).toEqual({});
    expect(s.karten[c]).toBe("getroffen");
    expect(s.karten[d]).toBe("getroffen");
  });
  it("eine schon vorhandene Karte wird zur Kopie; unterschiedlich viele Karten gehen", () => {
    const [a, b, c] = niedrig;
    let s = zweimal(gewinnKarte(leererStand(), c, 1).stand, a);
    s = tauschenViele(s, [a], [b, c]);
    expect(s.kopien).toEqual({ [c]: 1 });
    expect(s.karten[b]).toBe("getroffen");
  });
  it("ohne Kopie wird nichts abgegeben (aber angenommen)", () => {
    const [a, b] = niedrig;
    const s = tauschenViele(leererStand(), [a], [b]);
    expect(s.kopien).toEqual({});
    expect(s.karten[a]).toBeUndefined();
    expect(s.karten[b]).toBe("getroffen");
  });
  it("Dreisterne-Karten gibt es nur einmal: schon im Buch, lässt sich nicht annehmen und wird nicht zur Kopie", () => {
    const s = gewinnKarte(leererStand(), drei, 1).stand;
    expect(nichtZuNehmen(s, [drei, niedrig[0]])).toEqual([drei]);
    expect(tauschenViele(s, [], [drei]).kopien ?? {}).toEqual({});
  });
  it("nichtZuGeben nennt Karten ohne Kopie", () => {
    const [a, b] = niedrig;
    const s = zweimal(leererStand(), a);
    expect(nichtZuGeben(s, [a, b])).toEqual([b]);
  });
  it("das Gebot ist auf sechs Karten begrenzt wie am Server", () => {
    expect(TAUSCH_GEBOT_MAX).toBe(6);
  });
});
