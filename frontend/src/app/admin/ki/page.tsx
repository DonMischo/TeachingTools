"use client";
/**
 * KI direkt (OpenRouter): Schalter, Schlüssel und die Reihenfolge der Modelle.
 *
 * Der Schlüssel liegt verschlüsselt auf dem Server und kommt nie zurück. Die Kette
 * wird von oben nach unten probiert; ein gedrosseltes oder ausgefallenes Modell
 * überspringt der Server eine Stunde lang (unten zu sehen, hier aufhebbar).
 */
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, type KiAdmin, type KiKettenGlied, type KiModell } from "@/lib/api";
import { kiFehlertext } from "@/lib/kidirekt/dateien";
import { SimKopf } from "@/components/SimKopf";
import { useAdminAccess } from "@/hooks/useAdminAccess";
import { useToast } from "@/contexts/ToastContext";

export default function KiAdminPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const { toast } = useToast();
  const { ready, isAdmin } = useAdminAccess();
  useEffect(() => {
    if (ready && !isAdmin) router.replace("/");
  }, [ready, isAdmin, router]);

  const { data } = useQuery<KiAdmin>({ queryKey: ["ki-admin"], queryFn: api.ki.admin, enabled: isAdmin });
  const { data: modelle, isError: modelleFehler } = useQuery<KiModell[]>({
    queryKey: ["ki-modelle"], queryFn: api.ki.modelle, enabled: isAdmin, staleTime: 300_000, retry: false,
  });

  const [kette, setKette] = useState<KiKettenGlied[] | null>(null);
  const [schluessel, setSchluessel] = useState("");
  const [suche, setSuche] = useState("");
  const [nurGratis, setNurGratis] = useState(false);
  const [nurBild, setNurBild] = useState(true);
  const [testErgebnis, setTestErgebnis] = useState<string | null>(null);

  const aktuell = kette ?? data?.kette ?? [];
  const geaendert = kette !== null;

  const gespeichert = (res: KiAdmin) => {
    qc.setQueryData(["ki-admin"], res);
    setKette(null);
    setSchluessel("");
  };
  const speichern = useMutation({
    mutationFn: (b: Parameters<typeof api.ki.setAdmin>[0]) => api.ki.setAdmin(b),
    onSuccess: (res) => { gespeichert(res); toast("Gespeichert", "success"); },
    onError: (e: Error) => toast(kiFehlertext(e), "error"),
  });
  const test = useMutation({
    mutationFn: api.ki.test,
    onSuccess: (r) => { setTestErgebnis(`Antwort von ${r.modell}.`); qc.invalidateQueries({ queryKey: ["ki-admin"] }); },
    onError: (e: Error) => { setTestErgebnis(kiFehlertext(e)); qc.invalidateQueries({ queryKey: ["ki-admin"] }); },
  });
  const entsperren = useMutation({
    mutationFn: api.ki.sperrenAufheben,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["ki-admin"] }),
  });

  const treffer = useMemo(() => {
    const q = suche.trim().toLowerCase();
    const schon = new Set(aktuell.map(m => m.model));
    return (modelle ?? [])
      .filter(m => !schon.has(m.id) && (!nurGratis || m.gratis) && (!nurBild || m.bild)
        && (!q || m.id.toLowerCase().includes(q) || m.name.toLowerCase().includes(q)))
      .slice(0, 30);
  }, [modelle, aktuell, suche, nurGratis, nurBild]);

  if (!ready || !isAdmin) return null;

  const verschieben = (i: number, d: number) => {
    const neu = [...aktuell];
    const j = i + d;
    if (j < 0 || j >= neu.length) return;
    [neu[i], neu[j]] = [neu[j], neu[i]];
    setKette(neu);
  };
  const hinzufuegen = (m: KiModell) => setKette([...aktuell, { model: m.id, bezahlt: !m.gratis, bild: m.bild, pdf: m.pdf }]);

  return (
    <div className="page">
      <SimKopf titel="✨ KI direkt (OpenRouter)" />
      {data && (
        <div className="flex flex-col gap-4 max-w-3xl">
          <section className="card p-5 flex flex-col gap-3">
            <label className="flex items-center gap-3 cursor-pointer">
              <input type="checkbox" checked={data.enabled} disabled={speichern.isPending}
                onChange={e => speichern.mutate({ enabled: e.target.checked })} />
              <span className="font-semibold">KI für Lehrkräfte einschalten</span>
            </label>
            <p className="text-xs text-muted leading-relaxed">
              Aus: kein KI-Knopf, nichts geht nach außen. An: Lehrkräfte sehen »Direkt mit KI« in den Vorlagen-Exporten
              und bestätigen einmal den Hinweis zu Kinderschutz, personenbezogenen Daten und EU-KI-Verordnung. Schüler·innen
              und Gäste haben keinen Zugang. Eingaben werden nicht gespeichert; protokolliert wird nur, wer welches Modell nutzt.
            </p>
            {data.enabled && (!data.key_gesetzt || data.kette.length === 0) && (
              <p className="text-xs text-warn">Eingeschaltet, aber ohne Schlüssel und mindestens ein Modell bleibt der Knopf unsichtbar.</p>
            )}
          </section>

          <section className="card p-5 flex flex-col gap-3">
            <h3 className="font-semibold">OpenRouter-Schlüssel</h3>
            <div className="flex gap-2 flex-wrap items-end">
              <label className="flex flex-col grow">
                <span className="label">{data.key_gesetzt ? "Schlüssel ist gesetzt – neuen eintragen zum Ersetzen" : "API-Schlüssel (sk-or-…)"}</span>
                <input type="password" autoComplete="off" value={schluessel} onChange={e => setSchluessel(e.target.value)} className="input" />
              </label>
              <button type="button" className="btn-primary" disabled={!schluessel.trim() || speichern.isPending}
                onClick={() => speichern.mutate({ api_key: schluessel })}>Speichern</button>
              {data.key_gesetzt && (
                <button type="button" className="btn-danger" disabled={speichern.isPending}
                  onClick={() => { if (confirm("Schlüssel löschen? Die KI ist dann aus, bis ein neuer eingetragen ist.")) speichern.mutate({ api_key: "" }); }}>
                  Löschen
                </button>
              )}
            </div>
            <p className="text-xs text-muted">Wird verschlüsselt abgelegt und nie wieder angezeigt. Ein eigener Schlüssel nur für die Schule, mit Ausgabenlimit bei OpenRouter.</p>
          </section>

          <section className="card p-5 flex flex-col gap-3">
            <h3 className="font-semibold">Modellkette</h3>
            <p className="text-xs text-muted leading-relaxed">
              Von oben nach unten probiert. Ist ein Modell gedrosselt oder ausgefallen, nimmt der Server das nächste und lässt das
              erste eine Stunde aus. Kostenlose Modelle haben Tageslimits, bezahlte kannst du ans Ende hängen. Bei Anfragen mit
              Bildern zählen nur Modelle mit 🖼. Nehmen alle Bildmodelle der Kette auch 📄 PDFs selbst an, wird die PDF unverändert
              geschickt (die Textebene bleibt erhalten); sonst werden die Seiten im Browser zu Bildern.
            </p>
            {aktuell.length === 0 && <p className="text-sm text-muted">Noch kein Modell.</p>}
            <ol className="flex flex-col gap-1">
              {aktuell.map((m, i) => {
                const sperre = data.sperren.find(s => s.modell === m.model);
                return (
                  <li key={m.model} className="flex items-center gap-2 rounded-lg border border-line px-2 py-1.5 text-sm">
                    <span className="text-muted w-5 text-right">{i + 1}.</span>
                    <span className="grow truncate font-mono text-xs" title={m.model}>{m.model}</span>
                    {m.bild && <span title="liest Bilder">🖼</span>}
                    {m.pdf && <span title="liest PDFs direkt">📄</span>}
                    <span className={`text-xs rounded px-1.5 ${m.bezahlt ? "bg-warn/10 text-warn" : "bg-ok/10 text-ok"}`}>{m.bezahlt ? "bezahlt" : "gratis"}</span>
                    {sperre && !geaendert && <span className="text-xs text-bad" title={sperre.grund}>gesperrt noch {Math.ceil(sperre.noch_sekunden / 60)} min</span>}
                    <button type="button" aria-label="nach oben" disabled={i === 0} onClick={() => verschieben(i, -1)} className="px-1 disabled:opacity-30">▲</button>
                    <button type="button" aria-label="nach unten" disabled={i === aktuell.length - 1} onClick={() => verschieben(i, 1)} className="px-1 disabled:opacity-30">▼</button>
                    <button type="button" aria-label="entfernen" onClick={() => setKette(aktuell.filter((_, k) => k !== i))} className="px-1 text-bad">🗑</button>
                  </li>
                );
              })}
            </ol>
            <div className="flex gap-2 flex-wrap items-center">
              <button type="button" className="btn-primary" disabled={!geaendert || speichern.isPending}
                onClick={() => speichern.mutate({ kette: aktuell })}>Kette speichern</button>
              {geaendert && <button type="button" className="btn-secondary" onClick={() => setKette(null)}>Verwerfen</button>}
              <button type="button" className="btn-secondary" disabled={geaendert || !data.key_gesetzt || aktuell.length === 0 || test.isPending}
                onClick={() => { setTestErgebnis(null); test.mutate(); }}>
                {test.isPending ? "Teste…" : "Kette testen"}
              </button>
              {data.sperren.length > 0 && (
                <button type="button" className="btn-secondary" onClick={() => entsperren.mutate()}>Sperren aufheben</button>
              )}
            </div>
            {testErgebnis && <p className="text-xs text-muted" role="status">{testErgebnis}</p>}
          </section>

          <section className="card p-5 flex flex-col gap-3">
            <h3 className="font-semibold">Modell hinzufügen</h3>
            <div className="flex gap-3 flex-wrap items-center text-sm">
              <input className="input w-64" placeholder="Suchen, z. B. gemma" value={suche} onChange={e => setSuche(e.target.value)} />
              <label className="flex items-center gap-1.5"><input type="checkbox" checked={nurGratis} onChange={e => setNurGratis(e.target.checked)} /> nur kostenlos</label>
              <label className="flex items-center gap-1.5"><input type="checkbox" checked={nurBild} onChange={e => setNurBild(e.target.checked)} /> nur mit Bilderkennung 🖼</label>
            </div>
            {modelleFehler && <p className="text-xs text-bad">Die Modellliste von OpenRouter ist gerade nicht erreichbar.</p>}
            {!modelle && !modelleFehler && <p className="text-xs text-muted">Lade …</p>}
            <ul className="flex flex-col gap-1">
              {treffer.map(m => (
                <li key={m.id} className="flex items-center gap-2 text-sm rounded px-2 py-1 hover:bg-surface-hover">
                  <span className="grow truncate" title={m.id}>{m.name} <span className="text-xs text-muted font-mono">{m.id}</span></span>
                  {m.bild && <span title="liest Bilder">🖼</span>}
                  {m.pdf && <span title="liest PDFs direkt">📄</span>}
                  <span className="text-xs text-muted">{m.gratis ? "gratis" : "bezahlt"} · {Math.round(m.kontext / 1000)}k</span>
                  <button type="button" className="btn-secondary text-xs" onClick={() => hinzufuegen(m)}>+ hinzufügen</button>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}
