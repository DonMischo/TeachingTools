/** Kleine Aufgabenliste eines Blatts */
export function Liste({ punkte }: { punkte: [string, boolean][] }) {
  return (
    <section className="card p-4 flex flex-col gap-1" aria-label="Aufgaben">
      <h2 className="font-bold">Aufgaben</h2>
      <ul className="flex flex-col gap-1 text-sm">
        {punkte.map(([text, ok]) => <li key={text} className={ok ? "text-ok" : ""}><span aria-hidden="true">{ok ? "✓" : "○"}</span> {text}{ok && <span className="sr-only"> (geschafft)</span>}</li>)}
      </ul>
    </section>
  );
}
