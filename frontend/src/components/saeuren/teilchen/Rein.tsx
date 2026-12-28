"use client";
/** Der reine Stoff unter der Lupe, ohne Wasser: Gas fliegt, Flüssigkeit wackelt, Gitter zittert am Platz. */
import { useMemo, useRef } from "react";
import type { LoesId } from "@/lib/saeuren/protonen";
import { radius } from "@/lib/saeuren/teilchenwelt";
import { kugel, teilFarbe } from "../Lupe";
import { flaeche, useTakt } from "../useTakt";
import { reinerStoff, ZUSTAND } from "./stoffwelt";

export function Rein({ id, name }: { id: LoesId; name: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const zeit = useRef(0);
  const teile = useMemo(() => reinerStoff(id), [id]);
  useTakt(dt => {
    zeit.current += dt;
    const f = flaeche(ref.current);
    if (!f) return;
    const { g, b, h } = f, t = zeit.current, art = ZUSTAND[id];
    g.fillStyle = "#111820"; g.fillRect(0, 0, b, h);
    const weit = art === "gas" ? 0.07 : art === "fluessig" ? 0.012 : 0.003;
    const tempo = art === "gas" ? 1.3 : art === "fluessig" ? 3 : 14;
    teile.forEach((p, i) => {
      const x = p.x + Math.sin(t * tempo + i * 2.4) * weit, y = p.y + Math.cos(t * tempo * 0.8 + i * 1.7) * weit;
      kugel(g, x * b, y * b, radius(p) * b, teilFarbe(p), p.text);
    });
  });
  return <canvas ref={ref} role="img" aria-label={name} className="block w-full rounded-3xl" style={{ aspectRatio: "1 / 0.8" }} />;
}
