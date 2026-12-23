/** Eine Population wie im Insektenkasten: Leinen, dunkler Rahmen, zwölf Falter. */
import type { Genom } from "@/lib/auslese/werte";
import { FalterBild } from "./FalterBild";

const LEINEN = {
  backgroundColor: "#efe8da",
  backgroundImage:
    "repeating-linear-gradient(0deg, rgba(120,100,70,0.07) 0 1px, transparent 1px 3px)," +
    "repeating-linear-gradient(90deg, rgba(120,100,70,0.07) 0 1px, transparent 1px 3px)",
  border: "3px solid #5b4a36",
  boxShadow: "inset 0 2px 10px rgba(60,45,25,0.35)",
};

export function Schaukasten({ pop }: { pop: Genom[] }) {
  return (
    <div className="@container w-full">
      <div role="img" aria-label={`Zwölf Falter im Schaukasten: ${pop.length} gesammelte Falter mit dem Kopf nach oben`}
        className="grid grid-cols-4 @min-[460px]:grid-cols-6 gap-1 p-2 rounded-lg" style={LEINEN}>
        {pop.map((g, i) => <FalterBild key={i} g={g} />)}
      </div>
    </div>
  );
}
