/** 20 kleine Paare: In so vielen ist das Proton hinübergegangen, wie es die Rechnung sagt. */
export function Schar({ x, label }: { x: number; label: string }) {
  const n = Math.round(x * 20);
  return (
    <svg viewBox="0 0 360 152" role="img" aria-label={label} className="block w-full rounded-2xl">
      <rect width={360} height={152} fill="#0d1922" />
      {Array.from({ length: 20 }, (_, i) => {
        const cx = 36 + (i % 5) * 72, cy = 22 + Math.floor(i / 5) * 36;
        const weg = i < n, hin = cx - 14, her = cx + 14;
        // bei sehr kleinem Anteil hüpft ab und zu ein Proton hinüber und gleich zurück
        const flackert = n === 0 && x > 1e-6 && i === 7;
        return (
          <g key={i}>
            <circle cx={cx - 14} cy={cy} r={11} fill={weg ? "#5fd39a" : "#d2b1ff"} />
            <circle cx={cx + 14} cy={cy} r={11} fill={weg ? "#ffc24d" : "#a7e3f7"} />
            <circle cx={weg ? her : hin} cy={cy - 9} r={5} fill="#ff5d52" stroke="#fff" strokeWidth={1.2}>
              {weg && <animate attributeName="cx" values={`${hin};${hin};${her}`} dur={`${(0.6 + i * 0.07).toFixed(2)}s`} fill="freeze" />}
              {flackert && <animate attributeName="cx" values={`${hin};${hin};${her};${hin};${hin}`} keyTimes="0;0.6;0.7;0.8;1" dur="4s" repeatCount="indefinite" />}
            </circle>
          </g>
        );
      })}
    </svg>
  );
}
