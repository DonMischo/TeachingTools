/**
 * Räumliche Lage eines Geräts für die 3D-Ansicht: reine Daten in Zentimetern, ohne three.js.
 *
 * Achsen im Gehäuse: x nach rechts (Front), y nach oben, z zur offenen Seite. Beim Bauen liegt der PC auf dem
 * Tisch, z zeigt dann nach oben: Ein Teil schwebt über seinem Platz und sinkt entlang −z hinein.
 * Was eingebaut ist, weiß allein logik.ts. Hier steht nur, wo es sitzt und wie es dorthin kommt.
 */
export type V3 = [number, number, number];

/** Welches Andock-Geräusch zum Teil gehört (klang.ts). */
export type Klang = "platine" | "chip" | "kuehler" | "riegel" | "karte" | "ssd" | "kasten" | "strom" | "daten";

export type TeilRaum = {
  /** Ursprung des eingebauten Teils */
  ort: V3;
  /** Sitzt schon auf einem anderen Teil und bewegt sich nur mit ihm */
  fest?: boolean;
  /** Von hier kommt es: Abstand der Schwebelage vom Platz */
  schwebt?: V3;
  /** Bewegungsrichtung beim Einsetzen, Länge 1 */
  richtung?: V3;
  /** Schräg angesetzt, erst am Ende flach gelegt (M.2): Winkel um y */
  kipp?: number;
  /** Sekunden vom Schweben bis zum Einrasten */
  dauer?: number;
  klang?: Klang;
  /** Leuchtender Platz: Mitte und Größe in x und y */
  sitz?: { ort: V3; b: number; h: number };
  /** So nah geht die Kamera beim Einsetzen heran (1 = ganzes Gehäuse) */
  naehe?: number;
  /** Mehrere Stücke, deren Lage von der Antwort abhängt (RAM-Riegel): Versatz in x */
  stuecke?: { schwebend: number[]; antworten: number[][] };
};

export type PortRaum = {
  /** Mündung der Buchse */
  ort: V3;
  /** Dahin zeigt der Stecker aus der Buchse heraus */
  raus: V3;
  /** Breite Seite des Steckers */
  quer: V3;
};

export type KabelRaum = {
  /** Stützpunkte von enden[0] nach enden[1] */
  ueber: V3[];
  /** Adern: Spalten × Reihen, Abstand der Adern, Halbmesser */
  adern: { spalten: number; reihen: number; abstand: number; r: number };
  farben: string[];
  klang: Klang;
};

export type GeraetRaum = {
  teile: Record<string, TeilRaum>;
  ports: Record<string, PortRaum>;
  kabel: Record<string, KabelRaum>;
};
