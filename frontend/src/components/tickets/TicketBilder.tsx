"use client";
/** Screenshots eines Tickets als Vorschaubilder; ein Klick öffnet das Bild groß. */
import { api } from "@/lib/api";

export function TicketBilder({ bilder, onEntfernen }: { bilder: string[]; onEntfernen?: (datei: string) => void }) {
  if (bilder.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Screenshots">
      {bilder.map((b, i) => (
        <li key={b} className="relative">
          <a href={api.tickets.bildUrl(b)} target="_blank" rel="noreferrer" title="Groß ansehen"
            className="block rounded-lg border border-line overflow-hidden hover:border-accent">
            {/* eslint-disable-next-line @next/next/no-img-element -- Bild kommt angemeldet von der API */}
            <img src={api.tickets.bildUrl(b)} alt={`Screenshot ${i + 1}`} className="h-20 w-auto max-w-40 object-cover bg-surface-hover" />
          </a>
          {onEntfernen && (
            <button type="button" aria-label={`Screenshot ${i + 1} entfernen`} onClick={() => onEntfernen(b)}
              className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-surface border border-line text-xs leading-none text-muted hover:text-bad hover:border-bad">✕</button>
          )}
        </li>
      ))}
    </ul>
  );
}
