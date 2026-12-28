import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import Satt from "@/components/satt/Satt";
import { nachricht } from "@/components/satt/Handy";
import { entzerre } from "@/components/satt/Rueckblick";
import { ARTEN, type Art, type Buehne, type Ich, type Stand, type Wesen } from "@/lib/satt/live";
import { figuren, ZAHL } from "@/lib/satt/szene";

const mock = vi.hoisted(() => ({
  zugang: undefined as undefined | { code: string; token: string | null },
  senden: vi.fn(), gespielt: vi.fn(),
  onMessage: null as null | ((n: unknown) => void),
}));
vi.mock("@/hooks/useLiveZugang", () => ({ useLiveZugang: () => mock.zugang }));
vi.mock("@/hooks/useSimStand", () => {
  const melden = { gespielt: mock.gespielt };
  return { useStandMelden: () => ({ melden }) };
});
vi.mock("@/hooks/useLiveSocket", () => ({
  useLiveSocket: (_p: string | null, onMessage: (n: unknown) => void) => { mock.onMessage = onMessage; return { send: mock.senden, connected: true }; },
}));

const stand = (mehr: Partial<Stand> = {}): Stand => ({ ...(Object.fromEntries(ARTEN.map(a => [a, 100])) as Stand), ...mehr });
const kopf = { phase: "wahl" as const, pause: false, rest: 18, spieler: 5, jahre: 16, jahr: 2, runde: "wald" as const, raus: null };
const hase: Wesen = { art: "hase", wert: 134, vorher: 120, wahl: null, lieber: 0, geholt: 0.18, satt: 0.6, wurzel: 0, nahrung: [{ art: "gras", wert: 40 }, { art: "brombeere", wert: 110 }], war: null, wette: null };
const ich: Ich = { typ: "ich", ...kopf, ich: hase };
const buehne: Buehne = { typ: "buehne", ...kopf, wald: { stand: stand({ maus: 0 }), pilze: 2, duerre: false }, fertig: 3, von: 5 };
const speise = (...n: unknown[]) => act(() => { n.forEach(x => mock.onMessage!(x)); });

beforeEach(() => { mock.zugang = { code: "ABCD", token: null }; mock.senden.mockClear(); mock.gespielt.mockClear(); });

describe("SATT", () => {
  it("erklärt ohne Sitzung, wie es losgeht", () => {
    mock.zugang = undefined;
    render(<Satt />);
    expect(screen.getByText("Dafür braucht ihr eine Sitzung")).toBeInTheDocument();
  });

  it("schickt Wahl und Vorliebe", () => {
    render(<Satt />);
    speise(ich);
    fireEvent.click(screen.getByRole("button", { name: /Vollfressen/ }));
    fireEvent.click(screen.getByRole("button", { name: "Brombeere" }));
    expect(mock.senden.mock.calls).toEqual([[{ typ: "wahl", wahl: 2 }], [{ typ: "lieber", lieber: 2 }]]);
  });

  it("sagt, wie viel geholt wurde, aber nicht von wem", () => {
    render(<Satt />);
    speise(ich);
    expect(screen.getByText(/Etwas hat 18 % von deinem Bestand geholt/)).toBeInTheDocument();
    expect(screen.queryByText(/Fuchs|Luchs/)).not.toBeInTheDocument();
  });

  it("sperrt die Wahl, während gedruckt wird", () => {
    render(<Satt />);
    speise({ ...ich, phase: "druck" });
    expect(screen.getByRole("button", { name: /Knabbern/ })).toBeDisabled();
  });

  it("gibt dem Pilz die drei Pflanzen und keine Nahrung", () => {
    render(<Satt />);
    speise({ ...ich, ich: { ...hase, art: "pilz", wert: 0, nahrung: [], war: "hase" } });
    fireEvent.click(screen.getByRole("button", { name: /Für die Buche/ }));
    expect(mock.senden).toHaveBeenCalledWith({ typ: "wahl", wahl: 2 });
    expect(screen.getByText(/Dein Bestand \(Hase\) hat das Jahr nicht überlebt/)).toBeInTheDocument();
  });

  it("lässt auf alle Arten wetten außer der fehlenden", () => {
    render(<Satt />);
    speise({ ...ich, phase: "wette", raus: "maus", runde: "fehlt" });
    expect(screen.getByText(/Die Mäuse sind weg/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Maus" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Fuchs" }));
    expect(mock.senden).toHaveBeenCalledWith({ typ: "wette", art: "fuchs" });
  });

  it("meldet eine Runde genau einmal, mit dem höchsten Bestand", () => {
    render(<Satt />);
    speise(ich);
    const ende = { ...ich, phase: "ende", ich: { ...hase, verlauf: [["hase", 180], ["hase", 134]], antwort: null } };
    speise(ende);
    speise({ ...ende, spieler: 4 });
    expect(mock.gespielt).toHaveBeenCalledTimes(1);
    expect(mock.gespielt.mock.calls[0].slice(0, 2)).toEqual(["bestand", 180]);
  });

  it("startet vorn die gewählte Runde", () => {
    render(<Satt />);
    speise({ ...buehne, phase: "lobby", wald: null });
    fireEvent.click(screen.getByRole("button", { name: /Eine Art fehlt/ }));
    fireEvent.click(screen.getByRole("button", { name: "Reh" }));
    fireEvent.click(screen.getByRole("button", { name: /Runde starten/ }));
    expect(mock.senden).toHaveBeenCalledWith({ typ: "start", runde: "fehlt", raus: "reh" });
  });

  it("zeigt im Rückblick jedes Jahr und löst die Wette auf", () => {
    const verlauf = Array.from({ length: 17 }, (_, j) => stand({ hase: 100 + j }));
    render(<Satt />);
    speise({ ...buehne, phase: "ende", jahr: 16, raus: "maus", rueckblick: {
      verlauf, ohne: verlauf.slice(4), fluss: [{ von: "gras", nach: "hase", menge: 900 }, { von: "hase", nach: "fuchs", menge: 60 }], zuwachs: [5000, 600, 40],
      wetten: { fuchs: 3, reh: 1 }, antwort: "fuchs", wende: 4, duerre: null } });
    expect(screen.getByText("Am stärksten traf es den Fuchs.")).toBeInTheDocument();
    expect(screen.getByText(/Fuchs 3×, Reh 1×/)).toBeInTheDocument();
    fireEvent.change(screen.getByRole("slider"), { target: { value: "7" } });
    expect(screen.getByRole("img", { name: /Druck des Waldes.*Hase 107/ })).toBeInTheDocument();
  });
});

describe("Bausteine", () => {
  it("zeigt mindestens ein Tier, solange die Art lebt, und nie mehr als Plätze", () => {
    for (const a of ARTEN as readonly Art[]) {
      expect(figuren(a, 0)).toBe(0);
      expect(figuren(a, 1)).toBe(1);
      expect(figuren(a, 100)).toBe(ZAHL[a][0]);
      expect(figuren(a, 9999)).toBe(ZAHL[a][1]);
    }
  });
  it("schiebt Beschriftungen auseinander und behält die Reihenfolge", () => {
    expect(entzerre([10, 12, 60], 19)).toEqual([10, 29, 60]);
    expect(entzerre([12, 10], 19)).toEqual([29, 10]);
  });
  it("meldet Rückkehr und ruhige Jahre", () => {
    expect(nachricht({ ...hase, war: "pilz" })).toBe("Du bist zurück, als Hase.");
    expect(nachricht({ ...hase, geholt: 0 })).toBe("Ein ruhiges Jahr.");
  });
});
