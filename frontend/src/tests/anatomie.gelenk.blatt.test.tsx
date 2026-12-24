import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import Gelenk from "@/components/anatomie/skelett/Gelenk";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));

const bewegung = (wenig: boolean) => vi.stubGlobal("matchMedia", () => ({ matches: wenig, addEventListener() {}, removeEventListener() {} }));

beforeAll(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => null);
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
  bewegung(true);
});
afterEach(cleanup);

const winkel = () => (screen.getByRole("slider", { name: "Beugung" }) as HTMLInputElement).value;

describe("Ellenbogen und Knie", () => {
  it("lädt die Knochen; die Knöpfe springen bei wenig Bewegung ans Ziel", async () => {
    render(<Gelenk />);
    expect(screen.getByText("lädt …")).toBeTruthy();
    expect(await screen.findByRole("img", { name: /Rechter Arm/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Bizeps zieht" }));
    expect(winkel()).toBe("140");
    fireEvent.click(screen.getByRole("button", { name: "Trizeps zieht" }));
    expect(winkel()).toBe("0");
    expect(screen.getByRole("slider", { name: "Kugel in der Hand" })).toBeTruthy();
  });

  it("im Knie gibt es den Modellversuch nur im Schnitt", async () => {
    render(<Gelenk />);
    fireEvent.click(screen.getByRole("button", { name: "Knie" }));
    const versuch = () => screen.queryByRole("button", { name: /Modellversuch/ });
    expect(versuch()).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "im Schnitt" }));
    expect(screen.getByRole("button", { name: "Vorderes Kreuzband" })).toBeTruthy();
    fireEvent.click(versuch()!);
    expect(screen.queryByRole("button", { name: "Vorderes Kreuzband" })).toBeNull();
    fireEvent.change(screen.getByRole("slider", { name: "Beugung" }), { target: { value: "30" } });
    expect(screen.getByText("10 mm")).toBeTruthy();
    expect(await screen.findByRole("img", { name: /Rechtes Knie/ })).toBeTruthy();
  });
});
