export function SimAusHinweis({ titel }: { titel: string }) {
  return (
    <div className="h-full flex-1 flex items-center justify-center p-6">
      <div className="card px-6 py-8 max-w-md text-center">
        <div className="text-4xl mb-2">🚫</div>
        <h1 className="text-xl font-black">{titel} ist ausgeschaltet</h1>
        <p className="text-sm text-muted mt-2 leading-relaxed">
          Das steht gerade nicht zur Verfügung. Frag deine Lehrkraft.
        </p>
      </div>
    </div>
  );
}
