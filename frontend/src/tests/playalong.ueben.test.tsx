// Play-Along ohne Sitzung: »▶ Bühne« auf einer Stückkarte öffnet für Schüler·innen genau dieses Stück zum Üben.
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import PlayAlong from "@/components/playalong/PlayAlong";

describe("Play-Along: vom Stück zum Üben", () => {
  it("das angeklickte Stück ist im Üben gewählt", () => {
    render(<QueryClientProvider client={new QueryClient()}><PlayAlong /></QueryClientProvider>);
    fireEvent.click(screen.getByRole("button", { name: /Stücke/ }));
    fireEvent.click(screen.getByRole("button", { name: "Ode an die Freude auf die Bühne" }));
    expect((screen.getByRole("combobox") as HTMLSelectElement).value).toBe("ode");
  });
});
