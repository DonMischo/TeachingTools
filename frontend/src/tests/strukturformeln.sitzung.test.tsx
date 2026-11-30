import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Daten, LogEintrag } from "@/lib/sitzung/typen";

const meldungen: (Daten | null)[] = [];
vi.mock("@/hooks/useMeinStand", () => ({ useMeinStand: (_z: unknown, d: Daten | null) => { meldungen.push(d); } }));
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => ({ code: "TEST02" }) }));

import Strukturformeln from "@/components/struktur/Strukturformeln";
import { strukturAnsicht } from "@/lib/struktur/sitzung";

const letzte = () => meldungen.filter(Boolean).at(-1)!;

describe("Strukturformeln: Stand für die Sitzung", () => {
  it("meldet ein angesehenes Beispiel und einen selbst getippten Namen", async () => {
    render(<Strukturformeln />);
    fireEvent.click(screen.getByRole("button", { name: "Ethanol" }));
    await waitFor(() => expect(letzte().beispiele).toEqual(["Ethanol"]));

    fireEvent.change(screen.getByLabelText("Name der Verbindung"), { target: { value: "Butan-2-ol" } });
    await waitFor(() => expect(letzte().getippt).toEqual(["Butan-2-ol"]), { timeout: 4000 });

    const a = strukturAnsicht();
    const d = letzte();
    expect(a.geschafft!(d, "Alkohole")).toBe(true);
    expect(a.geschafft!(d, "Alkane")).toBe(false);
    const log = a.log!(d) as LogEintrag[];
    expect(log[0].text).toMatch(/^⬡ Ethanol → .+ \(Beispiel\)$/);
    expect(log[1]).toMatchObject({ ok: true });
    expect(log[1].text).toMatch(/^⬡ Butan-2-ol → /);
  });
});
