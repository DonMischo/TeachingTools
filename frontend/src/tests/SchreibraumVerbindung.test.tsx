/**
 * Verbindungsanzeige im Schreibraum: Verbunden wird erst, wenn die Anzeige
 * zuhört. Vorher konnte die Verbindung schon stehen, und dort blieb »Getrennt«.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { Doc } from "yjs";
import { ToastProvider } from "@/contexts/ToastContext";
import type { SchreibraumParticipant } from "@/lib/api";
import Editor from "@/components/schreibraum/Editor";

const zaehler = vi.hoisted(() => ({ verbunden: 0 }));

/** Wie der echte Anbieter, nur ohne Netz: verbindet beim Bauen, außer mit `connect: false`. */
vi.mock("y-websocket", async () => {
  const { Awareness } = await import("y-protocols/awareness");
  return {
    WebsocketProvider: class {
      awareness;
      private hoerer: Record<string, ((e: unknown) => void)[]> = {};
      constructor(_url: string, _raum: string, doc: Doc, opt: { connect?: boolean }) {
        this.awareness = new Awareness(doc);
        if (opt.connect !== false) this.connect();
      }
      on(name: string, f: (e: unknown) => void) { (this.hoerer[name] ??= []).push(f); }
      off() {}
      connect() {
        zaehler.verbunden++;
        this.hoerer.status?.forEach(f => f({ status: "connected" }));
      }
      destroy() { this.awareness.destroy(); }
    },
  };
});

beforeEach(() => { zaehler.verbunden = 0; });

describe("Schreibraum-Verbindung", () => {
  it("zeigt »Verbunden« und verbindet genau einmal", async () => {
    const person = {
      id: "p1", name: "Bo Beispiel", color: "#112233", is_teacher: true, session_token: "t",
    } as SchreibraumParticipant;
    render(
      <ToastProvider>
        <Editor roomId="r1" roomCode="ABC123" roomTitle="Raum" participant={person} mode="next-free-line" />
      </ToastProvider>,
    );
    expect(await screen.findByText("● Verbunden")).toBeInTheDocument();
    expect(zaehler.verbunden).toBe(1);
  });
});
