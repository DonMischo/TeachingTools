/**
 * Geheimbild in Digitale Bilder: kopieren, an Anwesende derselben Sitzung
 * schicken (Geheimpost wie in den Stellenwerttafeln), angenommene Post landet
 * auf jedem Blatt als Frage und öffnet das Bild im Codieren-Blatt.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("@/hooks/useMeinStand", () => ({ useMeinStand: () => undefined }));
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => ({ code: "BILD1", token: null }) }));

import DigitaleBilder from "@/components/bilder/DigitaleBilder";
import { api, type GeheimStand } from "@/lib/api";
import * as ablage from "@/lib/zwischenablage";

const STAND: GeheimStand = {
  ich: { schluessel: "g:ich", name: "Ich" },
  anwesend: [{ schluessel: "g:mia", name: "Mia" }],
  eingang: [],
  gesendet: [],
  sperre_sekunden: 0,
};

afterEach(() => { cleanup(); vi.restoreAllMocks(); localStorage.clear(); });

async function zumGeheimbild() {
  render(<DigitaleBilder />);
  fireEvent.click(screen.getByRole("button", { name: /Codieren/ }));
  fireEvent.click(screen.getByRole("button", { name: /Geheimbild/ }));
  await act(async () => {});
}

describe("Geheimbild teilen", () => {
  it("kopiert den Hex-Code", async () => {
    vi.spyOn(api.toolSessions, "geheimpost").mockResolvedValue(STAND);
    const kopiere = vi.spyOn(ablage, "kopiereText").mockResolvedValue(true);
    await zumGeheimbild();
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: /Code kopieren/ })); });
    expect(kopiere).toHaveBeenCalledWith("0000 0000 0000 0000 0000 0000 0000 0000");
    expect(screen.getByText("Kopiert!")).toBeTruthy();
  });

  it("schickt das Bild an eine anwesende Person in der Sitzung", async () => {
    vi.spyOn(api.toolSessions, "geheimpost").mockResolvedValue(STAND);
    const senden = vi.spyOn(api.toolSessions, "geheimpostSenden").mockResolvedValue(
      { id: 1, von_name: "Ich", an_name: "Mia", basis: 16, status: "offen", inhalt: "x" });
    await zumGeheimbild();
    fireEvent.pointerDown(screen.getAllByRole("button", { name: /^Pixel 1:/ })[0]);
    fireEvent.change(screen.getByLabelText("Empfänger"), { target: { value: "g:mia" } });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: /Schicken/ })); });
    expect(senden).toHaveBeenCalledWith("BILD1", { an: "g:mia", inhalt: expect.stringMatching(/^[4-9A-F]000 /), basis: 16 }, null);
    expect(screen.getByText(/An Mia geschickt/)).toBeTruthy();
  });

  it("angenommene Post öffnet das Geheimbild im Codieren-Blatt", async () => {
    vi.spyOn(api.toolSessions, "geheimpost").mockResolvedValue({
      ...STAND, eingang: [{ id: 9, von_name: "Mia", an_name: "Ich", basis: 16, status: "offen", inhalt: null }],
    });
    const code = "FFFF 0000 0000 0000 0000 0000 0000 0000";
    vi.spyOn(api.toolSessions, "geheimpostAntwort").mockResolvedValue(
      { id: 9, von_name: "Mia", an_name: "Ich", basis: 16, status: "angenommen", inhalt: code });
    render(<DigitaleBilder />);
    await act(async () => {});
    expect(screen.getByText(/schickt dir ein Geheimbild/)).toBeTruthy();
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: /Annehmen/ })); });
    expect(screen.getByText("📨 Geheimbild von Mia")).toBeTruthy();
    expect((screen.getByLabelText("Geheimcode") as HTMLInputElement).value).toBe(code);
    expect(screen.getByLabelText("Empfangenes Geheimbild")).toBeTruthy();
  });
});
