/** Reiter »Skelett« der Sim »Anatomie«: Ansichten wechseln, aus der Liste springen, Spiel je Region. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Einstellungen } from "@/components/anatomie/Einstellungen";
import Aufbau from "@/components/anatomie/skelett/Aufbau";
import Finden from "@/components/anatomie/skelett/Finden";
import { SimMelden } from "@/hooks/useSimStand";
import * as ansichten from "@/lib/anatomie/skelett/ansichten";
import type { Klasse } from "@/lib/anatomie/typen";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));
vi.mock("@/lib/anatomie/skelett/ansichten", async original => {
  const echt = await original<typeof ansichten>();
  return { ...echt, ladeAnsicht: vi.fn(echt.ladeAnsicht) };
});

const melden = { geloest: vi.fn(), gespielt: vi.fn(), erkundet: vi.fn() };
const zeige = (blatt: React.ReactNode, klasse: Klasse = 6) => render(
  <SimMelden.Provider value={melden}>
    <Einstellungen.Provider value={{ namen: "alltag", klasse }}>{blatt}</Einstellungen.Provider>
  </SimMelden.Provider>,
);
const an = (name: string | RegExp) => screen.getByRole("button", { name }).getAttribute("aria-pressed") === "true";
const bildDa = () => screen.findByRole("application");
/** Eintrag der Liste, über die Suche gefunden */
function waehle(text: string, name: RegExp) {
  const feld = screen.getByLabelText("Teil suchen");
  fireEvent.change(feld, { target: { value: text } });
  const liste = feld.closest("div.card") as HTMLElement;
  fireEvent.click(within(liste).getByRole("button", { name }));
}

beforeEach(() => {
  vi.clearAllMocks();
  Element.prototype.scrollIntoView = vi.fn(); // fehlt in jsdom
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});

describe("Skelett", () => {
  it("beginnt mit dem ganzen Skelett von vorn und nennt die Quelle", async () => {
    zeige(<Aufbau />);
    expect(screen.getByText("Das Skelett wird geladen …")).toBeInTheDocument();
    await bildDa();
    expect(an("Ganzes Skelett") && an("von vorn")).toBe(true);
    expect(screen.getByText(/BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4\.0 International/)).toBeInTheDocument();
  });

  it("springt aus der Liste zu der Ansicht, die den Knochen zeigt", async () => {
    zeige(<Aufbau />);
    await bildDa();
    waehle("Mondbein", /Mondbein/);
    await waitFor(() => expect(an("Hand")).toBe(true));
    expect(await screen.findByText(/Gewählt: Mondbein\./)).toBeInTheDocument();
    waehle("Zungenbein", /Zungenbein/);
    await waitFor(() => expect(an("Hals")).toBe(true));
    expect(melden.erkundet).toHaveBeenLastCalledWith("Angesehen: Zungenbein", "teile");
  });

  it("beschriftet am ganzen Skelett nur größere Knochen, in der Nahansicht alle der Klasse", async () => {
    zeige(<Aufbau />, 10);
    await bildDa();
    const zahl = () => within(screen.getByRole("list", { name: "Legende" })).getAllByRole("button").length;
    expect(zahl()).toBeLessThanOrEqual(40);
    // Von vorn sieht man das Hinterhauptbein nur durch den offenen Mund.
    expect(within(screen.getByRole("list", { name: "Legende" })).queryByRole("button", { name: /Hinterhauptbein/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Hand" }));
    await screen.findByText(/Blick auf die Handfläche/);
    expect(zahl()).toBe(27);
  });

  it("beschriftet Zähne nur in ihren eigenen Ansichten und zählt sie nicht als Knochen", async () => {
    zeige(<Aufbau />);
    await bildDa();
    const legende = () => within(screen.getByRole("list", { name: "Legende" }));
    fireEvent.click(screen.getByRole("button", { name: "Schädel" }));
    await screen.findByText(/Die Zähne sind unter »Zähne« beschriftet/);
    expect(legende().queryByRole("button", { name: /zahn/ })).toBeNull();
    waehle("2. Backenzahn oben", /2\. Backenzahn oben/);
    await waitFor(() => expect(an("Zähne")).toBe(true));
    await screen.findByText(/Blick von unten auf die Kauflächen/);
    expect(legende().getAllByRole("button", { name: /zahn oben/ })).toHaveLength(7);
    expect(screen.getByText("Auf beiden Seiten")).toBeInTheDocument();
  });

  it("sagt, wenn für die Klasse nichts beschriftet ist", async () => {
    zeige(<Aufbau />);
    await bildDa();
    fireEvent.click(screen.getByRole("button", { name: "Hand" }));
    expect(await screen.findByText(/Für Klasse 6 ist hier nichts beschriftet/)).toBeInTheDocument();
  });

  it("bleibt bei der Ansicht, wenn der Knochen schon zu sehen ist", async () => {
    zeige(<Aufbau />);
    await bildDa();
    waehle("Femur", /Oberschenkelknochen/);
    expect(an("Ganzes Skelett")).toBe(true);
    // Beim Wechsel zum Schädel ist er nicht mehr im Bild, die Auswahl fällt weg.
    fireEvent.click(screen.getByRole("button", { name: "Schädel" }));
    expect(screen.getByText("Tippe ein Teil an oder wähle es in der Liste.")).toBeInTheDocument();
  });

  it("holt das Bild zurück, wenn es beim Wählen aus der Liste oben aus dem Fenster gerutscht ist", async () => {
    const scrollen = vi.mocked(Element.prototype.scrollIntoView);
    zeige(<Aufbau />);
    await bildDa();
    const ort = vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({ bottom: 700 } as DOMRect);
    waehle("Femur", /Oberschenkelknochen/);
    expect(scrollen).not.toHaveBeenCalled();
    ort.mockReturnValue({ bottom: -400 } as DOMRect);
    waehle("Femur", /Oberschenkelknochen/);
    expect(scrollen).toHaveBeenCalledOnce();
    // Mit Wechsel der Ansicht: erst, wenn das neue Bild steht.
    waehle("Mondbein", /Mondbein/);
    expect(scrollen).toHaveBeenCalledOnce();
    await screen.findByText(/Blick auf die Handfläche/);
    await waitFor(() => expect(scrollen).toHaveBeenCalledTimes(2));
    ort.mockRestore();
  });

  it("schickt bei den Gehörknöchelchen zum Ohr", async () => {
    zeige(<Aufbau />);
    await bildDa();
    waehle("Steigbügel", /Steigbügel/);
    expect(screen.getByText(/Er liegt im Mittelohr/)).toBeInTheDocument();
    expect(an("Ganzes Skelett")).toBe(true);
  });

  it("bietet nach einem Ladefehler einen neuen Versuch an", async () => {
    vi.mocked(ansichten.ladeAnsicht).mockRejectedValueOnce(new Error("kein Netz"));
    zeige(<Aufbau />);
    fireEvent.click(await screen.findByRole("button", { name: "Nochmal versuchen" }));
    await bildDa();
  });
});

describe("Finde es! am Skelett", () => {
  it("bietet in Klasse 6 nur Regionen mit genug beschrifteten Knochen an", async () => {
    zeige(<Finden />);
    await bildDa();
    expect(screen.queryByRole("button", { name: "Hand" })).not.toBeInTheDocument();
    expect(screen.getByText("Für höhere Klassen kommen Regionen dazu.")).toBeInTheDocument();
  });

  it("fragt beim Schädel nicht nach Zähnen", async () => {
    const { kandidaten } = await import("@/lib/anatomie/finden");
    const schaedel = ansichten.GRUPPEN.find(g => g.id === "schaedel")!;
    const schichten = await Promise.all(schaedel.ansichten.map(async a => ({ bild: await ansichten.ladeAnsicht(a.id), ohne: a.ohne })));
    const gefragt = kandidaten(schichten, 10).map(f => f.teil);
    expect(gefragt).toContain("os-frontale");
    expect(gefragt.filter(id => id.startsWith("dens-"))).toEqual([]);
  });

  it("fragt in Klasse 10 nach den Knochen der gewählten Region", async () => {
    zeige(<Finden />, 10);
    await bildDa();
    fireEvent.click(screen.getByRole("button", { name: "Hand" }));
    await waitFor(() => expect(ansichten.ladeAnsicht).toHaveBeenCalledWith("hand-ruecken"));
    await bildDa();
    const { KNOCHEN } = await import("@/lib/anatomie/knochen");
    const gefragt = (await screen.findByRole("heading")).textContent!.replace("Finde:", "");
    expect(KNOCHEN.find(k => k.de === gefragt)?.region).toBe("hand");
  });
});
