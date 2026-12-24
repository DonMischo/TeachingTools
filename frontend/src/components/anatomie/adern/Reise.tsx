"use client";
/** Blatt »Reise eines Blutkörperchens«: an jeder Verzweigung die richtige Ader wählen und Sauerstoff liefern. */
import { useEffect, useMemo, useState } from "react";
import { Blatt, Chips } from "@/components/anatomie/auge/bedienung";
import { useAngesehen, useEinstellungen } from "@/components/anatomie/Einstellungen";
import { Buehne, gemerkt, useTakt, wenigBewegung } from "@/components/anatomie/ohr/buehne";
import { TeilKarte } from "@/components/anatomie/TeilKarte";
import { useSimMelden } from "@/hooks/useSimStand";
import { ADERN_SAMMLUNG } from "@/lib/anatomie/adern/ansichten";
import {
  RUECKWEG, ausschnitt, heimwaerts, naechsterHalt, start, uebersicht, waehle, weiter, type Stand,
} from "@/lib/anatomie/reise/fahrt";
import { TEILCHEN, mitLeben, teilchenIn, zeichneNahbild } from "@/lib/anatomie/reise/nahbild";
import { AUFTRAEGE, kreuzung, ziel, type Strecke, type Wahl } from "@/lib/anatomie/reise/netz";
import { name, teil, type Namen } from "@/lib/anatomie/teile";
import type { SchichtBild } from "@/lib/anatomie/sammlung";
import type { TeilImBild } from "@/lib/anatomie/typen";

/** »Bring Sauerstoff in …« */
const WOHIN: Record<(typeof AUFTRAEGE)[number], string> = {
  bizeps: "den linken Bizeps", wade: "den linken Wadenmuskel", kaumuskel: "den linken Kaumuskel",
  oberschenkel: "den vorderen Oberschenkelmuskel", herzmuskel: "den Herzmuskel", schienbein: "den vorderen Schienbeinmuskel",
};

const UNTERWEGS: Partial<Record<Strecke, string>> = {
  "v-pfortader": "Ausnahme: Dieses Blut fließt durch die Pfortader erst zur Leber und dann zum Herzen.",
  "rechtes-herz": "Du fließt durch den rechten Vorhof in die rechte Herzkammer.",
  "a-pulmonalis": "Die Lungenarterie führt vom Herzen weg, darum heißt sie Arterie. Ihr Blut ist aber sauerstoffarm.",
  "v-pulmonalis": "In der Lunge hast du neuen Sauerstoff geladen. Jetzt bist du wieder hellrot.",
};

const knopf = (w: Wahl, namen: Namen) =>
  `${name(teil(w.ader), namen)}${w.seite ? ` (${w.seite})` : ""}${w.zusatz ? `, ${w.zusatz}` : ""}`;

export default function Reise() {
  const { namen } = useEinstellungen();
  const angesehen = useAngesehen();
  const melden = useSimMelden();
  const [lagen, setLagen] = useState<SchichtBild[]>();
  const [z, setZ] = useState<Stand>(() => start(AUFTRAEGE[0]));
  const [pause, setPause] = useState(() => wenigBewegung());
  const [zeit, setZeit] = useState(0);
  const [erledigt, setErledigt] = useState<string[]>([]);
  /** Fehlversuche je offenem Auftrag, damit »Von vorn« sie nicht vergisst */
  const [umwege, setUmwege] = useState<Record<string, number>>({});
  const [gereist, setGereist] = useState(false);
  const [gewaehlt, setGewaehlt] = useState<TeilImBild | null>(null);
  useEffect(() => { void ADERN_SAMMLUNG.lade("adern-koerper-vorn").then(setLagen); }, []);

  const auftrag = z.auftrag as (typeof AUFTRAEGE)[number];
  const faehrt = z.phase === "unterwegs" || z.phase === "heim" || z.phase === "lunge";

  /** Neuen Stand übernehmen und dabei Lieferung und erste Runde melden */
  const nimm = (neu: Stand) => {
    setZ(neu);
    if (neu.phase === z.phase && neu.an === z.an && neu.runde === z.runde) return;
    setGewaehlt(null);
    if (neu.phase === "nahbild") {
      const bisher = neu.runde - 1;
      setUmwege(u => ({ ...u, [neu.auftrag]: neu.an === neu.auftrag ? 0 : neu.runde }));
      if (neu.an !== neu.auftrag) return;
      setErledigt(e => [...e, neu.auftrag]);
      melden.geloest("blutreise", !bisher, `Sauerstoff in ${WOHIN[auftrag]} geliefert${bisher ? ` mit ${bisher} ${bisher === 1 ? "Umweg" : "Umwegen"}` : ""}`);
    }
    if (!gereist && (neu.phase === "fertig" || neu.runde > z.runde)) {
      setGereist(true);
      melden.erkundet("Eine Runde durch den Körper gereist", "blutreise");
    }
  };
  // Wer wenig Bewegung möchte, springt von Halt zu Halt.
  const losfahren = (neu: Stand) => nimm(wenigBewegung() ? naechsterHalt(neu) : neu);
  const beginne = (a: string) => { setZ({ ...start(a), runde: 1 + (umwege[a] ?? 0) }); setGewaehlt(null); };

  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      const n = "1234".indexOf(e.key);
      if (n < 0 || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).matches?.("input, textarea, select")) return;
      if (z.phase === "kreuzung") losfahren(waehle(z, n));
    };
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  });

  const ref = useTakt(s => {
    setZeit(t => t + s);
    if (faehrt) nimm(weiter(z, s));
  }, !pause && (faehrt || z.phase === "nahbild"));

  const bild = lagen?.[z.phase === "heim" ? 1 : 2].bild;
  const { phase, an, weg, runde } = z;
  // Die Übersicht wird nur alle paar Bildpunkte Weg neu gezeichnet.
  const grob = faehrt ? Math.floor(z.s / 8) * 8 : z.s;
  const karte = useMemo(() => bild && uebersicht(bild, { phase, auftrag, an, weg, runde, s: grob }), [bild, phase, auftrag, an, weg, runde, grob]);

  const hier = phase === "kreuzung" ? kreuzung(an)! : null;
  const dort = ziel(an);
  const richtig = an === auftrag;
  const strecke = weg[weg.length - 1];
  const art = dort?.art;
  const nah = phase === "nahbild" && art ? mitLeben(gemerkt(`reise-${art}`, () => zeichneNahbild(art)), art, zeit) : null;
  const tippe = (t: TeilImBild | null) => {
    const gefaess = t && ADERN_SAMMLUNG.teile.some(a => a.id === t.teil) ? t : null;
    setGewaehlt(gefaess);
    if (gefaess) angesehen(gefaess.teil);
  };

  return (
    <div ref={ref} className="flex flex-col gap-4">
      <Chips wahl={AUFTRAEGE.map(a => [a, `${ziel(a)!.name}${erledigt.includes(a) ? " ✓" : ""}`] as const)}
        gewaehlt={auftrag} setze={beginne} />
      <p className="font-black">
        Du bist ein rotes Blutkörperchen. Dein Auftrag: Bring Sauerstoff in {WOHIN[auftrag]}. <span className="chip">Runde {runde}</span>
      </p>
      <Blatt bild={!bild ? <p role="status">Das Bild wird geladen.</p> : <>
        {nah ? (
          <>
            <Buehne bild={nah} name={`Nahbild: Haargefäß, ${dort!.name}`} />
            <ul aria-label="Legende" className="flex flex-wrap gap-x-4 text-sm">
              {teilchenIn(art!).map(t => <li key={t}>{TEILCHEN[t].text}</li>)}
            </ul>
          </>
        ) : (
          <div className="mx-auto max-w-[594px]">
            <Buehne bild={ausschnitt(bild, z, Math.floor(zeit * 6))} name="Ausschnitt um dein Blutkörperchen" onTipp={tippe} />
          </div>
        )}

        {hier && (
          <>
            <p role="status" className="text-sm font-bold">{hier.ort} Welche Ader nimmst du?</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {hier.wahl.map((w, n) => (
                <button key={w.strecke} type="button" className="btn-secondary min-h-10 text-left" onClick={() => losfahren(waehle(z, n))}>
                  <strong>{n + 1}</strong> {knopf(w, namen)}
                </button>
              ))}
            </div>
          </>
        )}

        {faehrt && (
          <p role="status" className="text-sm">
            {phase === "unterwegs" ? "Du treibst mit dem Blut. Jeder Herzschlag schiebt dich an." : (
              <>
                {RUECKWEG[strecke] && <strong>{name(teil(RUECKWEG[strecke]), namen)}. </strong>}
                {UNTERWEGS[strecke] ?? "Du fließt zurück zum Herzen."}
              </>
            )}
          </p>
        )}

        {phase === "nahbild" && dort && (
          <div role="status" className="text-sm space-y-1">
            <p className={`font-bold ${richtig ? "text-ok" : "text-warn"}`}>
              {richtig ? `✓ Angekommen: ${dort.name}. Du gibst deinen Sauerstoff ab.`
                : `✗ ${dort.name}. Hier wolltest du nicht hin. Dein Auftrag war, Sauerstoff in ${WOHIN[auftrag]} zu bringen.`}
            </p>
            <p>{dort.text}</p>
            {!richtig && (
              <p>Deinen Sauerstoff gibst du trotzdem hier ab.{runde === 1 && " Umdrehen kann ein Blutkörperchen nicht."} Du musst einmal ganz herum: zurück zum Herzen, durch die Lunge und von vorn.</p>
            )}
          </div>
        )}

        {phase === "fertig" && (
          <p role="status" className="text-sm font-bold text-ok">
            ✓ Geschafft! Du bist wieder in der linken Herzkammer. {runde === 1 ? "Ohne Umweg." : `Du hast ${runde} Runden gebraucht.`}
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          {phase === "nahbild" && (
            <button type="button" className="btn-primary min-h-10" onClick={() => losfahren(heimwaerts(z))}>Zurück zum Herzen</button>
          )}
          {phase === "fertig" && (
            <button type="button" className="btn-primary min-h-10"
              onClick={() => beginne(AUFTRAEGE.find(a => !erledigt.includes(a)) ?? AUFTRAEGE[(AUFTRAEGE.indexOf(auftrag) + 1) % AUFTRAEGE.length])}>
              Nächster Auftrag
            </button>
          )}
          {(faehrt || phase === "nahbild") && (
            <button type="button" className="btn-secondary min-h-10" onClick={() => setPause(!pause)}>{pause ? "▶ Abspielen" : "⏸ Pause"}</button>
          )}
          {faehrt && <button type="button" className="btn-secondary min-h-10" onClick={() => nimm(naechsterHalt(z))}>⏭ Schneller</button>}
          <button type="button" className="btn-secondary min-h-10" onClick={() => beginne(auftrag)}>↺ Von vorn</button>
        </div>
      </>}>
        {karte && (
          <div className="mx-auto max-w-[200px] lg:max-w-[280px]">
            <Buehne bild={karte} name={`Übersicht: dein Weg, der Ring zeigt das Ziel ${ziel(auftrag)!.name}`} maxStufe={1.4} />
          </div>
        )}
        <p className="text-sm text-muted">Gelber Ring: dein Ziel. Rote Linie: Hinweg. Hellblaue Linie: Rückweg. Die Ader, in der du treibst, ist auch hinter Knochen eingezeichnet.</p>
        {(phase === "fertig" || (runde > 1 && an === "klappe")) && (
          <div className="text-sm space-y-1">
            <p>In Ruhe dauert eine Runde im Mittel etwa eine Minute: Du hast rund 5 Liter Blut, und das Herz pumpt rund 5 Liter in der Minute. Kurze Wege, etwa durch den Herzmuskel, gehen viel schneller. Hier ist die Zeit nicht maßstäblich.</p>
            <p>Auf jeder Runde geht es durch das rechte Herz in die Lungenarterie. Sie führt vom Herzen weg, darum heißt sie Arterie, ihr Blut ist aber sauerstoffarm. Erst in der Lunge wirst du wieder hellrot.</p>
            <p>Ein rotes Blutkörperchen lebt etwa 120 Tage und trägt rund 270 Millionen Moleküle Hämoglobin.</p>
          </div>
        )}
        <p className="text-xs text-muted">Vereinfacht: Adern verzweigen sich viel öfter als hier. Ein Blutkörperchen kann nicht wählen, es gerät durch Zufall in einen Ast. In Ruhe gibt es am Ziel auch nur etwa ein Viertel seines Sauerstoffs ab, nicht alles.</p>
      </Blatt>

      {gewaehlt && <TeilKarte gewaehlt={gewaehlt} />}
    </div>
  );
}
