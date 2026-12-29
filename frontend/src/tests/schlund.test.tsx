/** SCHLUND im Browser: was Lehrkraft und Spielende sehen, ohne WebGL. */
import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const send = vi.fn(() => true); let empfange: (n: unknown) => void = () => {};
vi.mock("@/hooks/useLiveSocket", () => ({ useLiveSocket: (_: string, f: (n: unknown) => void) => { empfange = f; return { send, connected: true }; } }));
const melden = { geloest: vi.fn(), gespielt: vi.fn(), erkundet: vi.fn() };
vi.mock("@/hooks/useSimStand", () => ({ useStandMelden: () => ({ melden }) }));
vi.mock("@/lib/schlund/szene", () => ({ Szene: class { constructor() { throw new Error("kein WebGL"); } } }));
import { Allein, Raum } from "@/components/schlund/Arena";

const n = (mehr: object) => ({ typ: "l", t: 0, h: [[1, 0, 0, 10, 0]], w: 100, ph: "frei", rest: 0, ...mehr });
beforeEach(() => { send.mockClear(); melden.gespielt.mockClear(); });

describe("SCHLUND", () => {
  it("sagt es, wenn das Gerät kein 3D kann", async () => { render(<Allein />); expect(await screen.findByRole("alert")).toHaveTextContent("WebGL"); });
  it("zeigt »Runde beenden« nur der Lehrkraft und nur in der Runde", () => {
    render(<Raum zugang={{ code: "ABC123" }} />); act(() => empfange(n({ voll: [], ich: null })));
    expect(screen.queryByText("⏹ Runde beenden")).toBeNull(); act(() => empfange(n({ t: 1, ph: "runde", rest: 60 })));
    fireEvent.click(screen.getByText("⏹ Runde beenden")); expect(send).toHaveBeenCalledWith({ typ: "stopp" });
  });
  it("meldet die größte Masse einmal je Runde", () => {
    render(<Raum zugang={{ code: "ABC123", token: "x" }} />);
    act(() => { empfange(n({ voll: [], ich: 1, ph: "runde", rest: 9 })); empfange(n({ t: 1, ph: "ende", rang: [["A", 88, 0, false, 1]] })); empfange(n({ t: 1, ph: "ende" })); });
    expect(screen.queryByText("🎥 Spitze verfolgen")).toBeNull(); expect(melden.gespielt).toHaveBeenCalledTimes(1); expect(melden.gespielt).toHaveBeenCalledWith("masse", 88, expect.any(String));
  });
});
