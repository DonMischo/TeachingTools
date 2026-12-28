/** Aussehen von »Tippfehler«: Wolle und eingenähte Etiketten, in jedem Theme gleich. Eigene Farben nur hier (Klassen `tf-`) und in lib/tippfehler/muster.ts. */
import { useEffect, useState } from "react";
import { BASEN, type Base } from "@/lib/tippfehler/abschrift";
import { decke, einzeln, taste } from "@/lib/tippfehler/muster";
import { strickbild } from "@/lib/tippfehler/wolle";

export const GARNFARBE: Record<Base, string> = { A: "#e8aa2c", T: "#b22a56", C: "#26709e", G: "#b8d080" };
const TINTE = "#33251d", STOFF = "#f6ecd8", ROT = "#c2321f";

export function TfStil() {
  return (
    <style>{`
      .tf-flaeche { background: #35502f; color: ${TINTE}; color-scheme: light; }
      .tf-voll { position: fixed; inset: 0; z-index: 90; overflow-x: hidden; overflow-y: auto; display: flex; flex-direction: column; }
      .tf-etikett { background: ${STOFF}; color: ${TINTE}; border-radius: 5px; outline: 2px dashed #b99c72; outline-offset: -6px; box-shadow: 0 2px 5px rgb(0 0 0 / .35); padding: .85rem 1.05rem; }
      .tf-wort { font-family: "Cooper Black", "Rockwell", "Roboto Slab", Georgia, serif; font-weight: 800; letter-spacing: -.01em; line-height: 1.05; }
      .tf-leise { color: #6a5442; }
      .tf-taste { position: relative; border: 0; border-radius: 20px; background-size: cover; background-position: center; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent; cursor: pointer; box-shadow: 0 7px 0 rgb(0 0 0 / .38), 0 10px 16px rgb(0 0 0 / .3); }
      .tf-taste:active, .tf-taste[data-an="true"] { transform: translateY(5px); box-shadow: 0 2px 0 rgb(0 0 0 / .38); filter: brightness(1.12); }
      .tf-taste:focus-visible, .tf-knopf:focus-visible { outline: 4px solid ${STOFF}; outline-offset: 3px; }
      .tf-knopf { background: ${ROT}; color: #fff; font-weight: 800; border: 0; border-radius: 999px; padding: .8rem 1.5rem; font-size: 1.1rem; cursor: pointer; box-shadow: 0 4px 0 #7b1c10; }
      .tf-knopf:active { transform: translateY(3px); box-shadow: 0 1px 0 #7b1c10; }
      .tf-still { background: transparent; border: 0; color: inherit; text-decoration: underline; font-weight: 700; padding: .5rem; cursor: pointer; }
      .tf-stein { aspect-ratio: 9 / 11; background-size: 100% 100%; border-radius: 2px; position: relative; }
      .tf-marke { outline: 3px solid ${ROT}; outline-offset: 1px; z-index: 1; }
      .tf-luecke::before { content: ""; position: absolute; left: -4px; top: -7px; bottom: -7px; width: 5px; border-radius: 3px; background: ${ROT}; z-index: 2; }
      .tf-rot { color: #a32614; }
    `}</style>
  );
}

/** Die vier gestrickten Buchstaben, einmal je Seite gestrickt. Bis dahin (und ohne Leinwand) steht die Garnfarbe da. */
export type Steine = Partial<Record<Base, string>>;
export function useSteine(): { steine: Steine; tasten: Steine } {
  const [bilder, setBilder] = useState<{ steine: Steine; tasten: Steine }>({ steine: {}, tasten: {} });
  useEffect(() => {
    const d = decke(), neu: { steine: Steine; tasten: Steine } = { steine: {}, tasten: {} };
    for (const b of BASEN) { neu.steine[b] = strickbild(einzeln(b), d) ?? undefined; neu.tasten[b] = strickbild(taste(b), d) ?? undefined; }
    setBilder(neu);
  }, []);
  return bilder;
}
export const steinStil = (b: Base, bild?: string) => ({ backgroundColor: GARNFARBE[b], ...(bild ? { backgroundImage: `url(${bild})` } : {}) });
