"use client";
/** Blatt »Bild bauen«: die drei Hauptstrahlen ansehen (»Zeig es mir«) oder selbst zeichnen. */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Leinwand } from "@/components/anatomie/Leinwand";
import { Tipp } from "@/components/begleiterin/Tipp";
import { useSimMelden } from "@/hooks/useSimStand";
import { KERZE_CM, bildPunkt, cmBei, hochBei, zeichneBank, type BankStrahl } from "@/lib/anatomie/linse/bank";
import { ARTEN, STRAHL_NAME, aufgaben, bildpunkt, rasteNach, rasteVor, steigung, trifft, wege, winkel, type Aufgabe } from "@/lib/anatomie/linse/bauen";
import { hauptstrahl, type StrahlArt } from "@/lib/anatomie/linse/optik";
import { Blatt, Chips, Werte, zahl } from "../auge/bedienung";

const START: Aufgabe = { g: 18, f: 8 };
const FREI = 15;                                   // Anfangsrichtung des losen Strahls in Grad
const SATZ: Record<StrahlArt, (lupe: boolean) => string> = {
  parallel: () => "Parallelstrahl: parallel zur Achse bis zur Linse, dahinter durch den Brennpunkt F′.",
  mittelpunkt: () => "Mittelpunktstrahl: gerade durch die Mitte der Linse, ohne Knick.",
  brennpunkt: lupe => lupe
    ? "Brennpunktstrahl: so, als käme er aus F, hinter der Linse parallel zur Achse."
    : "Brennpunktstrahl: durch den Brennpunkt F, hinter der Linse parallel zur Achse.",
};

/** Bestätigung nach dem Einrasten: vor und hinter der Linse. */
const REGEL: Record<StrahlArt, [string, string]> = {
  parallel: ["parallel zur Achse bis zur Linse.", "hinter der Linse durch F′."],
  mittelpunkt: ["durch die Mitte der Linse.", "geradeaus weiter, ohne Knick."],
  brennpunkt: ["auf der Linie durch F.", "hinter der Linse parallel zur Achse."],
};

function strahlen(art: StrahlArt, a: Aufgabe, anteil = 1): BankStrahl[] {
  const w = wege(art, a);
  return [{ farbe: art, punkte: w.fest, anteil }, ...(anteil < 1 ? [] : w.gestrichelt.map(p => ({ farbe: art, punkte: p, gestrichelt: true })))];
}

export default function BildBauen() {
  const melden = useSimMelden();
  const [modus, setModus] = useState<"zeig" | "selbst">("zeig");
  const [a, setA] = useState(START);
  const [schritt, setSchritt] = useState(0);              // »Zeig es mir«: so viele Strahlen
  const [anteil, setAnteil] = useState(1);
  const [fertig, setFertig] = useState<StrahlArt[]>([]);  // »Selbst zeichnen«
  const [halb, setHalb] = useState<StrahlArt | null>(null);
  const [grad, setGrad] = useState(FREI);
  const [kreuz, setKreuz] = useState<[number, number]>([6, 0]);
  const [geloest, setGeloest] = useState(false);
  const [grund, setGrund] = useState<string | null>(null);
  const [gut, setGut] = useState<string | null>(null);    // grüne Bestätigung, verschwindet von selbst
  useEffect(() => {
    if (!gut) return;
    const uhr = setTimeout(() => setGut(null), 5000);
    return () => clearTimeout(uhr);
  }, [gut]);
  const gemeldet = useRef(false), zieht = useRef(false);
  const lupe = a.g < a.f;
  const tippen = modus === "selbst" && fertig.length >= 2 && !geloest;

  // Der neue Strahl läuft einmal entlang, außer wenn weniger Bewegung gewünscht ist.
  useLayoutEffect(() => {
    if (!schritt || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) { setAnteil(1); return; }
    let bild = 0, anfang = 0;
    const weiter = (t: number) => {
      anfang ||= t;
      const n = Math.min(1, (t - anfang) / 1200);
      setAnteil(n);
      if (n < 1) bild = requestAnimationFrame(weiter);
    };
    setAnteil(0);
    bild = requestAnimationFrame(weiter);
    return () => cancelAnimationFrame(bild);
  }, [schritt]);

  const leeren = () => { setSchritt(0); setFertig([]); setHalb(null); setGrad(FREI); setKreuz([6, 0]); setGeloest(false); setGrund(null); setGut(null); };
  const neu = (mitLupe: boolean) => {
    const wahl = aufgaben(mitLupe).filter(n => n.g !== a.g || n.f !== a.f);
    setA(wahl[Math.floor(Math.random() * wahl.length)]);
    leeren();
  };

  const start: [number, number] = halb ? [0, hauptstrahl(halb, a.g, KERZE_CM, a.f)!.linseY] : [-a.g, KERZE_CM];
  const bild = useMemo(() => {
    const zeigen = modus === "zeig"
      ? ARTEN.slice(0, schritt).flatMap((art, i) => strahlen(art, a, i === schritt - 1 ? anteil : 1))
      : (geloest ? ARTEN : fertig).flatMap(art => strahlen(art, a));
    if (modus === "selbst" && !geloest && fertig.length < 2) {
      if (halb) zeigen.push({ farbe: halb, punkte: [[-a.g, KERZE_CM], start] });
      const weit = halb ? 24 : a.g;
      zeigen.push({ farbe: "frei", gestrichelt: true, punkte: [start, [start[0] + weit, start[1] + steigung(grad) * weit]] });
    }
    const da = modus === "zeig" ? schritt > 2 || (schritt === 2 && anteil === 1) : geloest;
    return zeichneBank({
      f: a.f, g: a.g, brennpunkte: true, ebene: true, strahlen: zeigen,
      bild: da ? { b: bildpunkt(a)[0], virtuell: lupe } : undefined, kreuz: tippen ? kreuz : undefined,
    });
    // start folgt aus a und halb
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a, modus, schritt, anteil, fertig, halb, grad, geloest, kreuz]);

  const lege = (richtung: number) => {
    if (!gemeldet.current) { gemeldet.current = true; melden.erkundet("Strahlen selbst gezeichnet", "bildbauen"); }
    if (halb) {
      const nein = rasteNach(richtung, halb, a);
      setGrund(nein);
      if (nein) return;
      setGut(`${STRAHL_NAME[halb]}: ${REGEL[halb][1]}`);
      setFertig([...fertig, halb]);
      setHalb(null);
    } else {
      const r = rasteVor(richtung, a, fertig);
      setGrund("grund" in r ? r.grund : null);
      if ("grund" in r) return;
      setGut(`${STRAHL_NAME[r.art]}: ${REGEL[r.art][0]}`);
      setHalb(r.art);
    }
    setGrad(FREI);
  };
  const tippe = (p: [number, number]) => {
    const nein = trifft(p, a);
    setKreuz(p);
    setGrund(nein);
    setGeloest(!nein);
    melden.geloest("strahlen", !nein, `Bild bei g = ${zahl(a.g)} cm, f = ${a.f} cm ${nein ? "noch nicht gefunden" : "konstruiert"}`);
  };
  const drehe = (um: number) => { setGrad(g => Math.min(80, Math.max(-80, g + um))); setGrund(null); };
  const taste = (e: KeyboardEvent) => {
    if (modus !== "selbst" || geloest) return;
    const x = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0, y = e.key === "ArrowUp" ? 1 : e.key === "ArrowDown" ? -1 : 0;
    if (tippen && (x || y)) setKreuz(([u, v]) => [u + x / 2, v + y / 2]);
    else if (x || y) drehe((y || -x) * (e.shiftKey ? 5 : 1));
    else if (e.key === "Enter") { if (tippen) tippe(kreuz); else lege(grad); }
    else return;
    e.preventDefault();
  };
  const zeiger = (e: PointerEvent<HTMLDivElement>, was: "an" | "weg" | "los") => {
    if (modus !== "selbst" || geloest) return;
    const p = bildPunkt(e.clientX, e.clientY, e.currentTarget.querySelector("canvas")?.getBoundingClientRect());
    if (!p) return;
    const q: [number, number] = [cmBei(p.x), hochBei(p.y)];
    if (tippen) { if (was === "los") tippe(q); return; }
    if (was === "an") { zieht.current = true; e.currentTarget.setPointerCapture(e.pointerId); }
    if (!zieht.current) return;
    const rechts = q[0] - start[0] > 1;
    const richtung = winkel((q[1] - start[1]) / (q[0] - start[0]));
    if (rechts) { setGrad(richtung); setGrund(null); }
    if (was === "los") { zieht.current = false; if (rechts) lege(richtung); }
  };

  const [bx, by] = bildpunkt(a);
  const auftrag = geloest ? null
    : tippen ? "Zwei Strahlen reichen: Tippe jetzt auf das Bild der Flammenspitze."
      : halb ? `${STRAHL_NAME[halb]}: Zieh jetzt seinen Weg hinter der Linse.`
        : "Zieh einen Hauptstrahl von der Flammenspitze zur Linse.";

  return (
    <Blatt bild={<>
      <div role="group" aria-label="Zeichenfläche: Pfeiltasten drehen den Strahl, Enter legt ihn fest" tabIndex={0}
        className={modus === "selbst" ? "touch-none cursor-crosshair" : ""} onKeyDown={taste}
        onPointerDown={e => zeiger(e, "an")} onPointerMove={e => zeiger(e, "weg")} onPointerUp={e => zeiger(e, "los")}
        onPointerCancel={() => { zieht.current = false; }}>
        <Leinwand bild={bild} name="Kerze, Linse und Hauptstrahlen auf der optischen Bank" />
      </div>
      <p className="text-xs text-muted">Die gestrichelte senkrechte Linie verlängert die Linse: Zum Zeichnen darf ein Strahl auch dort knicken.</p>
    </>}>
      <Chips wahl={[["zeig", "Zeig es mir"], ["selbst", "Selbst zeichnen"]] as const} gewaehlt={modus}
        setze={m => { setModus(m); leeren(); }} />
      <Werte werte={[["Gegenstandsweite g", `${zahl(a.g)} cm`], ["Brennweite f", `${a.f} cm`]]} />

      {modus === "zeig" ? (
        <div className="space-y-2">
          {schritt === 0 && <p className="text-sm text-muted">Drei besondere Strahlen reichen, um das Bild zu finden.</p>}
          {schritt > 0 && <p className="text-sm">{SATZ[ARTEN[schritt - 1]](lupe)}</p>}
          {schritt >= 2 && (
            <p className="text-sm font-bold text-ok">
              {lupe ? "Die Verlängerungen treffen sich vor der Linse: Das Bild ist virtuell, aufrecht und größer."
                : `Wo sich die Strahlen treffen, entsteht das Bild: reell, kopfüber, b = ${zahl(bx)} cm, B = ${zahl(-by)} cm.`}
            </p>
          )}
          <button type="button" className="btn-primary min-h-10" onClick={() => (schritt < 3 ? setSchritt(schritt + 1) : setSchritt(0))}>
            {schritt < 3 ? "Weiter" : "Von vorn"}
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {gut && !geloest && <p role="status" className="text-sm font-bold text-ok">✓ {gut}</p>}
          {auftrag && <p className="text-sm">{auftrag}</p>}
          {!geloest && !tippen && (
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-secondary min-h-10 min-w-10" aria-label="Strahl nach oben drehen" onClick={() => drehe(1)}>▲</button>
              <button type="button" className="btn-secondary min-h-10 min-w-10" aria-label="Strahl nach unten drehen" onClick={() => drehe(-1)}>▼</button>
              <button type="button" className="btn-primary min-h-10" onClick={() => lege(grad)}>Festlegen</button>
            </div>
          )}
          {geloest && (
            <p className="text-sm font-bold text-ok">
              ✓ Getroffen! Der dritte Strahl geht auch durch diesen Punkt: b = {zahl(bx).replace("-", "−")} cm{lupe ? " (virtuelles Bild)" : ""}, B = {zahl(Math.abs(by))} cm.
            </p>
          )}
          <Tipp text={grund} titel="✋ Noch nicht"><p className="text-sm font-bold text-warn">✋ {grund}</p></Tipp>
        </div>
      )}

      <div className="border-t border-line pt-3 flex flex-wrap gap-2">
        <button type="button" className="btn-secondary min-h-10" onClick={() => neu(false)}>Neue Aufgabe</button>
        <button type="button" className="btn-secondary min-h-10" onClick={() => neu(true)}>🔍 Lupe (g kleiner als f)</button>
      </div>
    </Blatt>
  );
}
