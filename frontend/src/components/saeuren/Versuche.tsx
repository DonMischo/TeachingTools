"use client";
/** Blatt »Versuche«: sieben Schulversuche, erst vorhersagen, dann zusehen und erklären (Daten: lib/saeuren/versuche). */
import { useState } from "react";
import { dazu, type BlattProps } from "@/lib/saeuren/sitzung";
import { HINWEIS, VERSUCHE, type VersuchId } from "@/lib/saeuren/versuche";
import Ablauf from "./versuche/Ablauf";
import { Bildchen } from "./versuche/Bildchen";

export default function Versuche({ fortschritt, aendere }: BlattProps) {
  const [offen, setOffen] = useState<VersuchId | null>(null);
  const versuch = VERSUCHE.find(v => v.id === offen);
  return (
    <div className="flex flex-col gap-4">
      <p className="card p-3 text-sm font-bold">⚠️ {HINWEIS}</p>
      {versuch ? (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className="btn-secondary" onClick={() => setOffen(null)}>← Alle Versuche</button>
            <h2 className="text-xl font-bold">{versuch.titel}</h2>
            {fortschritt.versuche.includes(versuch.id) && <span className="text-sm font-bold text-ok">✓ erledigt</span>}
          </div>
          <Ablauf key={versuch.id} versuch={versuch} geschafft={() => aendere(f => ({ ...f, versuche: dazu(f.versuche, versuch.id) }))} />
        </>
      ) : (
        ([8, 10] as const).map(klasse => (
          <section key={klasse} className="flex flex-col gap-2">
            <h2 className="text-lg font-bold">Klasse {klasse}</h2>
            <ul className="grid gap-3 grid-cols-[repeat(auto-fill,minmax(13rem,1fr))]">
              {VERSUCHE.filter(v => v.klasse === klasse).map(v => (
                <li key={v.id}>
                  <button type="button" onClick={() => setOffen(v.id)} className="card w-full h-full p-3 flex flex-col gap-2 text-left hover:bg-surface-hover">
                    <Bildchen id={v.id} />
                    <span className="font-bold">{v.titel}</span>
                    <span className="text-sm text-muted">{v.frage}</span>
                    {fortschritt.versuche.includes(v.id) && <span className="text-sm font-bold text-ok">✓ erledigt</span>}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
