import { describe, it, expect } from "vitest";
import { KARTEN } from "@/lib/bestiarium/daten";
import { DINGE } from "@/lib/bestiarium/gegenstaende";
import { vomKonto } from "@/lib/bestiarium/speicher";
import { leererStand, type Stand } from "@/lib/bestiarium/stand";
import { MODUL } from "@/module/register";

const [a, b] = KARTEN.map(k => k.id);
const [ding, ding2] = Object.keys(DINGE);
const jetzt = 1_800_000_000_000;

// Required<Stand>: ein neues Feld im Stand fällt hier beim Typprüfen auf.
const voll: Required<Stand> = {
  v: 1,
  karten: { [a]: "studiert", [b]: "getroffen" },
  tasche: [ding, ding2, ding],
  aufgehoben: ["r:1"],
  holz: { "r:2": jetzt },
  region: leererStand().region,
  intro: true,
  startkarten: true,
  deck: [a, b],
  favoriten: [a],
  hueter: ["europa"],
  ort: "stadt",
  steine: ["europa"],
  taler: 12,
  ausruestung: [ding2],
  begleiter: a,
  platz: { ort: "stadt", p: [3, 4] },
  siege: 5,
  mimikSchatz: 7,
  geschmiedet: 1,
  arenaSiege: 2,
  pruefungV: 1,
  arenaPause: { 1: jetzt },
  nacht: true,
  nachtNr: 4,
  zeitVersatz: 60_000,
  schwer: true,
  fackelAus: true,
  reiseAus: ["seil"],
  gefertigt: ["rezept"],
  erfolge: { erstes: jetzt },
  geruechtBis: jetzt,
  lauf: [1, 0, 1],
  erschoepft: [a],
  trainerLeicht: ["t:1"],
  lager: { ort: "europa", p: [1, 2] },
  dunkel: ["haus"],
  fensterAuf: ["haus"],
  ereignisse: { fest: 3 },
  truhen: ["stadt:1"],
  entdeckt: { europa: ["0,0", "1,0"] },
  gesichtet: { [a]: { ort: "europa", p: [5, 5] } },
  mimiken: ["europa:truhe1"],
  begegnet: { [a]: jetzt },
  kopien: { [b]: 2 },
  trainer: ["europa:1"],
  grosse: [a],
  siegeStark: 3,
  haeuser: { haus: jetzt },
  standortPause: { "europa:1": jetzt },
  gemeldet: { stufe: 2, limit: 20 },
  hinweisZeit: { "stadt:x": jetzt },
  erschienen: { [b]: 3 },
  gesucht: { "europa:1": { zeit: jetzt, mal: 2 } },
  ritual: { "europa:2": { zeit: jetzt, mal: 1 } },
  vorlagen: [{ name: "Wald", karten: [a, b] }],
  verlies: { key: "europa:9", raum: 2, verbraucht: [a], deck: [a, b], stufe: 1, funde: [0], besiegt: [1], wach: { 0: 1 } },
  verliese: { "europa:9": { zeit: jetzt, mal: 1 } },
};

const rundreise = (s: unknown) => vomKonto(JSON.parse(JSON.stringify(s)));

describe("Bestiarium: Stand aus dem Konto", () => {
  it("jedes Feld übersteht die Reise, auch der Gang durchs Verlies", () => {
    expect(rundreise(voll)).toEqual(voll);
  });

  it("ein frischer Stand bleibt frisch", () => {
    // die Prüfung ergänzt höchstens leere Grundwerte
    expect(rundreise(leererStand())).toMatchObject(JSON.parse(JSON.stringify(leererStand())) as object);
  });

  it("Unbrauchbares wird nicht übernommen, ein kaputter Gang fällt weg", () => {
    expect(rundreise({ irgendwas: 1 })).toBeNull();
    expect(rundreise(7)).toBeNull();
    expect(rundreise({ ...voll, verlies: { key: 1 } })?.verlies).toBeUndefined();
  });

  it("wandert mit dem Konto unter dem bisherigen Schlüssel", () => {
    expect(MODUL.bestiarium.speicher).toEqual({ maxKB: 512, basis: "hp_bestiarium" });
  });
});
