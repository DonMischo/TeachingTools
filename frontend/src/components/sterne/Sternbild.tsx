"use client";
/** Die Bühne für alle Blätter: 3D oder gezeichnet. `ansicht` wird vor jedem Bild gefragt, `takt` läuft in beiden Ansichten gleich. */
import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { useTakt } from "@/components/bausteine/useTakt";
import { Buehne3D } from "@/components/blockbild/Buehne3D";
import type { Ansicht, SternSzene } from "@/lib/sterne/szene";
import { zeichne } from "./zeichne";

const lade = (box: HTMLElement, opt: ConstructorParameters<typeof SternSzene>[1]) => import("@/lib/sterne/szene").then(m => new m.SternSzene(box, opt));
export function Sternbild({ ansicht, takt, titel, untertitel, leiste, children }: { ansicht: () => Ansicht; takt?: (dt: number) => void; titel: string; untertitel?: string | null; leiste?: ReactNode; children?: ReactNode }) {
  const bild = useRef<HTMLCanvasElement>(null), rufe = useRef(ansicht); useEffect(() => { rufe.current = ansicht; });
  useTakt(dt => { takt?.(dt); if (bild.current) zeichne(bild.current, rufe.current()); });
  const stelle = useCallback((s: SternSzene) => { s.ansicht = rufe.current(); }, []);
  return <Buehne3D<SternSzene> name="sterne" lade={lade} stelle={stelle} untertitel={untertitel} leiste={leiste} schema={<canvas ref={bild} role="img" aria-label={titel} className="w-full rounded-2xl border border-line" style={{ aspectRatio: "16 / 9" }} />}>{children}</Buehne3D>;
}
