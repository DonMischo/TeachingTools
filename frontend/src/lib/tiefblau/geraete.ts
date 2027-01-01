/** Die Geräte als Tabelle. Ein neues Gerät ist ein Eintrag hier und sein Umsatz in schritt.ts. */
import { ATMUNG, BRENNSTOFF, ELEKTROLYSE, KALK, OFEN, SABATIER, type Reaktion } from "./stoffe";
import type { GeraetArt, LagerStoff, Teile } from "./typen";

/** Ein Zweipunktregler: `unter` = schaltet ein, wenn der Wert unter `ein` fällt; `ueber` = wenn er darüber steigt. */
export interface ReglerTyp { groesse: "O2" | "temp" | "akku"; richtung: "unter" | "ueber"; ein: number; aus: number; min: number; max: number; stufe: number; verschleiss?: boolean }

export interface GeraetTyp {
  name: string;
  icon: string;
  kurz: string;
  /** Nur in den kurzen Aufträgen: Preis in Bauteilen; beim Abbauen gibt es alles zurück. */
  material: number;
  /** In der Station: Woraus es besteht und wie viele Arbeitsstunden der Zusammenbau braucht. */
  teile: Teile;
  stunden: number;
  /** W bei voller Leistung */
  leistung: number;
  /** Kleiner = wird bei Strommangel später abgeschaltet. */
  vorrang: number;
  /** So viele passen in einen Raum. */
  jeRaum: number;
  reaktion?: Reaktion;
  gleichung?: string;
  /** Ohne diesen Vorrat steht das Gerät. */
  braucht?: LagerStoff;
  regler?: ReglerTyp;
  /** Muss erst durch einen Versuch verstanden werden (wenn der Auftrag ihn enthält). */
  versuch?: string;
  /** Muss erst erforscht werden (forschung.ts). */
  forschung?: string;
  /** Hat keinen Schalter: Es steht einfach da. */
  passiv?: boolean;
}

export const GERAETE: Record<GeraetArt, GeraetTyp> = {
  sensor: {
    name: "Luftsensor", icon: "📟", material: 1, teile: { platine: 1 }, stunden: 1, leistung: 5, vorrang: 0, jeRaum: 1,
    kurz: "Misst Sauerstoff, Kohlenstoffdioxid und Temperatur in seinem Raum.",
  },
  luefter: {
    name: "Lüfter", icon: "🌀", material: 2, teile: { motor: 1, platte: 1 }, stunden: 2, leistung: 30, vorrang: 1, jeRaum: 1,
    kurz: "Tauscht die Luft durch alle Türen seines Raums zehnmal so schnell aus.",
  },
  waescher: {
    name: "Kalkwäscher", icon: "🧱", material: 4, teile: { motor: 1, glas: 1, rohr: 1 }, stunden: 4, leistung: 60, vorrang: 2, jeRaum: 1, reaktion: KALK, versuch: "kalkwasser", braucht: "CaOH2",
    gleichung: "Ca(OH)₂ + CO₂ → CaCO₃ + H₂O",
    kurz: "Bläst Luft durch Löschkalk. Der Kalk hält Kohlenstoffdioxid fest.",
  },
  elektrolyseur: {
    name: "Elektrolyseur", icon: "⚡", material: 5, teile: { glas: 2, platte: 1, platine: 1 }, stunden: 6, leistung: 1200, vorrang: 3, jeRaum: 1, reaktion: ELEKTROLYSE, versuch: "hofmann", braucht: "H2O",
    regler: { groesse: "O2", richtung: "unter", ein: 0.205, aus: 0.21, min: 0.16, max: 0.25, stufe: 0.001, verschleiss: true },
    gleichung: "2 H₂O → 2 H₂ + O₂",
    kurz: "Spaltet Wasser mit Strom. Der Sauerstoff bleibt im Raum, der Wasserstoff geht durch ein Rohr nach draußen.",
  },
  tauscher: {
    name: "Wärmetauscher", icon: "❄️", material: 3, teile: { rohr: 3, motor: 1 }, stunden: 5, leistung: 50, vorrang: 1, jeRaum: 1, versuch: "flaeche",
    regler: { groesse: "temp", richtung: "ueber", ein: 24, aus: 21, min: 10, max: 40, stufe: 0.5 },
    kurz: "Pumpt warmes Wasser durch Rohre im kalten Meer. Je wärmer der Raum, desto mehr Wärme geht hinaus.",
  },
  kuehlgeraet: {
    name: "Kühlgerät", icon: "🧊", material: 2, teile: { motor: 1, rohr: 1, platte: 1 }, stunden: 3, leistung: 300, vorrang: 4, jeRaum: 1,
    kurz: "Bläst vorn kalte Luft in den Raum. Die Rückseite steht im selben Raum.",
  },
  kalkofen: {
    name: "Kalkofen", icon: "🔥", material: 4, teile: { platte: 3, platine: 1 }, stunden: 5, leistung: 600, vorrang: 4, jeRaum: 1, reaktion: OFEN, versuch: "brennen", braucht: "CaCO3",
    gleichung: "CaCO₃ + H₂O → Ca(OH)₂ + CO₂",
    kurz: "Glüht Kalkstein bei 900 °C und löscht ihn mit Wasser. Das Kohlenstoffdioxid geht durch ein Rohr nach draußen.",
  },
  becken: {
    name: "Algenbecken", icon: "🌿", material: 3, teile: { glas: 2, rohr: 1, platine: 1 }, stunden: 4, leistung: 1500, vorrang: 5, jeRaum: 3, reaktion: { hinein: ATMUNG.heraus, heraus: ATMUNG.hinein }, versuch: "licht", braucht: "H2O",
    gleichung: "CO₂ + H₂O + Licht → Nahrung + O₂",
    kurz: "Algen wachsen unter starken Lampen. Sie nehmen Kohlenstoffdioxid auf und geben Sauerstoff ab.",
  },
  turbine: {
    name: "Strömungsturbine", icon: "⚙️", material: 4, teile: { motor: 2, platte: 1 }, stunden: 6, leistung: 0, vorrang: 0, jeRaum: 1,
    kurz: "Dreht sich draußen in der Meeresströmung und liefert 800 W.",
  },
  werkbank: {
    name: "Werkbank", icon: "🛠️", material: 3, teile: { platte: 2, motor: 1 }, stunden: 4, leistung: 300, vorrang: 4, jeRaum: 1,
    kurz: "Hier entstehen Bauteile. Zwei Leute können gleichzeitig daran arbeiten.",
  },
  steuerrechner: {
    name: "Steuerrechner", icon: "🖥️", material: 4, teile: { platine: 3, glas: 1 }, stunden: 3, leistung: 50, vorrang: 0, jeRaum: 1, forschung: "automatik",
    kurz: "Schaltet andere Geräte nach deinen Regeln: WENN … UND … DANN. Fällt er aus, bleibt alles, wie es ist.",
  },
  akkubank: {
    name: "Akkubank", icon: "🔋", material: 4, teile: { platte: 2, rohr: 2 }, stunden: 3, leistung: 0, vorrang: 0, jeRaum: 2, forschung: "stromspeicher", passiv: true,
    kurz: "Speichert 10 kWh zusätzlich, fast ohne Verlust. Für lange Flauten braucht man viele davon.",
  },
  h2tank: {
    name: "Wasserstofftank", icon: "🎈", material: 4, teile: { platte: 3, rohr: 1 }, stunden: 4, leistung: 0, vorrang: 0, jeRaum: 1, forschung: "wasserstoff", passiv: true,
    kurz: "Fängt 2 kg Wasserstoff vom Elektrolyseur auf, statt ihn ins Meer zu lassen.",
  },
  brennstoffzelle: {
    name: "Brennstoffzelle", icon: "💡", material: 5, teile: { platte: 2, rohr: 1, platine: 1 }, stunden: 5, leistung: 0, vorrang: 0, jeRaum: 1, reaktion: BRENNSTOFF, forschung: "wasserstoff",
    regler: { groesse: "akku", richtung: "unter", ein: 0.3, aus: 0.5, min: 0, max: 1, stufe: 0.05 },
    gleichung: "2 H₂ + O₂ → 2 H₂O",
    kurz: "Macht aus Wasserstoff bis zu 1.000 W Strom. Den Sauerstoff dafür nimmt sie aus der Raumluft.",
  },
  sabatier: {
    name: "Sabatier-Reaktor", icon: "⚗️", material: 6, teile: { rohr: 2, platte: 1, motor: 1, platine: 1 }, stunden: 6, leistung: 150, vorrang: 2, jeRaum: 1, reaktion: SABATIER, forschung: "sabatier",
    gleichung: "CO₂ + 4 H₂ → CH₄ + 2 H₂O",
    kurz: "Macht aus Kohlenstoffdioxid und Wasserstoff wieder Wasser, ganz ohne Kalk. Das Methan geht nach draußen.",
  },
  entsalzer: {
    name: "Entsalzer", icon: "🚰", material: 4, teile: { motor: 1, glas: 1, rohr: 1 }, stunden: 4, leistung: 150, vorrang: 3, jeRaum: 1, forschung: "meerwasser",
    kurz: "Drückt Meerwasser durch eine feine Membran. 20 kg Süßwasser am Tag, bis der Tank 300 kg enthält.",
  },
  thermo: {
    name: "Thermogenerator", icon: "🌋", material: 9, teile: { platte: 4, rohr: 4, motor: 2, platine: 1 }, stunden: 12, leistung: 0, vorrang: 0, jeRaum: 1, forschung: "tiefenwaerme",
    kurz: "Nutzt eine heiße Quelle am Meeresboden: 1.200 W bei jedem Wetter. Ein Teil der Wärme bleibt im Raum.",
  },
};
