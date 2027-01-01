/** Hinweise, die zur Lage passen. Sie sagen nie die Lösung, sondern wohin man schauen kann. */
import { versucheIn } from "./etappen";
import { bereit, THEMEN, waehlbar } from "./forschung";
import { GERAETE } from "./geraete";
import { anteil, CO2_JE_MENSCH, celsius, TAG } from "./schritt";
import type { GeraetArt, Zustand } from "./typen";
import { fehlenderRohstoff, ROHSTOFFE } from "./werkstatt";

export const tageEssen = (z: Zustand) => z.lager.Nahrung / (z.crew.length * CO2_JE_MENSCH * TAG);

type Lage = {
  z: Zustand;
  kennt: (versuch: string) => boolean;
  war: (k: string) => boolean;
  hat: (a: GeraetArt) => Zustand["geraete"][number] | undefined;
};
type Regel = (l: Lage) => string | null | false | undefined;

const dickeLuft: Regel = ({ z, kennt, war, hat }) => {
  if (!war("co2-1")) return null;
  if (!hat("sensor")) return "Der Crew geht es nicht gut, aber woran liegt es? Ein Luftsensor zeigt es dir.";
  const waescher = hat("waescher");
  if (!waescher) {
    if (hat("elektrolyseur")) return "Sauerstoff ist jetzt genug da, und trotzdem geht es der Crew nicht besser. Welcher Messwert hat sich nicht gebessert?";
    if (!kennt(GERAETE.waescher.versuch!)) return "Einer der Messwerte ist ganz anders als in frischer Luft. Der Versuch mit dem Kalkwasser hilft dir weiter.";
    return "Du weißt jetzt, was Kalk mit Kohlenstoffdioxid macht. Welches Gerät nutzt das?";
  }
  return luftweg({ z, hat } as Lage);
};

/** Der Wäscher steht, aber die verbrauchte Luft kommt nicht hin. */
const luftweg: Regel = ({ z, hat }) => {
  const waescher = hat("waescher");
  if (!waescher?.laeuft || hat("luefter")) return null;
  const hier = z.raeume.find(r => r.id === waescher.raum)!;
  const schlecht = [...z.raeume].sort((a, b) => anteil(b, "CO2") - anteil(a, "CO2"))[0];
  return anteil(schlecht, "CO2") > 0.01 && anteil(schlecht, "CO2") - anteil(hier, "CO2") > 0.003
    ? `Der Kalkwäscher steht im Raum »${hier.name}«. Wie kommt die Luft aus dem Raum »${schlecht.name}« dorthin?` : null;
};

const REGELN: Record<string, Regel> = {
  "dicke-luft": dickeLuft,
  "wasser-spalten": ({ kennt, war, hat }) => {
    if (hat("elektrolyseur")) return null;
    if (!kennt("hofmann")) return war("o2-18") ? "Der Sauerstoff wird knapp. Aus welchem Vorrat könnte man neuen gewinnen? Der Versuch im Labor zeigt es." : null;
    return "Im Versuch hat Strom Wasser zerlegt. Welches Gerät macht das im Großen?";
  },
  "der-kalk": ({ z, kennt, war, hat }) => {
    if (hat("kalkofen")) return null;
    if (hat("waescher") && z.geraete.filter(g => g.art === "waescher").length > 1) return "Zwei Wäscher teilen sich denselben Löschkalk. Wird es dadurch mehr?";
    if (!kennt("brennen")) return war("kalk") ? "Der Löschkalk ist weg, aber der Haufen Kalkstein wächst. Der Versuch im Labor zeigt, was in ihm steckt." : null;
    return "Kalkstein lässt sich wieder zu Löschkalk machen. Welches Gerät kann das?";
  },
  heiss: ({ z, kennt, hat }) => {
    const kuehl = hat("kuehlgeraet"), tauscher = hat("tauscher");
    if (kuehl && !tauscher) return "Öffne die Karte des Kühlgeräts und vergleiche: Wie viel Wärme nimmt es auf, und wie viel gibt es ab? Und wohin?";
    if (!tauscher) return kennt("flaeche") ? "Je größer der Temperaturunterschied, desto mehr Wärme fließt. In welchem Raum lohnt sich der Wärmetauscher am meisten?"
      : z.raeume.some(r => celsius(r.temperatur) > 26) ? "Die Wärme muss hinaus ins Meer. Der Versuch im Labor zeigt, wovon das abhängt." : null;
    const heiss = [...z.raeume].sort((a, b) => b.temperatur - a.temperatur)[0];
    return heiss.id !== tauscher.raum && celsius(heiss.temperatur) > 30 ? `Am heißesten ist es im Raum »${heiss.name}«. Steht der Wärmetauscher am richtigen Platz?` : null;
  },
  regler: ({ z, kennt, hat }) => {
    const e = hat("elektrolyseur");
    if (e?.defekt) return "Der Schalter ist hin. Nach der Reparatur braucht er eine bessere Regel, sonst geht es von vorn los.";
    if (!e || e.aus! - e.ein! >= 0.004) return null;
    return kennt("schwelle") ? "Öffne den Elektrolyseur im Technikraum. Was passiert, wenn du die beiden Schwellen auseinanderziehst?" : "Der Messwert zittert immer ein wenig. Der Versuch im Labor vergleicht zwei Regeln.";
  },
  licht: ({ z, kennt, hat }) => {
    const becken = hat("becken");
    if (!becken) return kennt("licht") ? "Die Algen brauchen Platz und Licht. Und bedenke, wohin die Wärme der Lampen geht." : z.t > TAG / 2 ? "Woraus könnte in der Station Nahrung entstehen? Der Versuch mit der Wasserpest hilft weiter." : null;
    return algen(z, becken.raum);
  },
};

function algen(z: Zustand, raum: string): string | null {
  const r = z.raeume.find(x => x.id === raum)!;
  if (celsius(r.temperatur) > 30) return "Die Lampen heizen den Garten auf. Wie bekommst du die Wärme hinaus?";
  if (anteil(r, "CO2") < 0.002) return "Den Algen fehlt Kohlenstoffdioxid. Wer nimmt es ihnen gerade weg?";
  return null;
}

/** Für die großen Stationen: das Dringendste zuerst. */
const allgemein: Regel = l => {
  const { z, hat } = l, becken = hat("becken");
  if (z.geraete.some(g => g.defekt)) return "Ein Gerät ist defekt. Du kannst es reparieren oder abbauen.";
  if (z.aktiv.includes("strom")) return "Der Strom reicht nicht. Was kannst du eine Weile ausschalten?";
  if (z.aktiv.includes("co2-1")) return hat("waescher") ? (z.lager.CaOH2 <= 0 ? "Der Wäscher steht ohne Löschkalk da. Woher bekommst du neuen?" : luftweg(l)) : "Das Kohlenstoffdioxid steigt. Was hält es fest?";
  if (z.aktiv.includes("o2-18")) return "Der Sauerstoff sinkt. Woraus gewinnst du neuen?";
  if (z.aktiv.includes("heiss") || z.aktiv.includes("warm")) return "Es ist zu warm. Welcher Raum ist der heißeste, und wie kommt die Wärme von dort ins Meer?";
  if (tageEssen(z) < 3 && !becken) return "Das Essen reicht keine drei Tage mehr. Algen brauchen Zeit zum Wachsen.";
  return becken ? algen(z, becken.raum) : null;
};

/** In der Station: Was schon auf der Arbeitsliste steht, braucht keinen Hinweis mehr. */
const station: Regel = l => {
  const { z, hat } = l, b = z.bau!;
  const geplant = (a: GeraetArt) => b.projekte.some(p => p.art === "geraet" && p.geraet === a);
  const fehlt = fehlenderRohstoff(b);
  if (z.geraete.some(g => g.defekt)) return "Ein Gerät ist defekt. Für die Reparatur brauchst du eine Platine im Lager.";
  if (z.aktiv.includes("strom")) return "Der Strom reicht nicht. Was kannst du eine Weile ausschalten? Eine Turbine liefert 800 W dazu.";
  if (z.aktiv.includes("co2-1") && !geplant("waescher")) {
    if (!hat("waescher")) return hat("sensor") ? "Das Kohlenstoffdioxid steigt. Welches Gerät hält es fest?" : "Der Crew geht es nicht gut, aber woran liegt es? Ein Luftsensor zeigt es dir.";
    if (z.lager.CaOH2 <= 0) return geplant("kalkofen") ? null : "Der Wäscher steht ohne Löschkalk da. Im Lager liegt ein Haufen Kalkstein.";
    return luftweg(l);
  }
  if (z.aktiv.includes("o2-18") && !hat("elektrolyseur") && !geplant("elektrolyseur")) return "Der Sauerstoff sinkt. Woraus gewinnst du neuen?";
  if ((z.aktiv.includes("heiss") || z.aktiv.includes("warm")) && !geplant("tauscher")) return "Es ist zu warm. Welcher Raum ist der heißeste, und wie kommt die Wärme von dort ins Meer?";
  if (fehlt) return `Für das nächste Bauteil fehlt ${ROHSTOFFE[fehlt].name}. Wer gerade frei ist, holt es mit dem Greifarm ${ROHSTOFFE[fehlt].woher}.`;
  if (!b.projekte.length) return "Die Arbeitsliste ist leer. Sieh dir die Ziele und die Vorausschau an: Was wird als Nächstes knapp?";
  const becken = hat("becken");
  return becken ? algen(z, becken.raum) : null;
};

/** Offene See: Was Eile hat, zuerst. Danach gilt dasselbe wie in der Station. */
const see: Regel = l => {
  const { z } = l, wetter = z.stoerungen.find(s => s.von > z.t), f = z.bau!.forschung;
  if (z.see!.frage) return "Am Funkgerät wartet jemand auf eine Antwort. Bei jeder Möglichkeit steht, was sie kostet.";
  const dringend = z.aktiv.some(k => ["co2-1", "o2-18", "heiss", "warm", "strom"].includes(k)) || z.geraete.some(g => g.defekt);
  if (!dringend) {
    if (z.geraete.some(g => g.klappert) && !z.bau!.teile.platine) return "Ein Gerät klappert, und im Lager liegt keine Platine. Wer eine auf Vorrat hat, ist schneller als der Ausfall.";
    if (z.geraete.some(g => g.klappert)) return "Ein Gerät klappert. Noch läuft es: Eine Wartung jetzt spart den Ausfall.";
    if ((wetter?.faktor ?? 1) < 0.5) return "Bald kommt kaum Strom aus dem Kabel. Womit überbrückt ihr das, und was kann so lange aus bleiben?";
    if ((wetter?.stroemung ?? 1) < 0.5) return "Bald steht die Strömung still. Rechne nach: Reicht der Strom ohne Turbinen?";
    if ((wetter?.kuehlung ?? 1) < 1) return "Warmes Wasser kommt. Welcher Raum ist jetzt schon der wärmste?";
    if ((wetter?.kuehlung ?? 1) > 1) return "Kaltes Wasser kommt. Was heizt die Station, und was kühlt sie?";
    if (Object.keys(f.stunden).some(id => bereit(z, id))) return "Eine Forschung ist fertig. Beantworte die Frage dazu, dann könnt ihr sie nutzen.";
    if (!f.thema && Object.keys(THEMEN).some(id => waehlbar(z, id))) return "Der Unterricht hat gerade kein Forschungsthema. Welches Problem soll als Nächstes kleiner werden?";
  }
  return station(l);
};

export function hinweis(z: Zustand, versuche: readonly string[]): string | null {
  if (z.ende) return null;
  const l: Lage = {
    z,
    kennt: v => !versucheIn(z).includes(v) || versuche.includes(v),
    war: k => z.ereignisse.some(e => e.schluessel === k),
    hat: a => z.geraete.find(g => g.art === a && g.an),
  };
  return (z.see ? see : z.bau ? station : REGELN[z.auftrag] ?? allgemein)(l) || null;
}
