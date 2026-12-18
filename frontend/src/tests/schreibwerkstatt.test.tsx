import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import Schreibwerkstatt from "@/components/schreibwerkstatt/Schreibwerkstatt";
import { lade, liste } from "@/lib/schreibwerkstatt/projekte";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));

beforeEach(() => localStorage.clear());

const leeresOeffnen = async () => {
  render(<Schreibwerkstatt />);
  fireEvent.click(await screen.findByRole("button", { name: /Leeres Dokument/ }));
  await screen.findByRole("toolbar", { name: "Text formatieren" });
};
const menue = (titel: string, eintrag: RegExp | string) => {
  fireEvent.click(screen.getByRole("menuitem", { name: titel }));
  fireEvent.click(screen.getByRole("menuitem", { name: eintrag }));
};

describe("schreibwerkstatt: Meine Dokumente", () => {
  it("beginnt mit der Dateiverwaltung ohne Dokumente", async () => {
    render(<Schreibwerkstatt />);
    expect(await screen.findByText(/Noch keine Dokumente/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Spielkonzept mit Gerüst/ })).toBeInTheDocument();
    expect(screen.getByLabelText("Datei von der Platte öffnen")).toBeInTheDocument();
  });

  it("ein neues Dokument öffnet das Blatt mit Menüleiste, Leiste, Gliederung und Vorlagen", async () => {
    await leeresOeffnen();
    expect(screen.getByRole("menubar")).toBeInTheDocument();
    for (const m of ["Datei", "Bearbeiten", "Einfügen", "Format", "Tabelle", "Ansicht", "Hilfe"]) expect(screen.getByRole("menuitem", { name: m })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Überschrift 1" })).toBeInTheDocument();
    expect(screen.getByLabelText("Überschrift 1: Schrift")).toBeInTheDocument();
    expect(screen.getByText(/Noch leer/)).toBeInTheDocument();
    expect(liste()).toHaveLength(1);
  });

  it("eine Änderung an der Vorlage wird automatisch im Dokument gespeichert", async () => {
    await leeresOeffnen();
    fireEvent.change(screen.getByLabelText("Überschrift 1: Schrift"), { target: { value: "georgia" } });
    await waitFor(() => expect(lade(liste()[0].id)!.stile.h1.schrift).toBe("georgia"), { timeout: 3000 });
  });

  it("Gerüst aus der Dateiverwaltung: fünf Kapitel, Markdown über das Menü Ansicht", async () => {
    render(<Schreibwerkstatt />);
    fireEvent.click(await screen.findByRole("button", { name: /Spielkonzept mit Gerüst/ }));
    expect(await screen.findByRole("button", { name: /Aufgaben im Team/ })).toBeInTheDocument();
    menue("Ansicht", /Markdown dahinter/);
    expect((screen.getByLabelText("Markdown-Text") as HTMLTextAreaElement).value).toContain("# Quellen");
  });

  it("zurück zur Dateiverwaltung zeigt das Dokument; umbenennen und löschen", async () => {
    await leeresOeffnen();
    fireEvent.change(screen.getByPlaceholderText("Titel des Dokuments"), { target: { value: "Kletterkater" } });
    fireEvent.click(screen.getByRole("button", { name: /Meine Dokumente/ }));
    expect(await screen.findByRole("button", { name: "»Kletterkater« öffnen" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "»Kletterkater« umbenennen" }));
    fireEvent.change(await screen.findByLabelText("Neuer Name"), { target: { value: "Flugkater" } });
    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    expect(await screen.findByRole("button", { name: "»Flugkater« öffnen" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "»Flugkater« löschen" }));
    fireEvent.click(await screen.findByRole("button", { name: "Löschen" }));
    await waitFor(() => expect(screen.getByText(/Noch keine Dokumente/)).toBeInTheDocument());
    expect(liste()).toHaveLength(0);
  });

  it("eine Datei von der Platte wird ein Dokument in der Dateiverwaltung", async () => {
    render(<Schreibwerkstatt />);
    const eingabe = await screen.findByLabelText("Datei von der Platte öffnen");
    const text = "---\ntitel: \"Von der Platte\"\ninhaltsverzeichnis: nein\n---\n# Kapitel\n\nText";
    const f = new File([text], "plan.md", { type: "text/markdown" });
    Object.defineProperty(f, "text", { value: () => Promise.resolve(text) });
    fireEvent.change(eingabe, { target: { files: [f] } });
    await waitFor(() => expect(liste().map(p => p.name)).toEqual(["Von der Platte"]));
  });
});

describe("schreibwerkstatt: Reiter", () => {
  it("eine Vorgabe legt den Reiter fest", () => {
    render(<Schreibwerkstatt vorgabe={{ reiter: "spick" }} />);
    expect(screen.queryByRole("button", { name: /Übungen/ })).not.toBeInTheDocument();
    expect(screen.getByText("Elemente und ihre Eigenschaften")).toBeInTheDocument();
  });

  it("die Übungen: Textelemente prüfen", () => {
    render(<Schreibwerkstatt vorgabe={{ reiter: "uebungen" }} />);
    fireEvent.click(screen.getByRole("button", { name: "Prüfen" }));
    expect(screen.getAllByText(/Noch nicht/).length).toBe(6);
  });
});
