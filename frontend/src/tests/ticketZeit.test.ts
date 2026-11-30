import { describe, expect, it } from "vitest";
import { dauer } from "@/components/tickets/Zeiterfassung";

describe("dauer", () => {
  it("zeigt Minuten und Stunden lesbar", () => {
    expect(dauer(0)).toBe("0 min");
    expect(dauer(45)).toBe("45 min");
    expect(dauer(60)).toBe("1 h");
    expect(dauer(135)).toBe("2 h 15 min");
  });
});
