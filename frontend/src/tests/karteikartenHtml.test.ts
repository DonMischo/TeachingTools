import { describe, expect, it } from "vitest";
import { BEISPIEL } from "@/lib/karteikarten/satz";
import { kartenHtml } from "@/lib/karteikarten/html";

/** Lädt die erzeugte Datei in jsdom und führt ihr Skript aus. */
function laden(html: string, behalten = false) {
  if (!behalten) {
    for (const c of document.cookie.split("; ")) if (c) document.cookie = `${c.split("=")[0]}=; max-age=0; path=/`;
    localStorage.clear();
  }
  document.body.innerHTML = html.match(/<body>([\s\S]*)<\/body>/)![1].replace(/<script[\s\S]*?<\/script>/g, "");
  const daten = html.match(/<script type="application\/json" id="daten">([\s\S]*?)<\/script>/)![1];
  const s = document.createElement("script"); s.type = "application/json"; s.id = "daten"; s.textContent = daten; document.body.appendChild(s);
  const skript = html.match(/<script>([\s\S]*?)<\/script>/)![1];
  new Function(skript)();
}
const klick = (id: string) => (document.getElementById(id) as HTMLElement).click();
const text = () => document.getElementById("karte")!.textContent ?? "";

describe("Karteikarten: Lern-HTML", () => {
  it("ist eine eigenständige Datei ohne fremde Quellen", () => {
    const h = kartenHtml(BEISPIEL);
    expect(h.startsWith("<!DOCTYPE html>")).toBe(true);
    expect(h).not.toMatch(/(src|href)=["']https?:/);
    expect(h).toContain("Schildvulkan");
  });

  it("verhindert Einschleusen über Titel und Karten", () => {
    const h = kartenHtml({ titel: "</title><script>alert(1)</script>", fach: "", karten: [{ id: "a", thema: "</script><b>", titel: "", icon: "", fakten: ["<img src=x onerror=alert(1)>"] }] });
    expect(h.match(/<script/g)!.length).toBe(2);
    expect(h).not.toContain("<script>alert");
    expect(h).not.toContain("<img");
  });

  it("blättert, deckt auf, bewertet und wiederholt die Nochmal-Karten", () => {
    laden(kartenHtml(BEISPIEL));
    expect(text()).toContain("Schildvulkan");
    expect(text()).not.toContain("Mauna Loa");
    (document.querySelector(".karte") as HTMLElement).click();
    expect(text()).toContain("Mauna Loa");
    expect(document.getElementById("zaehler")!.textContent).toMatch(/^Karte 1 von 6/);

    klick("nochmalKnopf");
    expect(document.getElementById("zaehler")!.textContent).toMatch(/^Karte 2 von 6/);
    for (let n = 0; n < 5; n++) klick("gut");
    expect(document.querySelector(".ende")!.textContent).toContain("5 gewusst, 1 nochmal");

    (document.querySelector(".ende button.nochmal") as HTMLElement).click();
    expect(document.getElementById("zaehler")!.textContent).toMatch(/^Karte 1 von 1/);
    expect(text()).toContain("Schildvulkan");
    klick("gut");
    expect(document.querySelector(".ende")!.textContent).toContain("Geschafft");
  });

  it("filtert nach Thema", () => {
    laden(kartenHtml(BEISPIEL));
    const chips = [...document.querySelectorAll<HTMLElement>("#chips .chip")];
    expect(chips.map(c => c.textContent)).toEqual(["Vulkane", "Erdbeben", "Platten"]);
    chips[0].click(); chips[1].click();
    expect(document.getElementById("zaehler")!.textContent).toMatch(/^Karte 1 von 1/);
    expect(text()).toContain("Plattengrenzen");
  });

  it("merkt gelernte Karten in einem Cookie und blendet sie beim nächsten Öffnen aus", () => {
    const html = kartenHtml(BEISPIEL);
    laden(html);
    klick("gut"); klick("gut"); klick("nochmalKnopf");
    expect(document.cookie).toMatch(/^kk[0-9a-z]+=/);
    localStorage.clear(); laden(html, true); // zweites Öffnen: nur das Cookie bleibt
    expect(document.getElementById("zaehler")!.textContent).toBe("Karte 1 von 4 · gelernt 2/6");
    expect(text()).not.toContain("Schildvulkan");
    (document.getElementById("zuruecksetzen") as HTMLElement).click();
    expect(document.getElementById("zaehler")!.textContent).toBe("Karte 1 von 6 · gelernt 0/6");
  });
});
