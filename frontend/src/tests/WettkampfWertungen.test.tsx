import { describe, it, expect } from "vitest";
import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Wertung } from "@/lib/api";
import { WertungenEditor, staffel, wertungenVon, pruefeWertungen } from "@/app/tools/wettkampf/Wertungen";

let zuletzt: Wertung[] = [];
function Huelle({ start }: { start: Wertung[] }) {
  const [ws, setWs] = useState(start);
  zuletzt = ws;
  return <WertungenEditor value={ws} onChange={setWs} />;
}

describe("WertungenEditor", () => {
  it("lets several Wertungen be chosen at once, each with its own Staffel", async () => {
    render(<Huelle start={[{ art: "gesamt", punkte: [100, 60, 20], trost: 5 }]} />);
    await userEvent.click(screen.getByRole("button", { name: /pro gruppe/i }));
    await userEvent.click(screen.getByRole("button", { name: /gesamt ♂\/♀/i }));
    expect(zuletzt.map(x => x.art)).toEqual(["gesamt", "gesamt_mf", "gruppe"]);

    const feld = screen.getByLabelText("👥 Pro Gruppe Platz 1");
    await userEvent.clear(feld);
    await userEvent.type(feld, "30");
    expect(zuletzt.find(x => x.art === "gruppe")!.punkte[0]).toBe(30);
    expect(zuletzt.find(x => x.art === "gesamt")!.punkte[0]).toBe(100);

    await userEvent.click(screen.getByRole("button", { name: /✓ 🏆 gesamt$/i }));
    expect(zuletzt.map(x => x.art)).toEqual(["gesamt_mf", "gruppe"]);
  });

  it("changing the number of places extends or cuts the Staffel", async () => {
    render(<Huelle start={[{ art: "gesamt", punkte: [100, 60, 20], trost: 5 }]} />);
    const plaetze = screen.getByLabelText("Plätze 🏆 Gesamt");
    await userEvent.type(plaetze, "5", { initialSelectionStart: 0, initialSelectionEnd: 1 });
    expect(zuletzt[0].punkte).toEqual([100, 60, 20, ...staffel(5, 100, 5).slice(3)]);
  });
});

describe("Wertungen helpers", () => {
  it("derives Wertungen from a legacy ranking_mode", () => {
    const ws = wertungenVon({ ranking_mode: "overall+gender", rewarded_places: 2, max_points: 100, trostpreis_points: 4 } as never);
    expect(ws).toEqual([
      { art: "gesamt", punkte: [100, 60], trost: 4 },
      { art: "gesamt_mf", punkte: [50, 30], trost: 2 },
    ]);
  });

  it("rejects an empty selection", () => {
    expect(pruefeWertungen([])).toMatch(/mindestens/i);
    expect(pruefeWertungen([{ art: "gesamt", punkte: [3], trost: 0 }])).toBeNull();
  });
});
