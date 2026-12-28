"use client";
/** Teil »Kreisläufe«: Vorzeichen setzen, vermuten, anstoßen. */
import { useState } from "react";
import { Tipp } from "@/components/begleiterin/Tipp";
import { useSimMelden } from "@/hooks/useSimStand";
import { KREISLAEUFE, runde, verstaerkt, type Kreislauf, type Vorzeichen } from "@/lib/klima/kippen";
import { dazu, type BlattProps } from "@/lib/klima/sitzung";
import { useTakt } from "../useTakt";
import { Ring } from "./Ring";

const JE_PFEIL = 0.6, RUNDEN = 3;
/** Manche Titel verraten die Antwort: bis zur Lösung steht dort etwas Neutrales. */
const VORHER: Record<string, string> = { strahlung: "Wärme ins All", stein: "Regen und Gestein" };

type Stand = { zeichen: (Vorzeichen | null)[]; vermutung: boolean | null; falsch: boolean[]; zeit: number | null };
const neu = (k: Kreislauf): Stand => ({ zeichen: k.pfeile.map(() => null), vermutung: null, falsch: [], zeit: null });

export function Kreise({ fortschritt, aendere }: BlattProps) {
  const melden = useSimMelden();
  const [k, setK] = useState(KREISLAEUFE[0]);
  const [stand, setStand] = useState<Stand>(() => neu(KREISLAEUFE[0]));
  const n = k.groessen.length, ende = n * JE_PFEIL * RUNDEN;
  const laeuft = stand.zeit !== null && stand.zeit < ende, fertig = stand.zeit !== null && stand.zeit >= ende;
  useTakt(dt => setStand(s => (s.zeit === null ? s : { ...s, zeit: Math.min(ende, s.zeit + dt) })), laeuft);

  const geloeste = KREISLAEUFE.filter(x => fortschritt.geloest.includes(`kreis:${x.id}`));
  const offenerTitel = (x: Kreislauf) => (geloeste.includes(x) && !(x === k && laeuft) ? x.titel : VORHER[x.id] ?? x.titel);
  const waehle = (x: Kreislauf) => { setK(x); setStand(neu(x)); };
  const pfeil = (i: number) => setStand(s => ({
    ...s, zeit: null, falsch: s.falsch.map((f, j) => (j === i ? false : f)),
    zeichen: s.zeichen.map((v, j) => (j === i ? (v === 1 ? -1 : 1) : v)),
  }));
  const bereit = stand.zeichen.every(v => v !== null) && stand.vermutung !== null;

  const anstossen = () => {
    const falsch = k.pfeile.map((v, i) => stand.zeichen[i] !== v), ok = !falsch.some(Boolean);
    const still = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    setStand({ ...stand, falsch, zeit: ok ? (still ? ende : 0) : null });
    melden.geloest("kreis", ok, k.titel);
    if (ok) aendere(a => ({ ...a, geloest: dazu(a.geloest, `kreis:${k.id}`) }));
  };

  // Wo der Puls gerade ist und wie stark jede Größe ausschlägt
  const schrittNr = stand.zeit === null ? 0 : Math.min(n * RUNDEN - 1, Math.floor(stand.zeit / JE_PFEIL));
  const vorzeichen = runde(k, 1), auf = verstaerkt(k.pfeile);
  const werte = k.groessen.map((_, i) => {
    if (stand.zeit === null) return 0;
    const erreicht = fertig ? RUNDEN - 1 : Math.floor((schrittNr - i) / n);
    if (erreicht < 0) return 0;
    return vorzeichen[i] * (auf ? Math.min(1, 0.4 + 0.3 * erreicht) : 0.8 * 0.4 ** erreicht);
  });
  const puls = laeuft ? { pfeil: schrittNr % n, anteil: (stand.zeit! / JE_PFEIL) % 1 } : null;
  const falsche = stand.falsch.map((f, i) => (f ? i : -1)).filter(i => i >= 0);

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div role="group" aria-label="Kreislauf wählen" className="flex flex-wrap gap-1.5">
        {KREISLAEUFE.map(x => (
          <button key={x.id} type="button" aria-pressed={x === k} onClick={() => waehle(x)} className={`chip ${x === k ? "chip-on" : ""}`}>
            {x.icon} {offenerTitel(x)}{geloeste.includes(x) ? " ✓" : ""}
          </button>
        ))}
      </div>
      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <section className="card min-w-0 p-2" data-lexi="kreis">
          <Ring k={k} zeichen={stand.zeichen} falsch={stand.falsch} onPfeil={pfeil} werte={werte} puls={puls} />
        </section>
        <section className="card flex min-w-0 flex-col gap-3 p-3">
          <p className="text-sm">Tipp jeden Pfeil an: <b>+</b> heißt »je mehr, desto mehr«, <b>−</b> heißt »je mehr, desto weniger«.</p>
          <p className="text-sm font-bold">Was vermutest du? Die Temperatur steigt ein wenig. Dann wird dieser Kreislauf sie …</p>
          <div role="group" aria-label="Deine Vermutung" className="flex flex-wrap gap-1.5">
            {([[true, "… noch weiter treiben (verstärkt sich)"], [false, "… wieder zurückholen (bremst sich)"]] as const).map(([v, name]) => (
              <button key={name} type="button" aria-pressed={stand.vermutung === v} disabled={laeuft} onClick={() => setStand({ ...stand, vermutung: v, zeit: null })}
                className={`chip ${stand.vermutung === v ? "chip-on" : ""}`}>{name}</button>
            ))}
          </div>
          <button type="button" className="btn-primary self-start" data-lexi="anstossen" disabled={!bereit || laeuft} onClick={anstossen}>Anstoßen</button>
          {falsche.length > 0 && (
            <div role="status" className="rounded-xl border border-bad/40 p-2 text-sm">
              <p className="font-bold text-bad">{falsche.length === 1 ? "Ein Pfeil stimmt" : `${falsche.length} Pfeile stimmen`} noch nicht.</p>
              {falsche.map(i => (
                <p key={i}>Stell dir vor, »{k.groessen[i].name}« nimmt zu. Gibt es dann mehr oder weniger »{k.groessen[(i + 1) % n].name}«?</p>
              ))}
            </div>
          )}
          {laeuft && <p role="status" className="text-sm text-muted">Der Anstoß läuft im Kreis herum …</p>}
          {fertig && (
            <div role="status" className="rounded-xl border border-ok/40 bg-ok/10 p-2 text-sm">
              <p className="font-extrabold text-ok">
                {stand.vermutung === auf ? "Richtig vermutet: " : "Anders als vermutet: "}{auf ? "Der Kreislauf verstärkt sich." : "Der Kreislauf bremst sich."}
              </p>
              <p>{k.merke}</p>
              <p className="text-muted">Dauer: {k.tempo}</p>
            </div>
          )}
          <Tipp text={geloeste.length >= 3 && !laeuft ? "Zähl die Minuszeichen im Kreis. Eine gerade Zahl (auch null) verstärkt, eine ungerade bremst." : null} titel="🔎 Entdeckt" />
        </section>
      </div>
    </div>
  );
}
