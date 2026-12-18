// Lexi merkt selbst, was an einer Sim verstellt wird: Kennung aus Beschriftung, nur Steuerungen, nur im Inhalt.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";

vi.mock("next/navigation", () => ({ usePathname: () => "/simulationen/vulkan" }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: { user_type: "student", role: "student" }, ready: true }) }));
vi.mock("@/lib/api", () => ({ api: { wiki: { zumFeature: vi.fn(async () => { throw new Error("404"); }), lesen: vi.fn() } } }));
vi.mock("@/lib/featureHelp", () => ({ hilfeZu: () => undefined }));
vi.mock("@/module/lexi.gen", () => ({
  LEXI_LADEN: {
    vulkan: async () => ({
      default: {
        rundgaenge: [{
          id: "regler", titel: "Reglerrundgang",
          schritte: [
            { id: "eins", text: "Stell die Qualität ein.", bei: "geaendert:qualitaet" },
            { id: "zwei", text: "Danach das Format.", bei: "geaendert:format" },
            { id: "drei", text: "Fertig." },
          ],
        }],
      },
    }),
  },
}));

import { BegleiterinProvider, useBegleiterin } from "@/contexts/BegleiterinContext";
import { Begleiterin } from "@/components/begleiterin/Begleiterin";
import { BEDENKZEIT_MS, hoereAufAenderungen, kennungAusText, kennungVon, steuerungArt } from "@/lib/lexi/aenderung";
import { pruefeLexi } from "@/lib/lexi/rundgang";

function Steuerungen() {
  const [q, setQ] = useState(50);
  return (
    <main>
      <label>Qualität = <strong>{q}</strong> <input type="range" value={q} onChange={e => setQ(+e.target.value)} /></label>
      <label>Format <select defaultValue="png"><option value="png">PNG</option><option value="jpg">JPG</option></select></label>
      <label>Gitter zeigen <input type="checkbox" /></label>
      <input type="range" aria-label="Größe der Pixel" />
      <input type="range" data-lexi="farbtiefe" aria-label="Egal" />
      <div data-lexi="aus"><input type="range" aria-label="Geheim" /></div>
      <input type="text" aria-label="Name" />
      <input type="number" aria-label="Zahl" />
      <input type="range" />
    </main>
  );
}

const gewaehlt = (name: string | RegExp) => screen.getByLabelText(name);

describe("Kennung einer Steuerung", () => {
  beforeEach(() => { document.body.innerHTML = ""; });

  it("macht aus Text eine Kennung: klein, Umlaute ausgeschrieben, Bindestriche, höchstens 40 Zeichen", () => {
    expect(kennungAusText("Größe der Pixel")).toBe("groesse-der-pixel");
    expect(kennungAusText("JPG/WebP-Qualität")).toBe("jpg-webp-qualitaet");
    expect(kennungAusText("Éclair")).toBe("eclair");
    expect(kennungAusText("   ")).toBeNull();
    expect(kennungAusText("a".repeat(60))).toHaveLength(40);
    expect(kennungAusText("x".repeat(39) + " y")).not.toMatch(/-$/);
  });

  it("nimmt data-lexi, dann aria-label, dann die Beschriftung ohne den Wert", () => {
    render(<Steuerungen />);
    expect(kennungVon(gewaehlt("Größe der Pixel") as HTMLInputElement)).toBe("groesse-der-pixel");
    expect(kennungVon(gewaehlt("Egal") as HTMLInputElement)).toBe("farbtiefe");
    expect(kennungVon(screen.getByRole("slider", { name: /Qualität/ }) as HTMLInputElement)).toBe("qualitaet");
    expect(kennungVon(screen.getByRole("combobox") as HTMLSelectElement)).toBe("format");
    expect(kennungVon(screen.getByRole("checkbox") as HTMLInputElement)).toBe("gitter-zeigen");
  });

  it("bleibt bei bewegtem Wert gleich (Beschriftung mit »= 50« wird zu »= 51«)", () => {
    render(<Steuerungen />);
    const regler = screen.getByRole("slider", { name: /Qualität/ }) as HTMLInputElement;
    const vorher = kennungVon(regler);
    fireEvent.change(regler, { target: { value: "51" } });
    expect(kennungVon(regler)).toBe(vorher);
  });

  it("liefert nichts ohne stabilen Namen oder bei data-lexi=aus", () => {
    render(<Steuerungen />);
    expect(kennungVon(gewaehlt("Geheim") as HTMLInputElement)).toBeNull();
    const ohne = document.querySelectorAll("input[type=range]");
    expect(kennungVon(ohne[ohne.length - 1] as HTMLInputElement)).toBeNull();
  });

  it("nimmt bei Radiogruppen den Gruppennamen, nicht die einzelne Option", () => {
    render(<main><label>PNG <input type="radio" name="Dateiformat" /></label><label>JPG <input type="radio" name="Dateiformat" /></label></main>);
    const [a, b] = screen.getAllByRole("radio") as HTMLInputElement[];
    expect(kennungVon(a)).toBe("dateiformat");
    expect(kennungVon(b)).toBe("dateiformat");
  });

  it("kennt nur Regler, Auswahl, Schalter und Farbe, nie Text oder Zahlen", () => {
    render(<Steuerungen />);
    expect(steuerungArt(gewaehlt("Name"))).toBeNull();
    expect(steuerungArt(gewaehlt("Zahl"))).toBeNull();
    expect(steuerungArt(screen.getByRole("combobox"))).toBe("auswahl");
    expect(steuerungArt(screen.getByRole("checkbox"))).toBe("schalter");
    expect(steuerungArt(gewaehlt("Größe der Pixel"))).toBe("regler");
    expect(steuerungArt(null)).toBeNull();
  });
});

describe("hoereAufAenderungen", () => {
  beforeEach(() => { vi.useFakeTimers(); document.body.innerHTML = ""; });
  afterEach(() => { vi.useRealTimers(); });

  it("meldet nach der Bedenkzeit einmal je Kennung, auch bei vielen Änderungen hintereinander", () => {
    render(<Steuerungen />);
    const bei = vi.fn();
    const ab = hoereAufAenderungen(document, bei);
    const r = gewaehlt("Größe der Pixel");
    for (const v of ["1", "2", "3"]) fireEvent.change(r, { target: { value: v } });
    expect(bei).not.toHaveBeenCalled();
    vi.advanceTimersByTime(BEDENKZEIT_MS);
    expect(bei).toHaveBeenCalledTimes(1);
    expect(bei).toHaveBeenCalledWith("groesse-der-pixel", "regler");
    ab();
  });

  it("meldet nichts für Textfelder, ausgeschaltete Bereiche und Dinge außerhalb des Inhalts", () => {
    render(<><Steuerungen /><aside><input type="range" aria-label="Seitenleiste" /></aside></>);
    const bei = vi.fn();
    const ab = hoereAufAenderungen(document, bei);
    fireEvent.change(gewaehlt("Name"), { target: { value: "Anna" } });
    fireEvent.change(gewaehlt("Zahl"), { target: { value: "5" } });
    fireEvent.change(gewaehlt("Geheim"), { target: { value: "5" } });
    fireEvent.change(gewaehlt("Seitenleiste"), { target: { value: "5" } });
    vi.advanceTimersByTime(BEDENKZEIT_MS * 2);
    expect(bei).not.toHaveBeenCalled();
    ab();
  });

  it("meldet nach dem Abmelden nichts mehr, auch nicht, was noch wartete", () => {
    render(<Steuerungen />);
    const bei = vi.fn();
    const ab = hoereAufAenderungen(document, bei);
    fireEvent.change(gewaehlt("Größe der Pixel"), { target: { value: "9" } });
    ab();
    vi.advanceTimersByTime(BEDENKZEIT_MS * 2);
    fireEvent.change(gewaehlt("Größe der Pixel"), { target: { value: "8" } });
    vi.advanceTimersByTime(BEDENKZEIT_MS * 2);
    expect(bei).not.toHaveBeenCalled();
  });
});

describe("Rundgang-Schema", () => {
  it("lässt geaendert:<kennung> als bei zu, aber keine anderen Arten", () => {
    const d = (bei: string) => ({ rundgaenge: [{ id: "r", titel: "R", schritte: [{ id: "a", text: "Text.", bei }] }] });
    expect(pruefeLexi(d("geaendert:qualitaet")).fehler).toEqual([]);
    for (const bei of ["geaendert:", "geaendert:a b", "veraendert:x", "geaendert:<x>"]) {
      expect(pruefeLexi(d(bei)).fehler.length, bei).toBeGreaterThan(0);
    }
  });
});

describe("Lexi und verstellte Regler", () => {
  beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });

  function Hoerer({ namen }: { namen: string[] }) {
    const { hoereEreignisse } = useBegleiterin();
    useEffect(() => hoereEreignisse(n => { namen.push(n); }), [hoereEreignisse, namen]);
    return null;
  }

  function aufbauen(namen: string[] = []) {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <BegleiterinProvider><Steuerungen /><Hoerer namen={namen} /><Begleiterin /></BegleiterinProvider>
      </QueryClientProvider>,
    );
    return namen;
  }

  const warte = () => act(async () => { await new Promise(r => setTimeout(r, BEDENKZEIT_MS + 50)); });

  it("meldet verstellte Regler, Auswahlfelder und Schalter als geaendert:<kennung>", async () => {
    const namen = aufbauen();
    fireEvent.change(gewaehlt("Größe der Pixel"), { target: { value: "7" } });
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "jpg" } });
    fireEvent.click(screen.getByRole("checkbox"));
    await warte();
    expect(namen.sort()).toEqual(["geaendert:format", "geaendert:gitter-zeigen", "geaendert:groesse-der-pixel"]);
  });

  it("meldet nichts, wenn Lexi aus ist", async () => {
    localStorage.setItem("hp_begleiterin", "0");
    const namen = aufbauen();
    await act(async () => {});
    fireEvent.change(gewaehlt("Größe der Pixel"), { target: { value: "7" } });
    await warte();
    expect(namen).toEqual([]);
  });

  it("ein Rundgang-Schritt mit bei=geaendert:… geht weiter, wenn man den Regler loslässt (nur mit »⚡ Weiter, wenn ich etwas tue«)", async () => {
    aufbauen();
    fireEvent.click(await screen.findByRole("button", { name: /Lexi: Hilfe öffnen/ }));
    fireEvent.click(await screen.findByRole("button", { name: /Reglerrundgang/ }));
    expect(screen.getByText("Stell die Qualität ein.")).toBeTruthy();

    fireEvent.change(screen.getByRole("slider", { name: /Qualität/ }), { target: { value: "70" } });
    await warte();
    expect(screen.getByText("Stell die Qualität ein.")).toBeTruthy(); // Schalter aus: kein Selbstlauf

    fireEvent.click(screen.getByRole("button", { name: /Weiter, wenn ich etwas tue/ }));
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "jpg" } }); // falscher Regler
    await warte();
    expect(screen.getByText("Stell die Qualität ein.")).toBeTruthy();
    fireEvent.change(screen.getByRole("slider", { name: /Qualität/ }), { target: { value: "80" } });
    await warte();
    expect(screen.getByText("Danach das Format.")).toBeTruthy();
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "png" } });
    await warte();
    expect(screen.getByText("Fertig.")).toBeTruthy();
  });

  it("zwei Ereignisse im selben Takt gehen nicht verloren", () => {
    const namen: string[] = [];
    function Sim() {
      const { meldeEreignis } = useBegleiterin();
      return <button onClick={() => { meldeEreignis("geloest:a"); meldeEreignis("geloest:b"); }}>los</button>;
    }
    render(<BegleiterinProvider><Hoerer namen={namen} /><Sim /></BegleiterinProvider>);
    fireEvent.click(screen.getByRole("button", { name: "los" }));
    expect(namen).toEqual(["geloest:a", "geloest:b"]);
  });
});
