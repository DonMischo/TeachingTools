/** Schemazeichnungen der Versuche, vorher und nachher. Gezeichnet statt gemalt, weil hier jedes Detail stimmen muss. */
const linie = { stroke: "var(--text-muted)" }, schrift = { fill: "var(--text)" };
const weich = { transition: "all 2.5s" };
const T = ({ x, y, children }: { x: number; y: number; children: string }) => <text x={x} y={y} fontSize="11" fontWeight="700" textAnchor="middle" style={schrift}>{children}</text>;

const BILDER: Record<string, { vor: string; nach: string; zeichne: (n: boolean) => React.ReactNode }> = {
  kalkwasser: {
    vor: "Glas mit klarem Wasser, durch ein Rohr perlt Luft", nach: "Glas mit trübem Wasser, am Boden liegt weißes Pulver",
    zeichne: n => <>
      <rect x="55" y="50" width="90" height="85" style={{ fill: n ? "#e6ebe8" : "#9fd3e6", opacity: n ? 0.95 : 0.45, ...weich }} />
      <rect x="57" y={n ? 124 : 135} width="86" height={n ? 10 : 0} style={{ fill: "#fff", ...weich }} />
      <path d="M52 25V137H148V25" fill="none" strokeWidth="4" style={linie} />
      <path d="M170 12H100V112" fill="none" strokeWidth="6" style={{ stroke: "var(--info)" }} />
      {[[90, 100, 4], [112, 88, 5], [94, 72, 4], [110, 62, 3]].map(([x, y, r]) => <circle key={y} cx={x} cy={y} r={r} fill="none" strokeWidth="1.5" style={{ stroke: "#4c8b9c" }} />)}
    </>,
  },
  hofmann: {
    vor: "Zwei gleich volle Glasröhren mit Wasser, an jeder ein Pol", nach: "Über dem Minuspol steht doppelt so viel Gas wie über dem Pluspol",
    zeichne: n => <>
      {[[55, "−", 60], [120, "+", 30]].map(([x, pol, gas]) => <g key={pol as string}>
        <rect x={x as number} y="15" width="25" height="105" fill="#9fd3e6" opacity="0.6" />
        <rect x={x as number} y="15" width="25" height={n ? gas as number : 0} style={{ fill: "var(--surface)", ...weich }} />
        <rect x={x as number} y="15" width="25" height="105" rx="3" fill="none" strokeWidth="3" style={linie} />
        <line x1={(x as number) + 12.5} x2={(x as number) + 12.5} y1="98" y2="135" strokeWidth="4" style={linie} />
        <T x={(x as number) + 12} y={148}>{pol as string}</T>
        {n && <T x={(x as number) + (pol === "−" ? -22 : 46)} y={40}>{pol === "−" ? "10 mL" : "5 mL"}</T>}
      </g>)}
      <path d="M80 112H120" strokeWidth="14" stroke="#9fd3e6" opacity="0.6" />
    </>,
  },
  brennen: {
    vor: "Kalkstein auf einer Waage, sie zeigt 100 Gramm", nach: "Die Waage zeigt nur noch 56 Gramm, Gas ist entwichen",
    zeichne: n => <>
      <path d="M62 88L72 62L98 52L128 60L140 88Z" strokeWidth="2" style={{ fill: n ? "#f4f1ea" : "#b9b3a5", stroke: "var(--text-muted)", ...weich }} />
      <rect x="48" y="88" width="104" height="8" rx="2" style={{ fill: "var(--text-muted)" }} />
      <path d="M60 96H140L152 132H48Z" style={{ fill: "var(--surface-hover)", stroke: "var(--text-muted)" }} strokeWidth="2" />
      <rect x="72" y="104" width="56" height="20" rx="3" fill="#10241c" /><text x="100" y="119" fontSize="14" fontWeight="700" textAnchor="middle" fill="#7dffb0">{n ? "56 g" : "100 g"}</text>
      {n && [78, 100, 122].map((x, i) => <path key={x} d={`M${x} ${44 - i * 3}q-7 -9 0 -17t0 -16`} fill="none" strokeWidth="2.5" style={{ stroke: "var(--warn)" }} />)}
      {n && <T x={160} y={30}>CO₂</T>}
    </>,
  },
  flaeche: {
    vor: "Eine Kupferkugel und ein gewundenes Kupferrohr im Meer, beide mit 60 Grad warmem Wasser", nach: "Das Wasser in der Kugel hat noch 35 Grad, im Rohr nur noch 5 Grad",
    zeichne: n => <>
      <rect x="5" y="10" width="190" height="118" rx="8" fill="#12546e" />
      <circle cx="52" cy="66" r="30" strokeWidth="5" stroke="#c77b45" style={{ fill: n ? "#e39a6a" : "#e5533d", ...weich }} />
      <path d="M100 38H175a9 9 0 0 1 0 18H108a9 9 0 0 0 0 18H175a9 9 0 0 1 0 18H100" fill="none" strokeWidth="11" stroke="#c77b45" />
      <path d="M100 38H175a9 9 0 0 1 0 18H108a9 9 0 0 0 0 18H175a9 9 0 0 1 0 18H100" fill="none" strokeWidth="6" style={{ stroke: n ? "#5aa9e6" : "#e5533d", ...weich }} />
      <text x="52" y="71" fontSize="13" fontWeight="700" textAnchor="middle" fill="#fff">{n ? "35 °C" : "60 °C"}</text>
      <text x="140" y="118" fontSize="13" fontWeight="700" textAnchor="middle" fill="#fff">{n ? "5 °C" : "60 °C"}</text>
      <T x={100} y={145}>Meer: 4 °C</T>
    </>,
  },
  schwelle: {
    vor: "Zwei leere Diagramme für Regel A und Regel B", nach: "Bei Regel A zittert die Temperatur eng um 20 Grad, bei Regel B schwingt sie langsam zwischen 19 und 21 Grad",
    zeichne: n => <>
      {[["A", 40], ["B", 108]].map(([name, y]) => <g key={name as string}>
        <T x={12} y={(y as number) + 4}>{name as string}</T>
        {(name === "A" ? [0] : [-20, 20]).map(d => <line key={d} x1="24" x2="190" y1={(y as number) + d} y2={(y as number) + d} strokeDasharray="4 3" style={linie} />)}
      </g>)}
      {n && <>
        <polyline fill="none" strokeWidth="2" style={{ stroke: "var(--warn)" }} points={Array.from({ length: 56 }, (_, i) => `${24 + i * 3},${40 + (i % 2 ? 4 : -4)}`).join(" ")} />
        <polyline fill="none" strokeWidth="2" style={{ stroke: "var(--info)" }} points="24,108 45,88 87,128 129,88 171,128 190,110" />
      </>}
    </>,
  },
  licht: {
    vor: "Wasserpest im Glas unter zwei Lampen, 20 Bläschen in der Minute", nach: "Vier Lampen und Kohlensäure: 38 Bläschen in der Minute",
    zeichne: n => <>
      {[62, 88, 114, 140].map((x, i) => <path key={x} d={`M${x - 9} 20h18l-4 -12h-10z`} style={{ fill: i < 2 || n ? "#ffd84d" : "var(--border)", ...weich }} />)}
      <rect x="55" y="42" width="90" height="93" fill="#9fd3e6" opacity="0.45" />
      <path d="M52 30V137H148V30" fill="none" strokeWidth="4" style={linie} />
      <path d="M100 134C96 110 106 95 100 66M100 118l-16 -9M101 108l16 -9M101 96l-16 -9M102 86l15 -8M100 76l-13 -8" fill="none" strokeWidth="5" strokeLinecap="round" stroke="#3f9c4f" />
      {[[80, 60], [118, 66], [92, 52], ...(n ? [[70, 78], [128, 54], [108, 50], [74, 50], [130, 84]] : [])].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="3.5" fill="none" strokeWidth="1.5" style={{ stroke: "var(--info)" }} />)}
      <T x={174} y={92}>{n ? "38" : "20"}</T><T x={174} y={105}>je min</T>
    </>,
  },
};

export function VersuchBild({ id, nachher }: { id: string; nachher: boolean }) {
  const b = BILDER[id];
  return <svg viewBox="0 0 200 152" className="w-52 h-auto shrink-0" role="img" aria-label={nachher ? b.nach : b.vor}>{b.zeichne(nachher)}</svg>;
}
