"use client";
/** Die Ansicht der Lehrkraft, meist auf dem Beamer: der gedruckte Wald. Keine Namen, keine einzelne Wahl. */
import { useRef, useState } from "react";
import { BREIT, HOCH, maleWald } from "@/lib/satt/szene";
import { ART, ARTEN, gross, STUFE, type Art, type Buehne, type Runde, type SattLive, type Stand, type WaldBild } from "@/lib/satt/live";
import { Druck } from "./Druck";
import { Rueckblick } from "./Rueckblick";
import { FARBE } from "./stil";

const ANFANG: WaldBild = { stand: Object.fromEntries(ARTEN.map(a => [a, 100])) as Stand, pilze: 0, duerre: false };
const RUNDEN: [Runde, string, string][] = [
  ["wald", "Wald", "16 Jahre, ohne Erklärung. Damit anfangen."],
  ["fehlt", "Eine Art fehlt", "Nach vier Jahren verschwindet eine Art. Alle wetten, wen es am stärksten trifft."],
  ["duerre", "Dürre", "Sechs trockene Jahre. Welche Art hält sie aus?"],
];

function beschreibe(w: WaldBild): string {
  return `Druck des Waldes. ${ARTEN.map(a => `${ART[a].name} ${w.stand[a]}`).join(", ")}${w.duerre ? ". Es ist Dürre" : ""}.`;
}

export function Leitung({ b, live }: { b: Buehne; live: SattLive }) {
  const [runde, setRunde] = useState<Runde>("wald"), [raus, setRaus] = useState<Art>("maus"), [wahlJahr, setWahlJahr] = useState<number | null>(null);
  const kasten = useRef<HTMLElement>(null);
  const start = () => { setWahlJahr(null); live.sende("start", { runde, raus }); };
  const auswahl = (
    <div className="flex flex-col gap-3">
      <div className="grid sm:grid-cols-3 gap-3" role="group" aria-label="Runde wählen">
        {RUNDEN.map(([id, t, u]) => (
          <button key={id} type="button" className="st-block" aria-pressed={runde === id} onClick={() => setRunde(id)}><span className="block text-xl">{t}</span><span className="block text-sm font-semibold opacity-80">{u}</span></button>
        ))}
      </div>
      {runde === "fehlt" && (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Welche Art verschwindet?">
          <span className="font-bold">Es verschwindet:</span>
          {ARTEN.map(a => <button key={a} type="button" className="st-block !py-1 !px-3 !border-2" style={{ "--f": FARBE[ART[a].stufe] } as React.CSSProperties} aria-pressed={raus === a} onClick={() => setRaus(a)}>{ART[a].name}</button>)}
        </div>
      )}
    </div>
  );

  if (b.phase === "lobby") {
    return (
      <section className="st-papier rounded-2xl overflow-hidden">
        <Druck mass={[BREIT, HOCH]} schluessel="anfang" name={beschreibe(ANFANG)} male={(g, t) => maleWald(g, ANFANG, t)} />
        <div className="p-5 flex flex-col gap-5">
          <div className="flex flex-wrap items-end gap-x-8 gap-y-2">
            <h2 className="st-holz st-druck text-7xl">SATT</h2>
            <p className="text-xl font-bold max-w-xl">Ihr seid der Wald. Fresst, um zu leben.</p>
            <p className="ml-auto text-right"><span className="st-holz text-5xl tabular-nums">{b.spieler}</span> <span className="font-bold">{b.spieler === 1 ? "Person ist da" : "Leute sind da"}</span></p>
          </div>
          {auswahl}
          <div className="flex flex-wrap items-center gap-4">
            <button type="button" className="st-block text-xl" data-voll="true" style={{ "--f": FARBE[3] } as React.CSSProperties} disabled={b.spieler === 0} onClick={start}>▶ Runde starten</button>
            <p className="st-leise text-sm">{b.spieler > 0 && b.spieler < 8 ? "Ab acht Leuten ist jede Art besetzt. Bis dahin spielt der Computer die übrigen." : "Eine Runde dauert etwa sechs Minuten."}</p>
          </div>
        </div>
      </section>
    );
  }

  const ende = b.phase === "ende", r = b.rueckblick, letztes = r ? r.verlauf.length - 1 : 0, jahr = ende && wahlJahr !== null ? Math.min(wahlJahr, letztes) : ende ? letztes : b.jahr;
  const bild: WaldBild = ende && r
    ? { stand: r.verlauf[jahr], pilze: jahr === letztes ? b.wald?.pilze ?? 0 : 0, duerre: !!r.duerre && jahr > r.duerre[0] && jahr <= r.duerre[1] }
    : b.wald ?? ANFANG;
  const satz = b.phase === "wahl" ? `${b.fertig} von ${b.von} haben gewählt` : b.phase === "wette" ? `${b.fertig} von ${b.von} haben gewettet` : b.phase === "druck" ? "Das Jahr wird gedruckt" : "";

  return (
    <div className="flex flex-col gap-4">
      <section ref={kasten} className="st-papier st-buehne rounded-2xl overflow-hidden">
        <div className="st-bild">
          <Druck mass={[BREIT, HOCH]} schluessel={`${jahr}-${JSON.stringify(bild)}`} walze={!ende} duerre={bild.duerre} name={beschreibe(bild)} male={(g, t) => maleWald(g, bild, t)} />
        </div>
        <div className="flex flex-wrap items-center gap-x-8 gap-y-2 px-5 pb-4 pt-1">
          <p key={`${b.phase === "wahl" ? jahr + 1 : jahr}`} className="st-holz st-druck st-stempel text-6xl tabular-nums">Jahr {b.phase === "wahl" ? jahr + 1 : jahr}</p>
          {b.phase === "wette"
            ? <p className="text-2xl font-black flex-1 min-w-60">{b.raus ? `${gross(ART[b.raus].mit)} fehlt.` : "Es regnet nicht mehr."} Wen trifft es am stärksten?</p>
            : bild.duerre && <p className="st-holz text-3xl" style={{ color: FARBE[3] }}>Dürre</p>}
          {!ende && (
            <div className="ml-auto w-72 max-w-full flex flex-col gap-1">
              <p className="font-bold flex justify-between gap-3"><span>{b.pause ? "Pause" : satz}</span>{b.phase !== "druck" && <span className="tabular-nums">{b.rest} s</span>}</p>
              <div className="st-uhr" aria-hidden="true"><div style={{ width: `${Math.min(100, (b.rest / (b.phase === "wette" ? 25 : b.phase === "druck" ? 5 : 20)) * 100)}%` }} /></div>
            </div>
          )}
        </div>
      </section>
      <div className="flex flex-wrap gap-2">
        {!ende && <button type="button" className="btn-secondary" onClick={() => live.sende("pause", { an: !b.pause })}>{b.pause ? "▶ Weiter" : "⏸ Pause"}</button>}
        {!ende && !b.pause && <button type="button" className="btn-secondary" onClick={() => live.sende("weiter")}>⏭ Nicht länger warten</button>}
        {!ende && <button type="button" className="btn-secondary" onClick={() => live.sende("ende")}>Beenden und Rückblick</button>}
        <button type="button" className="btn-secondary" onClick={() => void kasten.current?.requestFullscreen?.().catch(() => {})}>⛶ Bild im Vollbild</button>
        <span className="text-sm text-muted self-center">{Object.values(STUFE).map((s, i) => `${s} ${["blaugrün", "schwarz", "rot"][i]}`).join(", ")}. Ein weißer Umriss heißt: Diese Art gibt es nicht mehr.</span>
      </div>
      {ende && r && <>
        <Rueckblick d={r} jahr={jahr} setJahr={setWahlJahr} raus={b.raus} />
        <section className="st-papier rounded-2xl p-5 flex flex-col gap-4">
          <h2 className="st-holz text-2xl">Noch eine Runde?</h2>
          {auswahl}
          <button type="button" className="st-block self-start text-xl" data-voll="true" style={{ "--f": FARBE[3] } as React.CSSProperties} disabled={b.spieler === 0} onClick={start}>▶ Runde starten</button>
        </section>
      </>}
    </div>
  );
}
