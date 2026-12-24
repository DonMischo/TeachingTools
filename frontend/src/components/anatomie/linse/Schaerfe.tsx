"use client";
/** Blatt »Scharf oder unscharf«: Kerze, Linse und Schirm verschieben, die fünf Fälle und die Lupe. */
import { useMemo, useRef, useState, type PointerEvent } from "react";
import { Leinwand } from "@/components/anatomie/Leinwand";
import { Tipp } from "@/components/begleiterin/Tipp";
import { useSimMelden } from "@/hooks/useSimStand";
import {
  BANK, KERZE_CM, LINSE_CM, OEFFNUNG, SCHIENE_CM, bildPunkt, cmBei, lupenBild, schirmBild, zeichneBank, type BankStrahl,
} from "@/lib/anatomie/linse/bank";
import { bildgroesse, bildweite, brich, fall, type Fall } from "@/lib/anatomie/linse/optik";
import { Blatt, Chips, Schieber, Werte, zahl } from "../auge/bedienung";

const WORTE: Record<Exclude<Fall, "zerstreuung">, string> = {
  fern: "Weiter als 2f: Das Bild ist kleiner und steht kopf. So arbeitet eine Kamera.",
  doppelt: "Genau bei 2f: Das Bild ist gleich groß und steht kopf.",
  zwischen: "Zwischen f und 2f: Das Bild ist größer und steht kopf. So arbeitet ein Beamer.",
  brennpunkt: "Genau bei f: Die Strahlen verlassen die Linse parallel, es entsteht kein Bild.",
  lupe: "Näher als f: Auf dem Schirm wird nichts scharf. So benutzt man eine Lupe.",
};
const halb = (n: number) => Math.round(n * 2) / 2;
const klemme = (n: number, min: number, max: number) => Math.min(max, Math.max(min, halb(n)));
/** g für die fünf Fälle. */
const FAELLE = [
  ["fern", "weiter als 2f", (f: number) => Math.min(36, 3 * f)], ["doppelt", "bei 2f", (f: number) => 2 * f],
  ["zwischen", "zwischen f und 2f", (f: number) => 1.5 * f], ["brennpunkt", "bei f", (f: number) => f],
  ["lupe", "näher als f", (f: number) => Math.max(3, halb(0.6 * f))],
] as const;

export default function Schaerfe() {
  const melden = useSimMelden();
  const [f, setF] = useState(8);
  const [o, setO] = useState({ linse: LINSE_CM, g: 24, s: 12 });      // Start: erster Fall, scharf. Lage der Linse, g, Schirmabstand
  const [durch, setDurch] = useState(false);
  const [aufgabe, setAufgabe] = useState(false);
  const [ergebnis, setErgebnis] = useState<boolean | null>(null);
  const gemeldet = useRef(false), zieht = useRef<"kerze" | "linse" | "schirm" | null>(null);

  const { linse, g, s } = o;
  const b = bildweite(g, f), art = fall(g, f, 0.25) as keyof typeof WORTE;
  const keinBild = art === "brennpunkt", virtuell = art === "lupe";
  const B = keinBild ? Infinity : bildgroesse(KERZE_CM, g, b);
  const lupeAn = durch && virtuell;
  const verdeckt = aufgabe && ergebnis !== true;

  const bank = useMemo(() => {
    const strahlen: BankStrahl[] = [OEFFNUNG / 2, 0, -OEFFNUNG / 2].flatMap(y => {
      const vor = (y - KERZE_CM) / g, nach = brich(y, vor, f);
      const vorne: BankStrahl = { farbe: "licht", punkte: [[-g, KERZE_CM], [0, y]] };
      if (verdeckt) return [vorne];
      const hinten: BankStrahl = { farbe: "licht", punkte: [[0, y], [s, y + nach * s]] };
      return lupeAn ? [vorne, hinten, { farbe: "brennpunkt", gestrichelt: true, punkte: [[b, -B], [0, y]] }] : [vorne, hinten];
    });
    return zeichneBank({ f, linse, g, schirm: s, brennpunkte: true, strahlen, bild: lupeAn ? { b, virtuell: true } : undefined });
  }, [f, linse, g, s, b, B, lupeAn, verdeckt]);
  const vorn = useMemo(() => (lupeAn ? lupenBild({ g, f }) : schirmBild({ g, f, schirm: s })), [lupeAn, g, f, s]);

  const setze = (neu: Partial<typeof o>) => {
    setO({ ...o, ...neu });
    setErgebnis(e => (e === false ? null : e));
    if (!gemeldet.current) { gemeldet.current = true; melden.erkundet("Scharf und unscharf ausprobiert", "schaerfe"); }
  };
  const gMax = Math.min(36, linse), sMax = Math.min(40, SCHIENE_CM - linse);
  // Die Linse wandert zwischen Kerze und Schirm, beide bleiben stehen.
  const schiebeLinse = (ziel: number) => {
    const kerze = linse - g, schirm = linse + s;
    const l = klemme(ziel, Math.max(kerze + 3, schirm - 40), Math.min(schirm - 3, kerze + 36));
    setze({ linse: l, g: l - kerze, s: schirm - l });
  };
  const ziehe = (e: PointerEvent<HTMLDivElement>, beginn: boolean) => {
    const p = bildPunkt(e.clientX, e.clientY, e.currentTarget.querySelector("canvas")?.getBoundingClientRect());
    if (!p) return;
    const cm = cmBei(p.x, 0);       // Platz auf der Schiene
    if (beginn) {
      const [naechstes] = ([["schirm", linse + s], ["kerze", linse - g], ["linse", linse]] as const)
        .filter(([was]) => !aufgabe || was === "schirm")
        .map(([was, x]) => [was, Math.abs(cm - x)] as const).sort((x, y) => x[1] - y[1]);
      if (naechstes[1] > 6) return;
      zieht.current = naechstes[0];
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (zieht.current === "schirm") setze({ s: klemme(cm - linse, 3, sMax) });
    else if (zieht.current === "kerze") setze({ g: klemme(linse - cm, 3, gMax) });
    else if (zieht.current === "linse") schiebeLinse(cm);
  };

  // Bei einem reellen Bild steht der Schirm gleich scharf, sonst bei 20 cm.
  const waehle = (id: Fall) => {
    const neu = FAELLE.find(x => x[0] === id)![2](f);
    setDurch(false);
    setze({ linse: LINSE_CM, g: neu, s: neu > f ? klemme(bildweite(neu, f), 3, 40) : 20 });
  };

  const starte = () => {
    const wahl = [1.5, 1.75, 2, 2.5, 3].map(k => klemme(k * f, 3, 36))
      .filter(n => n !== g && bildweite(n, f) >= 3 && bildweite(n, f) <= 40);
    const neu = wahl[Math.floor(Math.random() * wahl.length)];
    const ziel = bildweite(neu, f);
    setAufgabe(true); setDurch(false); setErgebnis(null);
    // Der Schirm beginnt deutlich daneben.
    setO({ linse: LINSE_CM, g: neu, s: ziel > 20 ? 8 : 36 });
  };
  const pruefe = () => {
    const ok = Math.abs(s - b) <= 0.6;
    setErgebnis(ok);
    melden.geloest("scharf", ok, `g = ${zahl(g)} cm, f = ${f} cm: Schirm bei ${zahl(s)} cm${ok ? ", scharf" : ""}`);
  };
  const hinweis = ergebnis !== false ? null : s < b
    ? "Noch unscharf: Das scharfe Bild entsteht erst hinter dem Schirm. Schieb ihn weiter von der Linse weg."
    : "Noch unscharf: Das scharfe Bild liegt vor dem Schirm, zwischen Linse und Schirm. Schieb ihn näher zur Linse.";
  // Bank: über der Achse ist für 21 cm Platz; Schirmansicht: 12 cm unter der Mitte.
  const zuGross = lupeAn ? Math.abs(B) * BANK.pxProCm > BANK.achse : !keinBild && !virtuell && !verdeckt && KERZE_CM * s / g > 12;
  const cmText = (n: number) => `${zahl(n).replace("-", "−")} cm`;

  return (
    <Blatt bild={<>
      <div className="touch-pan-y cursor-ew-resize" onPointerDown={e => ziehe(e, true)} onPointerMove={e => ziehe(e, false)}
        onPointerUp={() => { zieht.current = null; }} onPointerCancel={() => { zieht.current = null; }}>
        <Leinwand bild={bank} name="Kerze, Linse und Schirm auf der optischen Bank" />
      </div>
      {zuGross && <p className="text-xs text-muted">Das Bild ist größer als die Zeichnung und wird abgeschnitten.</p>}
    </>}>
      <div className="flex flex-wrap items-start gap-3">
        <figure className="w-[230px] max-w-full">
          <Leinwand bild={vorn} name={lupeAn ? "Blick durch die Linse" : "Der Schirm von vorn"} />
          <figcaption className="text-xs text-muted">
            {lupeAn ? "Durch die Linse: aufrecht und vergrößert." : "Der Schirm von vorn (24 cm breit). Die Helligkeit ist nicht maßstäblich."}
          </figcaption>
        </figure>
        <p className="text-sm flex-1 min-w-40">{WORTE[art]}</p>
      </div>
      {!aufgabe && <Chips wahl={FAELLE.map(([id, name]) => [id, name] as const)} gewaehlt={art} setze={waehle} />}
      {!aufgabe && <Schieber name="Gegenstandsweite g" anzeige={cmText(g)} wert={g} setze={n => setze({ g: n })} min={3} max={gMax} step={0.5} />}
      <Schieber name="Schirm hinter der Linse" anzeige={cmText(s)} wert={s} setze={n => setze({ s: n })} min={3} max={sMax} step={0.5} />
      {!aufgabe && <Schieber name="Brennweite f" anzeige={cmText(f)} wert={f} setze={n => { setF(n); setze({}); }} min={5} max={12} />}
      <Werte werte={[
        ["g", cmText(g)],
        ["b", keinBild ? "kein Bild" : verdeckt ? "?" : virtuell ? `${cmText(b)} (virtuell)` : cmText(b)],
        ["G", cmText(KERZE_CM)],
        ["B", keinBild ? "kein Bild" : verdeckt ? "?" : cmText(Math.abs(B))],
        ["f", cmText(f)],
        ["Schirm", cmText(s)],
      ]} />
      {virtuell && !aufgabe && (
        <button type="button" aria-pressed={durch} className={`chip min-h-10 ${durch ? "chip-on" : ""}`} onClick={() => setDurch(!durch)}>
          🔍 Durch die Linse schauen
        </button>
      )}

      <div className="border-t border-line pt-3 space-y-2">
        <h3 className="font-bold">Aufgabe: Stelle den Schirm scharf</h3>
        {aufgabe && <p className="text-sm text-muted">Kerze und Linse bleiben stehen. Schieb nur den Schirm und prüfe.</p>}
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-secondary min-h-10" onClick={starte}>{aufgabe ? "Neue Aufgabe" : "Aufgabe starten"}</button>
          {aufgabe && <button type="button" className="btn-primary min-h-10" onClick={pruefe}>Prüfen</button>}
          {aufgabe && <button type="button" className="btn-secondary min-h-10" onClick={() => { setAufgabe(false); setErgebnis(null); }}>Frei probieren</button>}
        </div>
        {ergebnis && <p className="text-sm font-bold text-ok">✓ Scharf! Der Schirm steht in der Bildweite b.</p>}
        <Tipp text={hinweis} titel="✋ Noch nicht"><p className="text-sm font-bold text-warn">✋ {hinweis}</p></Tipp>
      </div>
    </Blatt>
  );
}
