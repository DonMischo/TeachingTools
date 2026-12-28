"use client";
/**
 * SATT: Der Raum ist ein Wald, jedes Handy ein Bestand einer Art. Vorn wird jedes Jahr ein neuer Linolschnitt gedruckt.
 * Entwurf und Regeln: docs/plan-satt.md. Der Wald lebt im Server (api/satt_wald.py, api/routers/satt.py).
 */
import { useEffect, useRef, type ReactNode } from "react";
import { SimKopf } from "@/components/SimKopf";
import { useLiveZugang } from "@/hooks/useLiveZugang";
import { useStandMelden } from "@/hooks/useSimStand";
import { useSattLive } from "@/lib/satt/live";
import { Handy } from "./Handy";
import { Leitung } from "./Leitung";
import { Rau, StStil } from "./stil";

export default function Satt({ action }: { action?: ReactNode }) {
  const zugang = useLiveZugang("satt");
  const live = useSattLive(zugang);
  const { ich, buehne, verbunden, abgelehnt } = live;
  const { melden } = useStandMelden("satt", "Im Wald");

  // Eine Runde zählt einmal, wenn dieses Gerät sie laufen sah und sie dann endet.
  const lief = useRef(false);
  const phase = ich?.phase, hoch = Math.max(0, ...(ich?.ich?.verlauf ?? []).map(v => v[1]));
  useEffect(() => {
    if (phase === "wahl") lief.current = true;
    else if (phase === "ende" && lief.current) {
      lief.current = false;
      melden.gespielt("bestand", hoch, `SATT zu Ende: höchster Bestand ${hoch}`);
    }
  }, [phase, hoch, melden]);

  return (
    <div className="page">
      <StStil /><Rau />
      <SimKopf titel="🐇 SATT" action={action}>
        Der Raum ist ein Wald, und ihr lebt darin. Wer nicht frisst, stirbt. Und wenn alle sich satt fressen?
      </SimKopf>
      {!zugang ? (
        <section className="st-papier rounded-2xl p-6 flex flex-col gap-2 max-w-2xl">
          <h2 className="st-holz text-2xl">Dafür braucht ihr eine Sitzung</h2>
          <p>Die Lehrkraft startet oben rechts eine Sitzung (»📱 Zum Mitmachen«), alle treten mit dem Code bei. Vorn wird der Wald gedruckt, auf jedem Handy lebt ein Teil davon.</p>
          <p className="st-leise text-sm">Ab vier Leuten. Eine Runde dauert etwa sechs Minuten.</p>
        </section>
      ) : abgelehnt ? <p className="card p-5 font-bold text-bad" role="alert">{abgelehnt}</p>
        : <>
          {!verbunden && (ich || buehne) && <p className="text-sm font-bold text-warn" role="status">Die Verbindung ist weg. Ich versuche es noch einmal …</p>}
          {buehne ? <Leitung b={buehne} live={live} /> : ich ? <Handy ich={ich} live={live} /> : <p className="card p-5 text-muted">Verbinde mit dem Raum …</p>}
        </>}
    </div>
  );
}
