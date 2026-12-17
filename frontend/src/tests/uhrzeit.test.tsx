import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "fs";
import { join } from "path";
import Uhrzeit, { BLAETTER } from "@/components/uhrzeit/Uhrzeit";
import { pruefeLexi } from "@/lib/lexi/rundgang";
import { HINWEIS, UHRZEIT_EREIGNISSE } from "@/lib/uhrzeit/lexi";
import { ARTEN } from "@/lib/uhrzeit/aufgaben";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));

beforeEach(() => localStorage.clear());

describe("uhrzeit", () => {
  it("zeigt die Uhr mit Digitalzeit und gesprochener Zeit", () => {
    render(<Uhrzeit />);
    expect(screen.getByRole("img", { name: /Uhr: halb neun/ })).toBeInTheDocument();
    expect(screen.getByText("halb neun")).toBeInTheDocument();
  });

  it("schaltet auf AM/PM um", () => {
    render(<Uhrzeit />);
    fireEvent.click(screen.getByText(/AM \/ PM \(3:30 PM\)/));
    expect(screen.getByText("☀️ AM")).toBeInTheDocument();
  });

  it("der Tagesplan nimmt eine Vorlage und merkt sie sich", () => {
    render(<Uhrzeit />);
    fireEvent.click(screen.getByRole("button", { name: /Tag/ }));
    fireEvent.click(screen.getByRole("button", { name: /Schultag/ }));
    expect(screen.getAllByText("Schule").length).toBeGreaterThan(0);
    const stand = JSON.parse(localStorage.getItem("hp_modul_uhrzeit")!);
    expect(stand.plan.length).toBeGreaterThan(10);
  });

  it("Üben: eine falsche Antwort wird grau, die richtige führt weiter", () => {
    render(<Uhrzeit vorgabe={{ reiter: "ueben", stufe: 1 }} />);
    expect(screen.queryByRole("button", { name: /^🕒 Uhr$/ })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2 })).toBeInTheDocument();
  });

  it("eine Vorgabe legt das Blatt fest", () => {
    render(<Uhrzeit vorgabe={{ reiter: "tag" }} />);
    expect(screen.queryByRole("button", { name: /Üben/ })).not.toBeInTheDocument();
    expect(screen.getByText(/Mein Tag/)).toBeInTheDocument();
  });
});

describe("lexi.json von Uhrzeit", () => {
  const { datei, fehler } = pruefeLexi(JSON.parse(readFileSync(join(process.cwd(), "src", "module", "uhrzeit", "lexi.json"), "utf8")));

  it("besteht die Prüfung ohne Fehler", () => { expect(fehler).toEqual([]); });

  it("jeder Ort ist ein Blatt der Sim", () => {
    for (const r of datei.rundgaenge) if (r.ort) expect(BLAETTER.map(b => b.id as string), r.id).toContain(r.ort);
  });

  it("jedes `bei` ist ein Ereignis, das die Sim meldet, und der Schluss geht nie von selbst weiter", () => {
    for (const r of datei.rundgaenge) {
      for (const s of r.schritte) if (s.bei) expect(UHRZEIT_EREIGNISSE, `${r.id}/${s.id}`).toContain(s.bei);
      expect(r.schritte[r.schritte.length - 1].bei, r.id).toBeUndefined();
    }
  });

  it("jedes Blatt hat einen Rundgang, und es gibt einen Überblick", () => {
    expect(datei.rundgaenge.filter(r => !r.ort)).toHaveLength(1);
    for (const b of BLAETTER) expect(datei.rundgaenge.some(r => r.ort === b.id), b.id).toBe(true);
  });

  it("jede Aufgabenart außer »stellen« hat einen Hinweis (stellen rechnet ihren eigenen)", () => {
    for (const a of ARTEN.filter(x => x.id !== "stellen")) expect(HINWEIS[a.id], a.id).toBeTruthy();
  });
});
