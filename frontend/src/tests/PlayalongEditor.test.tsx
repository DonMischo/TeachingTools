import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type { Stueck } from "@/lib/playalong/typen";

vi.mock("@/lib/playalong/klang", async (orig) => {
  const echt = await orig<typeof import("@/lib/playalong/klang")>();
  class Stumm {
    ctx = {};
    handVersatz = 0;
    setze() {}
    mische() {}
    vorhoeren() {}
    wecken() { return Promise.resolve(); }
    zu() {}
  }
  return { ...echt, Taktgeber: Stumm };
});

import { Editor } from "@/components/playalong/Editor";

const leer = (): Stueck => ({
  titel: "Probe", tempo: 100, zaehler: 4, raster: 2, takte: 4, groove: "aus",
  teile: [{ name: "A", ab: 0 }],
  stimmen: [{ id: "s1", name: "Klatschen", art: "koerper", stufe: 1, noten: [] }],
});

function zeile(container: HTMLElement) {
  return container.querySelector(".cursor-crosshair") as HTMLDivElement;
}

describe("Play-Along-Editor", () => {
  it("setzt mit einem Klick ein Zeichen und nimmt es mit dem zweiten weg", async () => {
    const speichern = vi.fn();
    const { container } = render(<Editor start={leer()} onSpeichern={speichern} onAbbrechen={() => {}} />);
    // jsdom: Zeile beginnt bei x = 0, eine Zelle ist 26 px breit → Schritt 2
    fireEvent.click(zeile(container), { clientX: 60 });
    expect(zeile(container).querySelectorAll('[title="Klatschen"]')).toHaveLength(1);

    fireEvent.click(screen.getByText("💾 Speichern"));
    await vi.waitFor(() => expect(speichern).toHaveBeenCalled());
    expect(speichern.mock.calls[0][0].stimmen[0].noten).toEqual([[2, "kl", 1]]);

    fireEvent.click(zeile(container), { clientX: 60 });
    expect(zeile(container).querySelectorAll('[title="Klatschen"]')).toHaveLength(0);
  });

  it("wiederholt einen markierten Takt bis zum Ende", async () => {
    const speichern = vi.fn();
    const { container } = render(<Editor start={leer()} onSpeichern={speichern} onAbbrechen={() => {}} />);
    fireEvent.click(screen.getByText("Stampfen"));
    fireEvent.click(zeile(container), { clientX: 5 });
    // Takt 1 markieren (Kopfzeile), dann wiederholen
    fireEvent.click(container.querySelector("button b")!.closest("button")!);
    fireEvent.click(screen.getByText("🔁 Markierte Takte bis zum Ende wiederholen"));
    fireEvent.click(screen.getByText("💾 Speichern"));
    await vi.waitFor(() => expect(speichern).toHaveBeenCalled());
    expect(speichern.mock.calls[0][0].stimmen[0].noten).toEqual([[0, "st", 1], [8, "st", 1], [16, "st", 1], [24, "st", 1]]);
  });

  it("verlangt einen Titel", async () => {
    const speichern = vi.fn();
    render(<Editor start={{ ...leer(), titel: "" }} onSpeichern={speichern} onAbbrechen={() => {}} />);
    fireEvent.click(screen.getByText("💾 Speichern"));
    expect(await screen.findByText("Das Stück braucht einen Titel.")).toBeTruthy();
    expect(speichern).not.toHaveBeenCalled();
  });
});
