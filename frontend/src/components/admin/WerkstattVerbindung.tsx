"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useToast } from "@/contexts/ToastContext";

/** Adresse und API-Schlüssel des Werkstatttools für die Mittagsband-Folie. */
export function WerkstattVerbindung() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data } = useQuery({ queryKey: ["werkstatt-verbindung"], queryFn: api.slideshow.werkstatt });
  const [url, setUrl] = useState("");
  const [key, setKey] = useState("");

  useEffect(() => {
    if (data) setUrl(data.url);
  }, [data]);

  const speichern = useMutation({
    mutationFn: (body: { url: string; api_key?: string }) => api.slideshow.saveWerkstatt(body),
    onSuccess: (res) => {
      setKey("");
      qc.setQueryData(["werkstatt-verbindung"], res);
      qc.invalidateQueries({ queryKey: ["slideshow-items"] });
      qc.invalidateQueries({ queryKey: ["slideshow-public"] });
      if (!res.url) toast("Verbindung getrennt", "success");
    },
    onError: (e) => toast(e instanceof Error ? e.message : String(e), "error"),
  });

  const ergebnis = speichern.data;

  return (
    <form
      className="p-3 rounded-lg bg-surface space-y-3 max-w-2xl"
      onSubmit={(e) => {
        e.preventDefault();
        speichern.mutate({ url, api_key: key || undefined });
      }}
    >
      <p className="text-xs text-muted">
        Den Schlüssel legt ein Admin im Werkstatttool unter »Admin → Mittagsband → API« an. Die Adresse muss
        vom TT-Server aus erreichbar sein – <code>localhost</code> ist dort TT selbst. Die Verbindung gilt für beide
        Mittagsband-Folien; wann eine stehen bleibt, stellt ihr »Zeitfenster« ein.
      </p>
      <label className="block">
        <span className="label">Adresse des Werkstatttools</span>
        <input className="input w-full" type="url" required value={url} placeholder="http://server:1337"
          onChange={(e) => setUrl(e.target.value)} />
      </label>
      <label className="block">
        <span className="label">API-Schlüssel</span>
        <input className="input w-full" type="password" autoComplete="off" value={key}
          required={!data?.key_set}
          placeholder={data?.key_set ? "gespeichert – leer lassen, um ihn zu behalten" : "mb_…"}
          onChange={(e) => setKey(e.target.value)} />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="btn-primary w-auto! px-4" disabled={speichern.isPending}>
          {speichern.isPending ? "Prüft…" : "Speichern und prüfen"}
        </button>
        {data?.url && (
          <button type="button" className="text-sm text-red-400" disabled={speichern.isPending}
            onClick={() => {
              if (confirm("Verbindung zum Werkstatttool trennen? Der Schlüssel wird gelöscht.")) {
                setUrl("");
                speichern.mutate({ url: "" });
              }
            }}>
            Verbindung trennen
          </button>
        )}
        {ergebnis?.message && (
          <span role="status" className={`text-sm ${ergebnis.ok ? "text-ok" : "text-bad"}`}>{ergebnis.message}</span>
        )}
      </div>
    </form>
  );
}
