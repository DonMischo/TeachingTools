"use client";
/** Ticket aus einem Werkzeug heraus melden (☰-Menü): Feature ist schon eingetragen. */
import { useState } from "react";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, type TicketOut } from "@/lib/api";
import { TicketFormular } from "./TicketFormular";

export function TicketMelden({ feature, onFertig }: { feature: string; onFertig: () => void }) {
  const qc = useQueryClient();
  const [fertig, setFertig] = useState<TicketOut | null>(null);
  const anlegen = useMutation({
    mutationFn: api.tickets.anlegen,
    onSuccess: t => { setFertig(t); qc.invalidateQueries({ queryKey: ["tickets"] }); },
  });
  if (fertig) {
    return (
      <div className="flex flex-col gap-3 text-sm">
        <p>Danke! Ticket <b>#{fertig.id}</b> »{fertig.titel}« ist angelegt.</p>
        <div className="flex gap-3">
          <Link href="/tickets" className="text-accent underline">Zu den Tickets</Link>
          <button className="text-muted hover:text-fg" onClick={onFertig}>Schließen</button>
        </div>
      </div>
    );
  }
  return (
    <>
      {anlegen.isError && <p className="text-sm text-bad">Speichern fehlgeschlagen.</p>}
      <TicketFormular start={{ art: "fehler", prio: "normal", titel: "", text: "", bereich: "", feature, bilder: [] }}
        onSpeichern={b => anlegen.mutate(b)} onAbbrechen={onFertig} laeuft={anlegen.isPending} />
    </>
  );
}
