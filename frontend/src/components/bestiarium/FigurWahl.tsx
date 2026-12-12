"use client";
/**
 * Spielfigur der Kachelansicht: Vorlagen (Frauen und Männer) und Anpassen von Geschlecht, Haut, Frisur, Haarfarbe, Kleidung, Farben und Zubehör.
 * Die Figur besteht aus Schichten (scripts/bestiarium/figuren_teile.py), gebaut wird sie in figurBogen.ts; jedes Aussehen hat alle acht Blickrichtungen.
 */
import { useState } from "react";
import type { Sprache } from "@/lib/bestiarium/daten";
import {
  type FarbeInfo, type FigurLook, HAARFARBEN, HAARFORMEN, HAUTTOENE, HOSENFARBEN, KLEIDER, OBERFARBEN, STANDARD_LOOK, VORLAGEN, ZIERFARBEN, ZUBEHOER,
  kodiere, leseLook, zufallsLook,
} from "@/lib/bestiarium/figurLook";
import { useFigurBogen } from "./figurBogen";

const URL_BASIS = "/bestiarium/figuren";
export const STANDARD_FIGUR = STANDARD_LOOK;

/** Reihen im Bogen: runter, runter-rechts, rechts, hoch-rechts, hoch, hoch-links, links, runter-links */
export const REIHEN = ["runter", "runter-rechts", "rechts", "hoch-rechts", "hoch", "hoch-links", "links", "runter-links"] as const;
export type Blickrichtung = (typeof REIHEN)[number];

/** Bogen der fest gebauten alten Figuren (figuren_bauen.py); dient als Platzhalter, bis der gewählte Bogen zusammengesetzt ist */
export const figurBogen = (id: string) => `${URL_BASIS}/${id}.png`;

function Vorschau({ figur, reihe = 0, zoom, titel }: { figur: string; reihe?: number; zoom: number; titel?: string }) {
  const url = useFigurBogen(figur);
  return (
    <span aria-hidden title={titel} className="inline-block" style={{ width: 16 * zoom, height: 32 * zoom, backgroundImage: url ? `url(${url})` : undefined, backgroundSize: `${64 * zoom}px ${256 * zoom}px`, backgroundPosition: `0 ${-reihe * 32 * zoom}px`, imageRendering: "pixelated" }} />
  );
}

function Farben({ titel, liste, wahl, onWahl, sprache }: { titel: string; liste: FarbeInfo[]; wahl: number; onWahl(i: number): void; sprache: Sprache }) {
  return (
    <div>
      <div className="mb-1 text-[11px] font-semibold text-muted">{titel}</div>
      <div className="flex flex-wrap gap-1" role="radiogroup" aria-label={titel}>
        {liste.map((c, i) => (
          <button key={c.hex} type="button" role="radio" aria-checked={i === wahl} aria-label={c.name[sprache]} title={c.name[sprache]} onClick={() => onWahl(i)}
            className={`h-6 w-6 rounded-full border-2 ${i === wahl ? "border-accent ring-2 ring-accent/40" : "border-line"}`} style={{ background: c.hex }} />
        ))}
      </div>
    </div>
  );
}

function Chips({ titel, liste, wahl, onWahl, sprache }: { titel: string; liste: { id: string; name: { de: string; en: string } }[]; wahl: string; onWahl(id: string): void; sprache: Sprache }) {
  return (
    <div>
      <div className="mb-1 text-[11px] font-semibold text-muted">{titel}</div>
      <div className="flex flex-wrap gap-1" role="radiogroup" aria-label={titel}>
        {liste.map(x => (
          <button key={x.id} type="button" role="radio" aria-checked={x.id === wahl} onClick={() => onWahl(x.id)}
            className={`rounded-full border px-2 py-0.5 text-[11px] ${x.id === wahl ? "border-accent bg-accent text-accent-fg" : "border-line hover:bg-surface-hover"}`}>{x.name[sprache]}</button>
        ))}
      </div>
    </div>
  );
}

export function FigurWahl({ figur, sprache, onWahl }: { figur: string; sprache: Sprache; onWahl(id: string): void }) {
  const de = sprache === "de";
  const [offen, setOffen] = useState(false);
  const [reiter, setReiter] = useState<"vorlagen" | "anpassen">("vorlagen");
  const look = leseLook(figur);
  const setze = (teil: Partial<FigurLook>) => onWahl(kodiere({ ...look, ...teil }));
  const istVorlage = (v: (typeof VORLAGEN)[number]) => kodiere(v.look) === kodiere(look);
  return (
    <div className="relative">
      <button type="button" className="btn-secondary" aria-expanded={offen} onClick={() => setOffen(o => !o)}><Vorschau figur={figur} zoom={1} /> {de ? "Figur" : "Character"}</button>
      {offen && (
        <div className="absolute left-0 z-30 mt-1 max-h-[75vh] w-[22rem] max-w-[92vw] overflow-y-auto rounded-xl border border-line bg-surface p-2 shadow-xl" aria-label={de ? "Figur wählen" : "Choose a character"}>
          <div className="mb-2 flex gap-1" role="tablist">
            {([["vorlagen", de ? "Vorlagen" : "Presets"], ["anpassen", de ? "Anpassen" : "Customize"]] as const).map(([id, text]) => (
              <button key={id} type="button" role="tab" aria-selected={reiter === id} onClick={() => setReiter(id)}
                className={`flex-1 rounded-lg px-2 py-1 text-xs font-semibold ${reiter === id ? "bg-accent text-accent-fg" : "hover:bg-surface-hover"}`}>{text}</button>
            ))}
          </div>
          {reiter === "vorlagen" ? (
            <>
              <div className="grid grid-cols-5 gap-1.5" role="listbox" aria-label={de ? "Vorlagen" : "Presets"}>
                {VORLAGEN.map(v => (
                  <button key={v.id} type="button" role="option" aria-selected={istVorlage(v)} title={v.name[sprache]} onClick={() => onWahl(kodiere(v.look))}
                    className={`flex flex-col items-center rounded-lg p-1 text-[10px] ${istVorlage(v) ? "bg-accent text-accent-fg" : "hover:bg-surface-hover"}`}>
                    <Vorschau figur={kodiere(v.look)} zoom={2} />
                    <span className="mt-0.5 w-full truncate text-center">{v.name[sprache]}</span>
                  </button>
                ))}
              </div>
              <div className="mt-2 flex gap-1.5">
                <button type="button" className="btn-secondary flex-1" onClick={() => onWahl(kodiere(zufallsLook("w")))}>{de ? "Zufällig weiblich" : "Random female"}</button>
                <button type="button" className="btn-secondary flex-1" onClick={() => onWahl(kodiere(zufallsLook("m")))}>{de ? "Zufällig männlich" : "Random male"}</button>
              </div>
            </>
          ) : (
            <div className="flex flex-col gap-2.5">
              <div className="flex items-end justify-center gap-1 rounded-lg bg-[#3a7d2c] p-2" aria-label={de ? "Vorschau aus vier Richtungen" : "Preview from four directions"}>
                {[0, 2, 4, 6].map(r => <Vorschau key={r} figur={figur} reihe={r} zoom={3} />)}
              </div>
              <Chips titel={de ? "Geschlecht" : "Sex"} sprache={sprache} wahl={look.g} onWahl={id => setze({ g: id as FigurLook["g"] })}
                liste={[{ id: "w", name: { de: "Weiblich", en: "Female" } }, { id: "m", name: { de: "Männlich", en: "Male" } }]} />
              <Farben titel={de ? "Hautton" : "Skin tone"} sprache={sprache} liste={HAUTTOENE} wahl={look.haut} onWahl={haut => setze({ haut })} />
              <Chips titel={de ? "Frisur" : "Hairstyle"} sprache={sprache} liste={HAARFORMEN} wahl={look.haar} onWahl={haar => setze({ haar })} />
              <Farben titel={de ? "Haarfarbe" : "Hair colour"} sprache={sprache} liste={HAARFARBEN} wahl={look.haarfarbe} onWahl={haarfarbe => setze({ haarfarbe })} />
              <Chips titel={de ? "Kleidung" : "Clothing"} sprache={sprache} liste={KLEIDER} wahl={look.kleid} onWahl={kleid => setze({ kleid })} />
              <Farben titel={de ? "Kleidungsfarbe" : "Clothing colour"} sprache={sprache} liste={OBERFARBEN} wahl={look.ober} onWahl={ober => setze({ ober })} />
              <Farben titel={de ? "Zierfarbe (Streifen, Saum, Hut)" : "Trim colour (stripes, hem, hat)"} sprache={sprache} liste={ZIERFARBEN} wahl={look.zier} onWahl={zier => setze({ zier })} />
              <Farben titel={de ? "Hosenfarbe" : "Trouser colour"} sprache={sprache} liste={HOSENFARBEN} wahl={look.hose} onWahl={hose => setze({ hose })} />
              <Chips titel={de ? "Zubehör" : "Accessory"} sprache={sprache} liste={ZUBEHOER} wahl={look.zub} onWahl={zub => setze({ zub })} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
