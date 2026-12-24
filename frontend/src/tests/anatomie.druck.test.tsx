/** Arbeitsblätter der Sim »Anatomie«: gleiche Schilder wie am Bildschirm, Aufteilung auf A4, Umrissbild, PDF. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { jsPDF } from "jspdf";
import { PixelAnsicht } from "@/components/anatomie/PixelAnsicht";
import { blattBild, FAKTOR } from "@/lib/anatomie/druck/bild";
import { FUSS, layout, NUMMER, OBEN, RAND, ZEILE_MIN, type Layout, type Mass } from "@/lib/anatomie/druck/layout";
import { fuersBlatt, HOECHSTENS, marken } from "@/lib/anatomie/druck/marken";
import * as pdf from "@/lib/anatomie/druck/pdf";
import { GRUPPEN, ladeAnsicht } from "@/lib/anatomie/skelett/ansichten";
import { name, teil } from "@/lib/anatomie/teile";
import type { Klasse, PixelBild } from "@/lib/anatomie/typen";

vi.mock("@/lib/anatomie/druck/pdf", async original => {
  const echt = await original<typeof pdf>();
  return { ...echt, blattPdf: vi.fn(echt.blattPdf) };
});

const messen = new jsPDF({ unit: "mm" });
const mass: Mass = (text, pt) => messen.setFont("helvetica", "normal").setFontSize(pt).getTextWidth(text);

type P = { x: number; y: number };
const seite = (a: P, b: P, c: P) => Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
const kreuzen = (a: P, b: P, c: P, d: P) => seite(a, b, c) * seite(a, b, d) < 0 && seite(c, d, a) * seite(c, d, b) < 0;

function pruefe(p: Layout, namen: string[]) {
  expect(p.zeilen.map(z => z.nr)).toEqual(namen.map((_, i) => i + 1));
  expect(p.zeilen.map(z => z.name).sort()).toEqual([...namen].sort());
  const links = p.zeilen.filter(z => z.x0 < p.bild.x), rechts = p.zeilen.filter(z => z.x0 > p.bild.x);
  // erst die linke Spalte, dann die rechte
  expect(p.zeilen).toEqual([...links, ...rechts]);
  for (const spalte of [links, rechts]) {
    spalte.slice(1).forEach((z, i) => expect(z.y - spalte[i].y).toBeGreaterThanOrEqual(ZEILE_MIN - 1e-6));
    spalte.forEach((a, i) => spalte.slice(i + 1).forEach(b => expect(kreuzen(a.linie[1], a.linie[2], b.linie[1], b.linie[2])).toBe(false)));
  }
  for (const z of p.zeilen) {
    expect(z.x0).toBeGreaterThanOrEqual(RAND - 1e-6);
    expect(z.x1).toBeLessThanOrEqual(p.breite - RAND + 1e-6);
    expect(z.y - 5).toBeGreaterThanOrEqual(OBEN - 1.5);
    expect(z.y).toBeLessThanOrEqual(p.hoehe - FUSS);
    expect(z.x1 - z.x0 - NUMMER).toBeGreaterThanOrEqual(40 - 1e-6);
    expect(mass(z.name, z.pt)).toBeLessThanOrEqual(z.x1 - z.x0 - NUMMER);
    expect(z.pt).toBeGreaterThan(6);
  }
  expect(p.bild.x).toBeGreaterThanOrEqual(RAND);
  expect(p.bild.y).toBeGreaterThanOrEqual(OBEN - 1e-6);
  expect(p.bild.y + p.bild.h).toBeLessThanOrEqual(p.hoehe - FUSS + 1e-6);
  if (p.kasten) {
    const woerter = p.kasten.zeilen.flatMap(z => z.split("·").map(w => w.trim()));
    expect(woerter).toEqual([...namen].sort((a, b) => a.localeCompare(b, "de")));
    if (!p.kasten.extra) expect(Math.max(...p.zeilen.map(z => z.y))).toBeLessThan(p.kasten.y);
  }
}

const planFuer = (bild: PixelBild, bb: ReturnType<typeof blattBild>, klasse: Klasse, ab: number, ohne: string[] | undefined, fach: boolean) => {
  const da = fuersBlatt(marken(bild, klasse, ab, ohne)).map(m => ({ x: m.x - bb.x0, y: m.y - bb.y0, name: name(teil(m.id), fach ? "fach" : "alltag") }));
  return { p: layout(bb.breite, bb.hoehe, da, true, mass), namen: da.map(m => m.name) };
};

/** 6 × 4 Punkte, zwei Teile nebeneinander */
const nummern = [0, 0, 0, 0, 0, 0, 0, 1, 1, 2, 2, 0, 0, 1, 1, 2, 2, 0, 0, 0, 0, 0, 0, 0];
const klein: PixelBild = {
  breite: 6, hoehe: 4,
  ids: Uint16Array.from(nummern),
  teile: [{ teil: "femur" }, { teil: "tibia" }],
  // deckend, wo ein Teil ist
  farben: new Uint8ClampedArray(96).map((_, i) => (!nummern[i >> 2] ? 0 : i % 4 === 3 ? 255 : 120)),
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:image/png;base64,x");
});

describe("Aufteilung", () => {
  it("passt für jede Ansicht des Skeletts und jede Klasse aufs Blatt", async () => {
    for (const g of GRUPPEN) {
      for (const a of g.ansichten) {
        const bild = await ladeAnsicht(a.id), bb = blattBild(bild, false);
        for (const klasse of [6, 8, 10] as Klasse[]) {
          const ueber = g.id === "skelett";
          for (const fach of [false, true]) {
            const { p, namen } = planFuer(bild, bb, ueber && klasse > 8 ? 8 : klasse, ueber ? 40 : 12, a.ohne, fach);
            pruefe(p, namen);
          }
        }
      }
    }
  }, 45_000);

  it("stellt bei sehr vielen Schildern den Wortkasten auf Seite 2", () => {
    const viele = Array.from({ length: HOECHSTENS }, (_, i) => ({ x: 10 + (i % 7) * 12, y: 5 + i * 3, name: `Musculus flexor digitorum superficialis ${i}` }));
    const p = layout(100, 180, viele, true, mass);
    expect(p.kasten?.extra).toBe(true);
    expect(p.quer).toBe(false);
    pruefe(p, viele.map(m => m.name));
  });

  it("behält bei mehr als 56 Schildern die größten Teile", () => {
    const alle = Array.from({ length: 60 }, (_, i) => ({ punkte: i }));
    const da = fuersBlatt(alle);
    expect(da).toHaveLength(HOECHSTENS);
    expect(Math.min(...da.map(m => m.punkte))).toBe(60 - HOECHSTENS);
  });
});

describe("Bild fürs Blatt", () => {
  it("zeichnet den Umriss nur in Schwarz und Weiß, auch links und oben", () => {
    const { daten, breite, hoehe, x0, y0 } = blattBild(klein, true);
    expect([x0, y0, breite, hoehe]).toEqual([0, 0, 6, 4]);
    const farben = new Set<string>();
    for (let i = 0; i < daten.length; i += 4) farben.add(daten.slice(i, i + 4).join());
    expect([...farben].sort()).toEqual(["0,0,0,255", "255,255,255,255"]);
    const bei = (x: number, y: number) => daten[(y * FAKTOR * breite * FAKTOR + x * FAKTOR) * 4];
    expect([bei(0, 1), bei(1, 0), bei(2, 1), bei(1, 1)]).toEqual([0, 0, 0, 255]);
  });

  it("legt das farbige Bild auf Weiß und vergrößert ganzzahlig", () => {
    const { daten, breite, hoehe } = blattBild(klein, false);
    expect(daten).toHaveLength(breite * hoehe * FAKTOR * FAKTOR * 4);
    expect([...daten.slice(0, 4)]).toEqual([255, 255, 255, 255]);
  });
});

describe("PDF", () => {
  const blatt = { titel: "Skelett von vorn", png: "", breite: 100, hoehe: 200, umriss: false, wortkasten: true, marken: [{ x: 50, y: 30, name: "Stirnbein" }] };

  it("nennt die Dateien nach dem Titel", () => {
    expect(pdf.dateiname("Skelett von vorn", false)).toBe("Aufgaben_Skelett-von-vorn.pdf");
    expect(pdf.dateiname("Hand: Handfläche", true)).toBe("Loesungen_Hand-Handfläche.pdf");
  });

  it("trägt die Namen nur auf dem Lösungsblatt ein", async () => {
    const png = `data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC`;
    const text = async (loesung: boolean) => {
      const doc = await pdf.blattPdf({ ...blatt, png, wortkasten: false, loesung });
      // Die Seiten sind gepackt; gelesen wird, was auf die erste Seite geschrieben wurde.
      return (doc.internal as unknown as { pages: string[][] }).pages[1].join("\n");
    };
    expect(await text(false)).not.toContain("Stirnbein");
    expect(await text(true)).toContain("Stirnbein");
  });
});

describe("Am Bild", () => {
  const zeige = (bild: PixelBild, mehr: { druck?: string; stumm?: boolean; beschriftet?: boolean; klasse?: Klasse } = {}) => render(
    <PixelAnsicht ebenen={[{ id: "a", name: "a", bild }]} ebene={0} namen="alltag" klasse={10} gewaehlt={null} onWahl={() => {}}
      linse={false} beschriftet {...mehr} />,
  );

  it("hat auf dem Blatt dieselben Schilder wie auf dem Bildschirm", async () => {
    const bild = await ladeAnsicht("hand-innen");
    zeige(bild, { druck: "Hand: Handfläche" });
    const legende = within(screen.getByRole("list", { name: "Legende" })).getAllByRole("button").map(b => b.textContent!.replace(/^\d+ · /, ""));
    vi.mocked(pdf.blattPdf).mockResolvedValue({ save: vi.fn() } as unknown as jsPDF);
    fireEvent.click(screen.getByRole("button", { name: /Arbeitsblatt/ }));
    fireEvent.click(screen.getByRole("button", { name: "Umrisse zum Ausmalen" }));
    fireEvent.click(screen.getByRole("button", { name: "Lösungsblatt (PDF)" }));
    await waitFor(() => expect(pdf.blattPdf).toHaveBeenCalled());
    const [blatt] = vi.mocked(pdf.blattPdf).mock.calls[0];
    expect(blatt.marken.map(m => m.name).sort()).toEqual(legende.sort());
    expect(blatt).toMatchObject({ titel: "Hand: Handfläche", umriss: true, loesung: true, wortkasten: false });
  });

  it("bietet das Blatt auch ohne Beschriftung an, aber nie im Spiel", () => {
    const { unmount } = zeige(klein, { druck: "Bein", beschriftet: false });
    expect(screen.getByRole("button", { name: /Arbeitsblatt/ })).toBeInTheDocument();
    unmount();
    zeige(klein, { druck: "Bein", stumm: true });
    expect(screen.queryByRole("button", { name: /Arbeitsblatt/ })).toBeNull();
  });

  it("sagt, wenn es für die Klasse nichts zu beschriften gibt", async () => {
    zeige(await ladeAnsicht("hand-innen"), { druck: "Hand", klasse: 6 });
    fireEvent.click(screen.getByRole("button", { name: /Arbeitsblatt/ }));
    expect(screen.getByRole("button", { name: "Aufgabenblatt (PDF)" })).toBeDisabled();
  });
});
