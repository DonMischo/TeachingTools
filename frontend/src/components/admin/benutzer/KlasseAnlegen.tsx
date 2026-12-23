"use client";
/**
 * Klasse mit anonymen Zugängen anlegen: Kürzel (»5b«) und Anzahl. Der
 * Benutzername ist die Abschlussklasse plus zwei Buchstaben (»AK2033bgt«) und
 * bleibt damit über die Schuljahre gleich; dazu gibt es Passwörter. Danach
 * gibt es die Liste als CSV und als Kärtchen zum Ausschneiden.
 *
 * Wofür: Kinder treten über den QR einer Sitzung mit eigenem Zugang bei,
 * statt als Gast einen Namen zu tippen — ihr Stand hängt dann am Konto.
 */
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, type ClassAccountsOut, type ClassOut } from "@/lib/api";
import { useToast } from "@/contexts/ToastContext";
import type { Zugang } from "@/lib/benutzer/zugaenge";
import { akCode } from "@/lib/schoolyear";
import { apiErr, ZugangsListe } from "./gemeinsam";

export const KLASSEN_KUERZEL = /^[A-Za-z0-9]{1,8}$/;
export const MAX_KONTEN = 60;

export function klassenZugaenge(res: ClassAccountsOut): Zugang[] {
  return res.rows.map(r => ({ klasse: res.klasse, username: r.username, password: r.password }));
}

export function KlasseAnlegen({ classes, schuelerJeKlasse, onFertig }: {
  classes: ClassOut[];
  /** Klassenkürzel -> Anzahl Schüler:innen, für den Hinweis »gibt es schon« */
  schuelerJeKlasse: Record<string, number>;
  onFertig?: (zeilen: Zugang[], klasse: string) => void;
}) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [klasse, setKlasse] = useState("");
  const [anzahl, setAnzahl] = useState(25);
  const [ergebnis, setErgebnis] = useState<ClassAccountsOut | null>(null);

  const kuerzel = klasse.trim();
  const kuerzelOk = KLASSEN_KUERZEL.test(kuerzel);
  const anzahlOk = Number.isInteger(anzahl) && anzahl >= 1 && anzahl <= MAX_KONTEN;
  const vorhanden = classes.find(c => c.code.toLowerCase() === kuerzel.toLowerCase());
  const prefix = vorhanden?.ak_code ?? akCode(kuerzel) ?? kuerzel.toLowerCase();

  const mut = useMutation({
    mutationFn: () => api.students.createClassAccounts(kuerzel, anzahl),
    onSuccess: (res) => {
      setErgebnis(res);
      qc.invalidateQueries({ queryKey: ["students"] });
      qc.invalidateQueries({ queryKey: ["classes"] });
      onFertig?.(klassenZugaenge(res), res.klasse);
      toast(`${res.class_created ? "Klasse" : "Zu Klasse"} ${res.klasse}: ${res.rows.length} Zugänge angelegt`, "success");
    },
    onError: (e) => toast(apiErr(e), "error"),
  });

  if (ergebnis) {
    return (
      <div className="flex flex-col gap-4">
        <div className="rounded-xl border border-ok/40 bg-ok/10 px-4 py-3 text-sm">
          <strong>{ergebnis.class_created ? `Klasse ${ergebnis.klasse} angelegt` : `Klasse ${ergebnis.klasse} ergänzt`}</strong>
          {" · "}{ergebnis.rows.length} Zugänge. Die Passwörter sind nur jetzt zu sehen — Liste herunterladen oder Kärtchen drucken.
        </div>
        <ZugangsListe zeilen={klassenZugaenge(ergebnis)} titel={`Zugänge Klasse ${ergebnis.klasse}`}
          datei={`zugaenge_${ergebnis.klasse}`} maxHoehe="max-h-[55vh]" />
        <div>
          <button type="button" className="btn-secondary text-sm"
            onClick={() => { setErgebnis(null); setKlasse(""); }}>＋ Weitere Klasse anlegen</button>
        </div>
      </div>
    );
  }

  return (
    <form className="flex flex-col gap-4"
      onSubmit={e => { e.preventDefault(); if (kuerzelOk && anzahlOk && !mut.isPending) mut.mutate(); }}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="flex flex-col">
          <span className="label">Klassenkürzel</span>
          <input className="input font-mono text-base" value={klasse} autoFocus maxLength={8}
            placeholder="z. B. 5b" autoCapitalize="none" autoCorrect="off" spellCheck={false}
            onChange={e => setKlasse(e.target.value.replace(/\s/g, ""))} />
        </label>
        <div className="flex flex-col">
          <label className="label" htmlFor="klasse-anzahl">Anzahl Schüler:innen</label>
          <div className="flex items-center gap-2">
            <button type="button" className="btn-secondary px-3 py-2" aria-label="Eins weniger"
              onClick={() => setAnzahl(a => Math.max(1, (Number.isNaN(a) ? 2 : a) - 1))}>−</button>
            <input id="klasse-anzahl" className="input text-center text-base" type="number" min={1} max={MAX_KONTEN}
              value={Number.isNaN(anzahl) ? "" : anzahl}
              onChange={e => setAnzahl(parseInt(e.target.value, 10))} />
            <button type="button" className="btn-secondary px-3 py-2" aria-label="Eins mehr"
              onClick={() => setAnzahl(a => Math.min(MAX_KONTEN, (Number.isNaN(a) ? 0 : a) + 1))}>＋</button>
          </div>
        </div>
      </div>

      <div className="rounded-xl bg-page border border-line px-4 py-3 text-sm flex flex-col gap-1.5">
        <span className="text-xs text-muted">Vorschau</span>
        {kuerzelOk ? (
          <p>
            Benutzernamen: <span className="font-mono font-semibold">{prefix}</span> + zwei Buchstaben, z. B.{" "}
            <span className="font-mono">{prefix}gt</span>, <span className="font-mono">{prefix}km</span>, <span className="font-mono">{prefix}rw</span> …
          </p>
        ) : (
          <p className="text-muted">
            {kuerzel ? "Nur Buchstaben und Ziffern, höchstens 8 Zeichen." : "Gib ein Klassenkürzel ein, z. B. 5b."}
          </p>
        )}
        <p className="text-muted">Passwörter aus Eigenschaft + Tier + Zahl (z. B. KlugeOtter0421) — leicht abzutippen.</p>
        {kuerzelOk && vorhanden && (
          <p className="text-accent">
            Klasse {vorhanden.code} gibt es schon ({schuelerJeKlasse[vorhanden.code] ?? 0} Schüler:innen). Die neuen Zugänge kommen dazu.
          </p>
        )}
        {!anzahlOk && <p className="text-bad">Anzahl zwischen 1 und {MAX_KONTEN}.</p>}
      </div>

      <div>
        <button type="submit" className="btn-primary" disabled={!kuerzelOk || !anzahlOk || mut.isPending}>
          {mut.isPending
            ? "Lege an …"
            : kuerzelOk && anzahlOk ? `${anzahl} Zugänge für ${vorhanden?.code ?? kuerzel} anlegen` : "Zugänge anlegen"}
        </button>
      </div>

      <div className="text-xs text-muted leading-relaxed border-t border-line pt-3">
        <strong className="text-fg">So kommen die Kinder hinein:</strong> QR-Code einer Sitzung scannen →
        »Mit Zugang anmelden« → Benutzername und Passwort. Ihr Fortschritt hängt dann am Konto und bleibt erhalten,
        auch auf einem anderen Gerät. Namen braucht es keine; die Klassenleitung kann später einen Rufnamen setzen.
      </div>
    </form>
  );
}
