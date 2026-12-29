import { existsSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { fundstelle, Nachweis } from "@/components/musik/Hoerprobe";
import Musik from "@/components/musik/Musik";
import { ALLE, eintrag, EPOCHEN, INSTRUMENTE, STILE } from "@/lib/musik/daten";
import { linkZiele } from "@/lib/musik/text";
import { KLASSEN, REGIONEN, SPIELARTEN, type Medium } from "@/lib/musik/typen";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));

const FREI = /^(gemeinfrei|CC0|CC BY(-SA)? \d|EFF Open Audio License)/;
const medien = ALLE.flatMap(e => ("bild" in e || "ton" in e ? [(e as { bild?: Medium }).bild, (e as { ton?: Medium }).ton] : [])).filter((m): m is Medium => !!m);

describe("Daten", () => {
  it("jede Kennung gibt es genau einmal", () => {
    expect(new Set(ALLE.map(e => e.id)).size).toBe(ALLE.length);
  });
  it("jeder Verweis führt zu einem Eintrag", () => {
    const leer = ALLE.flatMap(e => {
      const felder = Object.values(e).flatMap(w => (Array.isArray(w) ? w.map(x => (typeof x === "string" ? x : JSON.stringify(x))) : [String(w)]));
      const listen = [..."verwandt" in e ? e.verwandt : [], ..."instrumente" in e ? e.instrumente : [], ..."stile" in e ? e.stile : []];
      return [...felder.flatMap(linkZiele), ...listen].filter(id => !eintrag(id)).map(id => `${e.id} → ${id}`);
    });
    expect(leer).toEqual([]);
  });
  it("Instrumente in Richtungen und Epochen sind Instrumente, Richtungen in Epochen Richtungen", () => {
    for (const s of STILE) for (const id of s.instrumente) expect(eintrag(id)?.art, `${s.id} → ${id}`).toBe("instrument");
    for (const e of EPOCHEN) {
      for (const id of e.instrumente) expect(eintrag(id)?.art, `${e.id} → ${id}`).toBe("instrument");
      for (const id of e.stile) expect(eintrag(id)?.art, `${e.id} → ${id}`).toBe("stil");
    }
  });
  it("Klasse, Spielart, Region und Quellen sind überall gesetzt, Zeiten laufen vorwärts", () => {
    for (const i of INSTRUMENTE) { expect(KLASSEN[i.klasse], i.id).toBeTruthy(); expect(SPIELARTEN[i.spielart], i.id).toBeTruthy(); }
    for (const e of [...INSTRUMENTE, ...STILE, ...EPOCHEN]) {
      expect(e.regionen.length && e.regionen.every(r => REGIONEN[r]), e.id).toBeTruthy();
      expect(e.quellen.length, e.id).toBeGreaterThan(0);
      for (const q of e.quellen) expect(q.url, e.id).toMatch(/^https:\/\//);
    }
    for (const e of [...STILE, ...EPOCHEN]) if (e.von !== null && e.bis !== null) expect(e.bis, e.id).toBeGreaterThanOrEqual(e.von);
  });
  it("jede Region und jede Klasse kommt vor", () => {
    for (const r of Object.keys(REGIONEN)) for (const l of [INSTRUMENTE, STILE, EPOCHEN]) expect(l.some(e => e.regionen.includes(r as never)), r).toBe(true);
    for (const k of Object.keys(KLASSEN)) expect(INSTRUMENTE.some(i => i.klasse === k), k).toBe(true);
  });
  it("Bilder und Aufnahmen liegen vor und nennen Urheber, freie Lizenz und Fundstelle", () => {
    expect(medien.length).toBeGreaterThan(400);
    for (const m of medien) {
      expect(existsSync("public" + m.datei), m.datei).toBe(true);
      if (m.datei.endsWith(".webp")) expect(existsSync("public" + m.datei.replace(".webp", "-k.webp")), m.datei).toBe(true);
      expect(m.urheber.trim(), m.datei).not.toBe("");
      expect(m.lizenz, m.datei).toMatch(FREI);
      expect(m.seite, m.datei).toMatch(/^https:\/\/(commons\.wikimedia\.org|www\.library\.ucsb\.edu|freesound\.org)\//);
      expect(fundstelle(m.seite), m.datei).toBeTruthy();
    }
  });
});

describe("Oberfläche", () => {
  beforeEach(() => {
    localStorage.clear();
    window.history.replaceState(null, "", "/simulationen/musik");
    vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockReturnValue(undefined);
  });
  const fenster = () => screen.getByRole("dialog");

  it("nennt die Lizenz der Aufnahme, auch wenn das Stück selbst gemeinfrei ist", () => {
    const lizenz = Object.fromEntries(ALLE.flatMap(e => ("ton" in e && e.ton ? [[e.id, e.ton.lizenz]] : [])));
    expect(lizenz).toMatchObject({ orgel: "CC BY-SA 4.0", kastagnetten: "CC BY-SA 4.0", moderne: "CC BY-SA 2.0", oboe: "CC BY 3.0", sinfonie: "EFF Open Audio License 1.0" });
  });
  it("nennt das Archiv, aus dem eine Aufnahme wirklich stammt", () => {
    for (const [id, archiv] of [["zither", "UCSB Cylinder Audio Archive"], ["tar", "Freesound"], ["cello", "Wikimedia Commons"]] as const) {
      const m = INSTRUMENTE.find(i => i.id === id)!.ton!, { unmount } = render(<Nachweis m={m} was="Ton" />);
      expect(screen.getByRole("link", { name: archiv })).toHaveAttribute("href", m.seite);
      unmount();
    }
  });

  it("filtert nach Klang, Region und Suche", () => {
    render(<Musik />);
    expect(screen.getByRole("status")).toHaveTextContent(`${INSTRUMENTE.length} Instrumente`);
    fireEvent.click(screen.getByRole("button", { name: /Ein Fell/ }));
    expect(screen.getByRole("status")).toHaveTextContent(`${INSTRUMENTE.filter(i => i.klasse === "membrano").length} Instrumente`);
    fireEvent.click(screen.getByRole("button", { name: "Alle zeigen" }));
    fireEvent.change(screen.getByPlaceholderText(/Instrument oder Land/), { target: { value: "kora" } });
    expect(screen.getByRole("button", { name: /^Kora/ })).toBeInTheDocument();
  });

  it("öffnet Einträge ineinander, geht zurück und schließt", async () => {
    window.history.replaceState(null, "", "/simulationen/musik#kora");
    render(<Musik />);
    expect(within(fenster()).getByRole("heading", { level: 2 })).toHaveTextContent("Kora");
    fireEvent.click(within(fenster()).getAllByRole("button", { name: /Jeliya/ })[0]);
    expect(within(fenster()).getByRole("heading", { level: 2 })).toHaveTextContent(eintrag("jeliya")!.name);
    expect(window.location.hash).toBe("#jeliya");
    fireEvent.click(within(fenster()).getByRole("button", { name: "Zurück zu Kora" }));
    await waitFor(() => expect(within(fenster()).getByRole("heading", { level: 2 })).toHaveTextContent("Kora"));
    fireEvent.keyDown(fenster(), { key: "Escape" });
    await waitFor(() => expect(window.location.hash).toBe(""));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("führt vom Begriff ins Labor", async () => {
    window.history.replaceState(null, "", `/simulationen/musik#${ALLE.find(e => e.art === "begriff" && e.labor === "akkorde")!.id}`);
    render(<Musik />);
    fireEvent.click(screen.getByRole("button", { name: "Im Labor anhören" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByRole("region", { name: "Akkorde" })).toBeInTheDocument();
  });

  it("zeigt am Zeitstrahl, was gleichzeitig war", () => {
    render(<Musik />);
    fireEvent.click(screen.getByRole("button", { name: "Epochen" }));
    fireEvent.change(screen.getByRole("slider"), { target: { value: screen.getByRole("slider").getAttribute("max") } });
    expect(screen.getAllByRole("button").length).toBeGreaterThan(EPOCHEN.length);
  });
});
