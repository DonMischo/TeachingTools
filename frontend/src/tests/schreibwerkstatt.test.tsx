import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import Schreibwerkstatt from "@/components/schreibwerkstatt/Schreibwerkstatt";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));

beforeEach(() => localStorage.clear());

describe("schreibwerkstatt", () => {
  it("zeigt Reiter, Leiste, Gliederung und Vorlagen", async () => {
    render(<Schreibwerkstatt />);
    expect(screen.getByRole("button", { name: /Übungen/ })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("toolbar", { name: "Text formatieren" })).toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Überschrift 1" })).toBeInTheDocument();
    expect(screen.getByLabelText("Überschrift 1: Schrift")).toBeInTheDocument();
    expect(screen.getByText(/Noch leer/)).toBeInTheDocument();
  });

  it("eine Änderung an der Vorlage landet im Entwurf des Browsers", async () => {
    render(<Schreibwerkstatt />);
    await waitFor(() => screen.getByLabelText("Überschrift 1: Schrift"));
    fireEvent.change(screen.getByLabelText("Überschrift 1: Schrift"), { target: { value: "georgia" } });
    expect(JSON.parse(localStorage.getItem("hp_schreibwerkstatt_konzept")!).stile.h1.schrift).toBe("georgia");
  });

  it("das Gerüst bringt fünf Kapitel in die Gliederung, auch im Markdown-Feld", async () => {
    render(<Schreibwerkstatt />);
    await waitFor(() => screen.getByRole("button", { name: /Gerüst Spielkonzept/ }));
    fireEvent.click(screen.getByRole("button", { name: /Gerüst Spielkonzept/ }));
    await waitFor(() => expect(screen.getByRole("button", { name: /Aufgaben im Team/ })).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: /Markdown dahinter/ }));
    expect((screen.getByLabelText("Markdown-Text") as HTMLTextAreaElement).value).toContain("# Quellen");
  });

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
