"use client";
/**
 * Bibliothek einer Aktivität: die Sätze der Lehrkraft (eigene und geteilte) als
 * Kartenraster, wie die Übersicht des TaskCrawlers. Der erste Schritt des
 * gemeinsamen Ablaufs: **Satz wählen** → Sitzung anlegen → starten
 * (`SatzSitzungen` auf der Satzseite, Host-Seite mit `SitzungKopf`).
 *
 * Die Komponente kennt die Aktivität nicht: Aufrufer liefern Zeilen und Pfade.
 */
import Link from "next/link";
import type { ReactNode } from "react";

export type SatzZeile = {
  id: number;
  titel: string;
  fach?: string;
  geteilt?: boolean;
  /** Der Satz gehört mir; sonst »von …« und kein Löschen */
  eigen: boolean;
  autor?: string;
  /** Kurze Fakten, z. B. »12 Karten« */
  info?: string[];
};

export function SatzBibliothek({ zeilen, laedt, leer, hrefFuer, onLoeschen, kopf, vor }: {
  zeilen: SatzZeile[];
  laedt?: boolean;
  leer?: ReactNode;
  /** Seite des Satzes (Bearbeiten und Sitzungen) */
  hrefFuer: (id: number) => string;
  onLoeschen?: (z: SatzZeile) => void;
  /** Knöpfe über dem Raster (Neu, Hochladen …) */
  kopf?: ReactNode;
  /** Hinweis oder Karte vor dem Raster */
  vor?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4">
      {kopf && <div className="flex flex-wrap items-center gap-2">{kopf}</div>}
      {vor}
      {laedt ? (
        <p className="text-sm text-muted">Lade …</p>
      ) : zeilen.length === 0 ? (
        <p className="text-sm text-muted">{leer ?? "Noch keine Sätze."}</p>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-3">
          {zeilen.map(z => (
            <div key={z.id} className="card p-4 flex flex-col gap-2">
              <Link href={hrefFuer(z.id)} className="font-semibold hover:text-accent transition-colors">{z.titel}</Link>
              <div className="flex flex-wrap gap-1.5 text-[10px]">
                {z.fach && <span className="px-2 py-0.5 rounded-full border border-line text-muted">{z.fach}</span>}
                {z.geteilt && <span className="px-2 py-0.5 rounded-full border border-accent text-accent">👥 geteilt</span>}
                {!z.eigen && z.autor && <span className="px-2 py-0.5 rounded-full border border-line text-muted">von {z.autor}</span>}
                {z.info?.map(t => <span key={t} className="px-2 py-0.5 rounded-full border border-line text-muted">{t}</span>)}
              </div>
              <div className="flex justify-between items-center mt-1">
                <Link href={hrefFuer(z.id)} className="text-xs text-accent hover:underline">Öffnen</Link>
                {z.eigen && onLoeschen && (
                  <button onClick={() => { if (confirm(`»${z.titel}« wirklich löschen?`)) onLoeschen(z); }}
                    className="text-xs text-bad hover:underline">Löschen</button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
