/** Platzhalter, bis ein Bild des Skeletts da ist. */
export function Laden({ fehler, nochmal }: { fehler: boolean; nochmal: () => void }) {
  return (
    <div className="card p-4 min-h-[60vh] flex flex-col gap-3 items-start">
      {fehler ? (
        <>
          <p className="text-sm text-bad font-bold">Das Bild ließ sich nicht laden.</p>
          <button type="button" className="btn-secondary min-h-10" onClick={nochmal}>Nochmal versuchen</button>
        </>
      ) : <p className="text-sm text-muted">Das Skelett wird geladen …</p>}
    </div>
  );
}
