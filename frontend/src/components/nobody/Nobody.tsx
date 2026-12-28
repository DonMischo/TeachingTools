"use client";
/**
 * Nobody, erster Schritt: der Wurm-Test. Alle im Raum sind Nervenzellen eines Wurms, niemand steuert ihn.
 * Entwurf und Regeln: docs/plan-nobody.md. Der Raum lebt im Server (api/routers/nobody.py).
 */
import { useEffect, useRef, type ReactNode } from "react";
import { SimKopf } from "@/components/SimKopf";
import { useLiveZugang } from "@/hooks/useLiveZugang";
import { useStandMelden } from "@/hooks/useSimStand";
import { useNobodyLive } from "@/lib/nobody/live";
import { Handy } from "./Handy";
import { Leitung } from "./Leitung";
import { NbStil } from "./stil";

export default function Nobody({ action }: { action?: ReactNode }) {
  const zugang = useLiveZugang("nobody");
  const live = useNobodyLive(zugang);
  const { ich, buehne, verbunden, abgelehnt } = live;
  const { melden } = useStandMelden("nobody", "Wurm-Test");

  // Eine Runde zählt einmal, wenn dieses Gerät sie laufen sah und sie dann endet.
  const lief = useRef(false);
  const phase = ich?.phase, lichter = ich?.lichter ?? 0;
  useEffect(() => {
    if (phase === "laeuft") lief.current = true;
    else if (phase === "ende" && lief.current) {
      lief.current = false;
      melden.gespielt("wurm", lichter, `Wurm-Test zu Ende: ${lichter} ${lichter === 1 ? "Licht" : "Lichter"}`);
    }
  }, [phase, lichter, melden]);

  return (
    <div className="page">
      <NbStil />
      <SimKopf titel="🪱 Nobody" action={action}>
        Ein Wurm lebt, und niemand steuert ihn: Alle im Raum sind seine Nervenzellen. Findet er zum Licht?
      </SimKopf>
      {!zugang ? (
        <section className="card nb-dunkel p-6 flex flex-col gap-2 max-w-2xl">
          <h2 className="text-xl font-black">Dafür braucht ihr eine Sitzung</h2>
          <p>Die Lehrkraft startet oben rechts eine Sitzung (»📱 Zum Mitmachen«), alle treten mit dem Code bei. Vorn läuft der Wurm, auf jedem Handy leuchtet ein Punkt.</p>
          <p className="nb-leise text-sm">Ab vier Leuten, am besten acht je Wurm. Eine Runde dauert fünf Minuten.</p>
        </section>
      ) : abgelehnt ? <p className="card p-5 font-bold text-bad" role="alert">{abgelehnt}</p>
        : <>
          {!verbunden && (ich || buehne) && <p className="text-sm font-bold text-warn" role="status">Die Verbindung ist weg. Ich versuche es noch einmal …</p>}
          {buehne ? <Leitung b={buehne} live={live} /> : ich ? <Handy ich={ich} live={live} /> : <p className="card p-5 text-muted">Verbinde mit dem Raum …</p>}
        </>}
    </div>
  );
}
